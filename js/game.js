// 색칠 화면 — 배경, 종이, 물감통, 붓(손가락·손), 번지는 칠, 다 칠하면 그림이 움직임
import { PALETTE, COLOR } from './pages.js';
import { WORK, Sheet, loadSource } from './sheet.js';
import { handsFrom } from './vision.js';
import { Juice } from './juice.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

export class Painter {
  constructor(canvas, handsCanvas, { onColor, onFill, onComplete, onSame } = {}) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.hc = handsCanvas; this.hctx = handsCanvas.getContext('2d');
    this.cb = { onColor, onFill, onComplete, onSame };
    this.W = 0; this.H = 0; this.dpr = 1;
    this.state = 'idle';          // idle(메뉴) · play(칠하기) · done(다 칠함)
    this.sheet = null; this.mode = 'free';   // free = 내 맘대로 · real = 진짜 색(아기)
    this.color = 'red';
    this.brushes = new Map();     // 손가락·손마다 붓
    this.parts = []; this.pops = [];
    this.juice = new Juice({ ink: '#1b1f3b' }); // 칠하는 순간 손맛 (js/juice.js)
    this.vision = null; this.visionSeq = -1; this.hands = [];
    this.bgT = 0; this.last = performance.now();
    this.cool = new Map();
    this.front = true; this.floaters = [];   // 첫 화면: 저절로 색칠되며 떠다니는 그림들
    this.blobs = Array.from({ length: 22 }, (_, i) => ({ c: PALETTE[i % 8].hex, x: Math.random(), y: Math.random(), r: 0.03 + Math.random() * 0.05, w: Math.random() * TAU, k: Math.floor(Math.random() * 3) }));
    this.resize();
    addEventListener('resize', () => this.resize());
    this._bindPointer();
    requestAnimationFrame((t) => this._frame(t));
  }

  resize() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = innerWidth; this.H = innerHeight;
    for (const c of [this.cv, this.hc]) { c.width = Math.round(this.W * this.dpr); c.height = Math.round(this.H * this.dpr); }
    this.layout();
  }

  // 화면 배치: 가로 화면 = 물감통 양옆, 세로 화면 = 물감통 아래 두 줄
  layout() {
    const { W, H } = this, pots = this.mode === 'free';
    const top = Math.max(64, H * 0.1), land = W >= H * 1.05;
    let s, px, py; const potPos = [];
    if (land) {
      const pr = clamp(Math.min(H / 11.5, W / 22), 22, 58);
      const side = pots ? pr * 2 + Math.max(24, W * 0.04) : 20;
      s = Math.min(H - top - 18, W - side * 2 - 20);
      px = (W - s) / 2; py = top + (H - top - 18 - s) / 2;
      if (pots) {
        const gap = Math.min((H - top - 30) / 4, pr * 2.7);
        const y0 = top + (H - top - 18) / 2 - gap * 1.5;
        const lx = Math.max(pr + 12, px / 2), rx = Math.min(W - pr - 12, px + s + (W - px - s) / 2);
        PALETTE.forEach((c, i) => potPos.push({ key: c.key, x: i < 4 ? lx : rx, y: y0 + (i % 4) * gap, r: pr }));
      }
    } else {
      const pr = clamp(W / 11, 20, 46);
      const bottom = pots ? pr * 5.2 + 16 : 20;
      s = Math.min(W - 24, H - top - bottom);
      px = (W - s) / 2; py = top + 4;
      if (pots) {
        const gap = Math.min((W - 30) / 4, pr * 2.8);
        const yA = py + s + pr * 1.5, yB = yA + pr * 2.5;
        PALETTE.forEach((c, i) => potPos.push({ key: c.key, x: W / 2 + ((i % 4) - 1.5) * gap, y: i < 4 ? yA : yB, r: pr }));
      }
    }
    this.page = { x: px, y: py, s };
    this.pots = potPos;
  }

  setMode(mode) { this.mode = mode; this.layout(); }
  setVision(v) { this.vision = v; this.visionSeq = -1; this.hands = []; }

  start(sheet) {
    this.sheet = sheet; this.state = 'play'; this.doneT = 0;
    this.parts = []; this.pops = []; this.cool.clear();
    for (const b of this.brushes.values()) b.color = this.color;
    this.layout();
  }
  stop() { this.state = 'idle'; this.sheet = null; }

  pickColor(key, brush = null, quiet = false) {
    if (!COLOR[key]) return;
    this.color = key;
    if (brush) brush.color = key;
    else for (const b of this.brushes.values()) b.color = key;
    const pot = this.pots.find((p) => p.key === key);
    if (pot) pot.dip = performance.now();
    if (!quiet) this.cb.onColor?.(key);
  }

  // ── 손가락 ──
  _bindPointer() {
    const cv = this.cv;
    cv.addEventListener('pointerdown', (e) => {
      if (this.state !== 'play') return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch { /* noop */ }
      const b = { key: `p${e.pointerId}`, x: e.clientX, y: e.clientY, color: this.color, touch: true, down: true };
      this.brushes.set(b.key, b);
      this._touch(b, true);
    });
    cv.addEventListener('pointermove', (e) => {
      const b = this.brushes.get(`p${e.pointerId}`);
      if (!b || !b.down || this.state !== 'play') return;
      const steps = Math.ceil(Math.hypot(e.clientX - b.x, e.clientY - b.y) / 10);
      for (let i = 1; i <= steps; i++) { b.x += (e.clientX - b.x) / (steps - i + 1); b.y += (e.clientY - b.y) / (steps - i + 1); this._touch(b, false); }
      b.x = e.clientX; b.y = e.clientY;
    });
    const up = (e) => { this.brushes.delete(`p${e.pointerId}`); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }

  // 붓이 (x,y)에 닿음: 물감통이면 색 고르기, 그림이면 칠하기
  _touch(b, first) {
    if (this.mode === 'free') {
      for (const p of this.pots) {
        if (Math.hypot(b.x - p.x, b.y - p.y) < p.r * (b.touch ? 1.15 : 1.3)) {
          if (b.color !== p.key || first) { this.pickColor(p.key, b.touch ? null : b, false); b.color = p.key; }
          return;
        }
      }
    }
    const pg = this.inner, sh = this.sheet;
    if (!sh) return;
    const sx = (b.x - pg.x) / pg.s * WORK, sy = (b.y - pg.y) / pg.s * WORK;
    if (sx < -10 || sy < -10 || sx > WORK + 10 || sy > WORK + 10) return;
    const rad = b.touch ? 6 : 26;
    const k = sh.regionNear(sx, sy, rad);
    if (k < 0) return;
    const r = sh.regions[k];
    const now = performance.now();
    const ck = `${b.key}:${k}`;
    if (!b.touch && now - (this.cool.get(k) || 0) < 650) return;
    let key;
    if (this.mode === 'real') { if (r.color) { if (first) this._sameFx(b); return; } key = r.natural; }
    else { key = b.color; if (r.color === key) { if (first) this._sameFx(b); return; } }
    if (!COLOR[key]) return;
    r.color = key; this.cool.set(k, now); this.cool.set(ck, now);
    sh.fill(k, COLOR[key].hex, [clamp(sx, 0, WORK), clamp(sy, 0, WORK)]);
    // 물감이 철퍽! (색칠하는 중이라 화면은 아주 살짝만 흔들림)
    this._splash(b.x, b.y, COLOR[key].hex, b.touch ? 16 : 20);
    this.juice.hit(b.x, b.y, { c: COLOR[key].hex, p: 0.5, k: 0.3 });
    if (b.touch) this.juice.buzz(12);
    this.cb.onFill?.(r, key);
    if (sh.complete && this.state === 'play') this._finish();
  }

  _sameFx(b) { this._sparkle(b.x, b.y, 4); this.cb.onSame?.(); }

  _finish() {
    this.state = 'done'; this.doneT = performance.now();
    setTimeout(() => {
      const pg = this.page;
      this.juice.wave(pg.x + pg.s / 2, pg.y + pg.s / 2, { r: pg.s * 0.4, n: 3, grow: 1.4 }); this.juice.kick(0.6, Math.PI / 2); this.juice.cheer(80);
      for (let i = 0; i < 46; i++) this._star(pg.x + pg.s / 2, pg.y + pg.s / 2, PALETTE[i % 8].hex, true);
      this.cb.onComplete?.();
    }, 450);
  }

  // ── 효과 ──
  _splash(x, y, c, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = 120 + Math.random() * 380;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, r: 3 + Math.random() * 8, c, life: 0.55 + Math.random() * 0.35, t: 0, g: 900 });
    }
  }
  _sparkle(x, y, n) { for (let i = 0; i < n; i++) this._star(x, y, '#ffd43b', false); }
  _star(x, y, c, big) {
    const a = Math.random() * TAU, v = (big ? 260 : 120) + Math.random() * (big ? 520 : 160);
    this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (big ? 260 : 60), r: big ? 7 + Math.random() * 9 : 5, c, life: big ? 1.6 : 0.6, t: 0, g: big ? 520 : 200, star: true, rot: Math.random() * TAU });
  }

  // ── 손 (카메라) ──
  _updateHands(dt) {
    const v = this.vision;
    if (!v || !v.running) { if (this.hands.length) this.hands = []; this._dropHandBrushes(); return; }
    if (v.seq !== this.visionSeq) {
      this.visionSeq = v.seq;
      const raw = handsFrom(v.persons, this.W, this.H, this.reachMul || 1);
      const seen = new Set();
      for (const h of raw) {
        seen.add(h.key);
        let b = this.brushes.get(`h${h.key}`);
        if (!b) { b = { key: `h${h.key}`, x: h.x, y: h.y, tx: h.x, ty: h.y, color: this.color, touch: false, hand: true }; this.brushes.set(b.key, b); }
        b.tx = clamp(h.x, 8, this.W - 8); b.ty = clamp(h.y, 8, this.H - 8); b.active = h.active; b.seen = performance.now();
      }
      for (const [k, b] of this.brushes) if (b.hand && !seen.has(k.slice(1)) && performance.now() - b.seen > 400) this.brushes.delete(k);
    }
    const list = [];
    for (const b of this.brushes.values()) {
      if (!b.hand) continue;
      const k = 1 - Math.pow(0.0008, dt);   // 부드럽게 따라가기
      const px = b.x, py = b.y;
      b.x += (b.tx - b.x) * k; b.y += (b.ty - b.y) * k;
      b.speed = Math.hypot(b.x - px, b.y - py) / Math.max(dt, 0.001);
      if (b.active && this.state === 'play') {
        const steps = Math.min(6, Math.ceil(Math.hypot(b.x - px, b.y - py) / 18));
        for (let i = 1; i <= steps; i++) { const fx = b.x, fy = b.y; b.x = px + (fx - px) * i / steps; b.y = py + (fy - py) * i / steps; this._touch(b, false); b.x = fx; b.y = fy; }
        if (b.speed > 900 && Math.random() < 0.5) this._splash(b.x, b.y, COLOR[this.mode === 'real' ? 'yellow' : b.color]?.hex || '#ff4b4b', 1);
      }
      list.push(b);
    }
    this.hands = list;
  }
  _dropHandBrushes() { for (const [k, b] of this.brushes) if (b.hand) this.brushes.delete(k); }

  // 메뉴 버튼을 손으로 누를 때 쓰는 손 위치
  handPoints() { return this.hands.filter((b) => b.active).map((b) => ({ x: b.x, y: b.y, key: b.key })); }

  // ── 그리기 ──
  _frame(t) {
    const dt = Math.min(0.05, (t - this.last) / 1000); this.last = t;
    this.bgT += dt;
    this._updateHands(dt);
    this.guide?.update(dt);
    if (this.sheet) this.sheet.step(dt);
    const c = this.ctx;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.juice.fit(this.W, this.H); this.juice.update(dt); this.juice.push(c);
    if (this.front) this._drawFront(c, dt); else this._drawBg(c);
    if (this.state !== 'idle' && this.sheet) {
      this._drawPage(c, t);
      if (this.mode === 'free') this._drawPots(c, t);
    }
    this._drawParts(c, dt); this.juice.draw(c);
    this._drawPops(c, t);
    this._drawHands(t);
    requestAnimationFrame((tt) => this._frame(tt));
  }

  // 첫 화면에 떠다닐 그림 준비: 하나씩 천천히 (첫 화면이 멈칫하지 않게)
  async loadFloaters(pages) {
    for (const [i, p] of pages.entries()) {
      const src = await loadSource(p);
      await new Promise((r) => setTimeout(r, 120));
      if (!src || !this.front) continue;
      const sheet = new Sheet(p, src), cv = document.createElement('canvas'); cv.width = cv.height = 360;
      sheet.sticker(cv); this.floaters.push({ i, sheet, cv, born: this.bgT, next: this.bgT + 0.7 + i * 0.25, hop: -9 });
    }
  }

  // 첫 화면 바탕: 맑은 하늘색에 물감 방울이 대각선으로 흐르고, 그림들이 저절로 색칠됨
  _drawFront(c, dt) {
    const { W, H, bgT: t } = this, land = W >= H, m = Math.max(W, H);
    c.fillStyle = '#3fb4ff'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#5cc3ff';
    for (const b of this.blobs) {
      const x = ((b.x + t * 0.014) % 1.2 - 0.1) * W, y = ((b.y + t * 0.009) % 1.2 - 0.1) * H, r = b.r * m * 0.8;
      c.beginPath(); for (const [dx, dy, k] of [[0, 0, 1], [1.25, -0.55, 0.34], [-0.7, 1.05, 0.22]]) { c.moveTo(x + (dx + k) * r, y + dy * r); c.arc(x + dx * r, y + dy * r, r * k, 0, TAU); } c.fill();
    }
    const spots = land ? [[0.12, 0.3], [0.88, 0.36], [0.14, 0.76], [0.85, 0.8], null, null] : [[0.24, 0.16], [0.76, 0.175], [0.2, 0.87], [0.8, 0.86], [0.5, 0.92], null];
    const size = land ? Math.min(H * 0.4, W * 0.2) : Math.min(W * 0.4, H * 0.175);
    for (const f of this.floaters) {
      const at = spots[f.i]; if (!at || (f.i === 4 && W > H * 0.7)) continue;
      const left = f.sheet.fillable.filter((r) => !r.color);
      if (t > f.next) {
        if (left.length) { const r = left[Math.floor(Math.random() * left.length)]; r.color = r.natural; f.sheet.fill(r.idx, COLOR[r.natural].hex); f.next = t + (left.length > 1 ? 0.75 : 0.5); }
        else if (!f.done) { f.done = true; f.hop = t; f.next = t + 5; }
        else { f.done = false; f.sheet.reset(); f.sheet.sticker(f.cv); f.next = t + 1; }
      }
      if (f.sheet.step(dt)) f.sheet.sticker(f.cv);
      const pop = Math.min(1, (t - f.born) / 0.35), h = t - f.hop, up = h < 1.2 ? Math.abs(Math.sin(h / 0.6 * Math.PI)) * 0.22 : 0;
      const s = size * (0.6 + 0.4 * pop) * (f.i === 4 ? 0.8 : 1);
      c.save(); c.globalAlpha = pop; c.translate(at[0] * W, at[1] * H + Math.sin(t * 1.3 + f.i * 1.7) * s * 0.04 - up * s); c.rotate(Math.sin(t * 0.9 + f.i) * 0.09);
      c.drawImage(f.cv, -s / 2, -s / 2, s, s); c.restore();
    }
  }

  _drawBg(c) {
    const { W, H } = this;
    c.fillStyle = '#fff6e2'; c.fillRect(0, 0, W, H);
    // 대각선으로 천천히 흐르는 물감 방울·크레파스 줄
    const m = Math.max(W, H), off = (this.bgT * 0.012) % 1;
    for (const b of this.blobs) {
      const x = ((b.x + off) % 1.2 - 0.1) * W, y = ((b.y + off * 0.6) % 1.2 - 0.1) * H;
      const r = b.r * m;
      c.save(); c.translate(x, y); c.rotate(b.w + this.bgT * 0.1);
      c.globalAlpha = this.state === 'idle' ? 0.22 : 0.12;
      c.fillStyle = b.c; c.strokeStyle = b.c;
      if (b.k === 0) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); }
      else if (b.k === 1) { c.lineWidth = r * 0.28; c.lineCap = 'round'; c.beginPath(); c.moveTo(-r, 0); c.quadraticCurveTo(-r / 2, -r * 0.6, 0, 0); c.quadraticCurveTo(r / 2, r * 0.6, r, 0); c.stroke(); }
      else { c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10, rr = i % 2 ? r * 0.45 : r * 0.9; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); }
      c.restore();
    }
    c.globalAlpha = 1;
  }

  // 다 칠한 뒤 그림이 움직이는 모양
  _animXf(t) {
    if (this.state !== 'done') return { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1 };
    const s = (t - this.doneT) / 1000 - 0.45, P = this.page.s;
    if (s < 0) return { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1 };
    const kind = this.sheet.page.anim, idle = Math.sin(s * 2.4) * 0.02;
    switch (kind) {
      case 'hop': { const n = s < 2.4 ? Math.abs(Math.sin(s * Math.PI * 1.6)) : 0; const land = s < 2.4 && n < 0.15 ? 0.06 : 0; return { dx: 0, dy: -n * P * 0.12, rot: idle, sx: 1 + land, sy: 1 - land }; }
      case 'roar': { const sh = s < 1.2 ? Math.sin(s * 60) * P * 0.012 * (1.2 - s) : 0; const g = s < 0.4 ? ease(s / 0.4) * 0.1 : s < 1.4 ? 0.1 : 0.1 * (1 - ease((s - 1.4) / 0.5)); return { dx: sh, dy: 0, rot: idle * 0.5, sx: 1 + g, sy: 1 + g }; }
      case 'drive': case 'fly': {
        const W = this.W, out = W * 0.5 + P;
        let dx = 0, dy = 0;
        if (s < 0.9) { dx = ease(s / 0.9) ** 2 * out; dy = kind === 'fly' ? -dx * 0.35 : 0; }
        else if (s < 1.9) { const q = 1 - ease((s - 0.9) / 1.0); dx = -q * out; dy = kind === 'fly' ? -q * P * 0.4 : 0; }
        const bump = kind === 'drive' ? Math.abs(Math.sin(s * 18)) * P * 0.006 : Math.sin(s * 3) * P * 0.02;
        return { dx, dy: dy - bump, rot: kind === 'fly' && s < 1.9 ? -0.08 : 0, sx: 1, sy: 1 };
      }
      case 'swim': return { dx: Math.sin(s * 2.2) * P * 0.08, dy: Math.sin(s * 4.4) * P * 0.02, rot: Math.cos(s * 2.2) * 0.08, sx: 1, sy: 1 };
      case 'float': return { dx: 0, dy: Math.sin(s * 2.4) * P * 0.03, rot: Math.sin(s * 1.7) * 0.06, sx: 1, sy: 1 };
      default: { const b = s < 2 ? Math.abs(Math.sin(s * Math.PI * 2)) * (1 - s / 2) : 0; return { dx: 0, dy: -b * P * 0.08, rot: Math.sin(s * 7) * 0.05 * Math.max(0, 1 - s / 2) + idle, sx: 1 + b * 0.05, sy: 1 - b * 0.03 }; }
    }
  }

  _drawPage(c, t) {
    const { x, y, s } = this.page;
    const xf = this._animXf(t);
    // 종이 그림자 + 종이
    c.save();
    c.fillStyle = 'rgba(120,80,30,0.18)';
    this._round(c, x + 6, y + 10, s, s, 26); c.fill();
    c.translate(x + s / 2 + xf.dx, y + s / 2 + xf.dy); c.rotate(xf.rot); c.scale(xf.sx, xf.sy);
    c.fillStyle = '#ffffff'; this._round(c, -s / 2, -s / 2, s, s, 26); c.fill();
    c.save(); this._round(c, -s / 2, -s / 2, s, s, 26); c.clip();
    const pad = s * 0.04;
    this.sheet.draw(c, -s / 2 + pad, -s / 2 + pad, s - pad * 2);
    c.restore();
    c.lineWidth = 4; c.strokeStyle = '#f0dcb4'; this._round(c, -s / 2, -s / 2, s, s, 26); c.stroke();
    c.restore();
  }

  // 그림 안 좌표로 바꿀 때 종이 여백을 반영
  get inner() { const { x, y, s } = this.page, pad = s * 0.04; return { x: x + pad, y: y + pad, s: s - pad * 2 }; }

  _drawPots(c, t) {
    for (const p of this.pots) {
      const col = COLOR[p.key], sel = p.key === this.color;
      const dip = p.dip ? clamp((t - p.dip) / 380, 0, 1) : 1;
      const lift = sel ? -p.r * 0.18 : 0, bob = (1 - dip) * Math.sin(dip * Math.PI) * p.r * 0.35;
      const r = p.r * (sel ? 1.12 : 1);
      c.save(); c.translate(p.x, p.y + lift + bob);
      // 그림자
      c.fillStyle = 'rgba(120,80,30,0.18)'; c.beginPath(); c.ellipse(0, r * 1.05, r * 0.95, r * 0.22, 0, 0, TAU); c.fill();
      // 병 몸통
      if (sel) { c.lineWidth = 7; c.strokeStyle = '#ffffff'; this._round(c, -r * 0.92, -r * 0.62, r * 1.84, r * 1.62, r * 0.42); c.stroke(); }
      c.fillStyle = col.hex; this._round(c, -r * 0.88, -r * 0.58, r * 1.76, r * 1.54, r * 0.4); c.fill();
      c.lineWidth = 3.5; c.strokeStyle = col.dark; c.stroke();
      // 물감 흘러내림
      c.fillStyle = col.dark; c.globalAlpha = 0.35; this._round(c, -r * 0.88, r * 0.5, r * 1.76, r * 0.46, r * 0.3); c.fill(); c.globalAlpha = 1;
      // 반짝
      c.fillStyle = 'rgba(255,255,255,0.55)'; this._round(c, -r * 0.62, -r * 0.4, r * 0.24, r * 0.7, r * 0.12); c.fill();
      // 뚜껑 쪽 테두리
      c.fillStyle = '#fffaf0'; this._round(c, -r * 0.98, -r * 0.86, r * 1.96, r * 0.4, r * 0.18); c.fill();
      c.strokeStyle = '#e2cfa8'; c.lineWidth = 3; c.stroke();
      c.fillStyle = col.hex; c.beginPath(); c.ellipse(0, -r * 0.66, r * 0.7, r * 0.11, 0, 0, TAU); c.fill();
      c.restore();
      if (sel) {
        c.save(); c.font = `900 ${Math.round(p.r * 0.46)}px Pretendard, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'top';
        c.lineWidth = 5; c.strokeStyle = '#fff'; c.strokeText(col.name, p.x, p.y + p.r * 1.25); c.fillStyle = col.dark; c.fillText(col.name, p.x, p.y + p.r * 1.25); c.restore();
      }
    }
  }

  _drawParts(c, dt) {
    for (const p of this.parts) {
      p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985;
      const a = 1 - p.t / p.life; if (a <= 0) continue;
      c.globalAlpha = Math.min(1, a * 1.6); c.fillStyle = p.c;
      if (p.star) { c.save(); c.translate(p.x, p.y); c.rotate(p.rot + p.t * 4); this._starPath(c, p.r); c.fill(); c.restore(); }
      else { c.beginPath(); c.arc(p.x, p.y, p.r * (0.6 + a * 0.4), 0, TAU); c.fill(); }
    }
    c.globalAlpha = 1;
    this.parts = this.parts.filter((p) => p.t < p.life);
  }

  // 말풍선 글자 (색 이름, 동물 소리 등)
  pop(text, { color = '#ff4b4b', x = null, y = null, size = 1 } = {}) {
    const pg = this.page;
    this.pops.push({ text, color, x: x ?? pg.x + pg.s / 2, y: y ?? pg.y + pg.s * 0.12, t0: performance.now(), size });
    if (this.pops.length > 3) this.pops.shift();
  }
  _drawPops(c, t) {
    for (const p of this.pops) {
      const s = (t - p.t0) / 1000; if (s > 1.6) continue;
      const k = s < 0.25 ? ease(s / 0.25) * 1.15 : s < 0.4 ? 1.15 - (s - 0.25) : 1;
      const a = s > 1.2 ? 1 - (s - 1.2) / 0.4 : 1;
      const fs = Math.round(Math.min(this.W, this.H) * 0.11 * p.size);
      c.save(); c.globalAlpha = clamp(a, 0, 1); c.translate(p.x, p.y - s * 18); c.scale(k, k); c.rotate(-0.06);
      c.font = `900 ${fs}px Pretendard, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineJoin = 'round'; c.lineWidth = fs * 0.22; c.strokeStyle = '#fff'; c.strokeText(p.text, 0, 0);
      c.lineWidth = fs * 0.07; c.strokeStyle = 'rgba(60,40,20,0.35)'; c.strokeText(p.text, 0, fs * 0.05);
      c.fillStyle = p.color; c.fillText(p.text, 0, 0);
      c.restore();
    }
    this.pops = this.pops.filter((p) => t - p.t0 < 1600);
  }

  // 손 붓 (메뉴에서도 보임) — 위 캔버스에
  _drawHands(t) {
    const c = this.hctx;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.W, this.H);
    for (const b of this.hands) {
      const real = this.mode === 'real' && this.state !== 'idle';
      const col = real ? null : COLOR[b.color] || COLOR.red;
      const r = Math.max(22, Math.min(this.W, this.H) * 0.04);
      c.save(); c.translate(b.x, b.y);
      c.globalAlpha = b.active ? 1 : 0.4;
      // 붓 손잡이
      c.save(); c.rotate(-0.7);
      c.fillStyle = '#c98a4b'; this._round(c, -r * 0.18, r * 0.7, r * 0.36, r * 2.1, r * 0.16); c.fill();
      c.fillStyle = '#d9dde2'; this._round(c, -r * 0.3, r * 0.45, r * 0.6, r * 0.45, r * 0.1); c.fill();
      c.restore();
      // 붓 끝(물감)
      if (real) {
        for (let i = 0; i < 8; i++) { c.fillStyle = PALETTE[i].hex; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, i * TAU / 8 + t / 600, (i + 1) * TAU / 8 + t / 600); c.closePath(); c.fill(); }
      } else { c.fillStyle = col.hex; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); }
      c.lineWidth = 5; c.strokeStyle = '#fff'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
      c.lineWidth = 2.5; c.strokeStyle = 'rgba(40,30,20,0.6)'; c.beginPath(); c.arc(0, 0, r + 3, 0, TAU); c.stroke();
      // 버튼 위에서 머무르는 동안 채워지는 고리
      if (b.dwell > 0) { c.lineWidth = 8; c.strokeStyle = '#ffd43b'; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, r + 12, -Math.PI / 2, -Math.PI / 2 + TAU * b.dwell); c.stroke(); }
      c.restore();
    }
  }

  _round(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); }
  _starPath(c, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); }
}
