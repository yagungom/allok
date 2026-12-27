// 색칠 종이 — 선 그림 한 장을 '칠할 수 있는 칸'으로 나눔
//  1) 선 그림을 WORK×WORK 로 그려서 어두운 곳 = 선
//  2) 선을 1칸 두껍게 해서 작은 틈을 막고, 선이 아닌 곳을 이어진 덩어리(칸)로 나눔
//  3) 가장자리에 닿은 덩어리 = 바깥(칠 안 함), 아주 작은 덩어리 = 저절로 칠함(눈 반짝임 등)
//  4) 칸마다 '진짜 색': 진짜 색 그림(임시 그림) → hints → 그림의 colors 순서
//  5) 화면에 그릴 때: 색 층(칸 모양 마스크로 칠함) 위에 선 그림을 곱하기(multiply)로 얹음 → 선은 늘 또렷
import { PALETTE, COLOR } from './pages.js';
import { renderPlaceholder } from './placeholder.js';

export const WORK = 640;
const MIN_AREA = WORK * WORK * 0.0009;   // 이보다 작은 칸은 저절로 칠함 (아이 손으로 맞히기 어려움)

function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => resolve(im); im.onerror = () => reject(new Error(`no image ${src}`));
    im.src = src;
  });
}

// 선 그림 소스 고르기: Codex 그림 → 임시 그림 → 없음(null)
const cache = new Map();
export async function loadSource(page) {
  if (cache.has(page.id)) return cache.get(page.id);
  const job = (async () => {
    try {
      const im = await loadImage(`assets/pages/${page.id}.png`);
      const line = canvas(1024);
      const x = line.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, 1024, 1024);
      // 정사각형 가운데에 맞춰 그림 (가로·세로가 달라도)
      const s = Math.min(1024 / im.naturalWidth, 1024 / im.naturalHeight);
      const w = im.naturalWidth * s, h = im.naturalHeight * s;
      x.drawImage(im, (1024 - w) / 2, (1024 - h) / 2, w, h);
      return { kind: 'art', line, color: null };
    } catch {
      const ph = renderPlaceholder(page.id, 1024);
      return ph ? { kind: 'placeholder', ...ph } : null;
    }
  })();
  cache.set(page.id, job);
  return job;
}

const hex2rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const PAL_RGB = PALETTE.map((c) => ({ key: c.key, rgb: hex2rgb(c.hex) }));
function nearestKey(r, g, b) {
  if (r > 225 && g > 225 && b > 225) return 'white';
  let best = null, bd = 1e9;
  for (const p of PAL_RGB) {
    const dr = r - p.rgb[0], dg = g - p.rgb[1], db = b - p.rgb[2];
    const d = 2 * dr * dr + 4 * dg * dg + 3 * db * db;
    if (d < bd) { bd = d; best = p.key; }
  }
  return best;
}

export class Sheet {
  constructor(page, src) {
    this.page = page; this.src = src;
    this.line = src.line;
    this.build();
  }

  build() {
    const N = WORK, NN = N * N;
    const c = canvas(N), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(this.line, 0, 0, N, N);
    const px = x.getImageData(0, 0, N, N).data;
    const isLine = new Uint8Array(NN);
    for (let i = 0; i < NN; i++) {
      const l = px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11;
      if (l < 150) isLine[i] = 1;
    }
    // 선 1칸 두껍게 (작은 틈 막기)
    const thick = new Uint8Array(isLine);
    for (let y = 1; y < N - 1; y++) for (let xx = 1; xx < N - 1; xx++) {
      const i = y * N + xx;
      if (isLine[i]) continue;
      if (isLine[i - 1] || isLine[i + 1] || isLine[i - N] || isLine[i + N]) thick[i] = 1;
    }
    // 덩어리 나누기 (4방향)
    const label = new Int32Array(NN).fill(-1);
    const stack = new Int32Array(NN);
    const comps = [];
    for (let s = 0; s < NN; s++) {
      if (thick[s] || label[s] !== -1) continue;
      const id = comps.length;
      let sp = 0; stack[sp++] = s; label[s] = id;
      let area = 0, sx = 0, sy = 0, x0 = N, y0 = N, x1 = 0, y1 = 0, edge = false;
      while (sp) {
        const i = stack[--sp];
        const yy = (i / N) | 0, xx = i - yy * N;
        area++; sx += xx; sy += yy;
        if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy;
        if (xx === 0 || yy === 0 || xx === N - 1 || yy === N - 1) edge = true;
        if (xx > 0) { const j = i - 1; if (!thick[j] && label[j] === -1) { label[j] = id; stack[sp++] = j; } }
        if (xx < N - 1) { const j = i + 1; if (!thick[j] && label[j] === -1) { label[j] = id; stack[sp++] = j; } }
        if (yy > 0) { const j = i - N; if (!thick[j] && label[j] === -1) { label[j] = id; stack[sp++] = j; } }
        if (yy < N - 1) { const j = i + N; if (!thick[j] && label[j] === -1) { label[j] = id; stack[sp++] = j; } }
      }
      comps.push({ id, area, cx: sx / area, cy: sy / area, x0, y0, x1, y1, edge });
    }
    // 칸 번호 다시 매기기: 바깥(-2), 작은 칸(저절로), 큰 칸(칠하기)
    const regions = [];
    const map = new Int32Array(comps.length).fill(-1);
    for (const k of comps) {
      if (k.edge) { map[k.id] = -2; continue; }
      const r = { idx: regions.length, area: k.area, x0: k.x0, y0: k.y0, x1: k.x1, y1: k.y1, tiny: k.area < MIN_AREA, natural: null, color: null };
      map[k.id] = r.idx; regions.push(r);
    }
    this.out = new Uint8Array(NN);                 // 바깥(그림이 아닌 곳)
    for (let i = 0; i < NN; i++) if (label[i] >= 0 && map[label[i]] === -2) this.out[i] = 1;
    const hit = new Int16Array(NN).fill(-1);       // 손·손가락이 닿았을 때 어느 칸인지
    for (let i = 0; i < NN; i++) { const l = label[i]; if (l >= 0) { const m = map[l]; if (m >= 0) hit[i] = m; } }
    // 칠할 때 쓰는 칸 모양은 선 밑까지 조금 넓힘 (색과 선 사이 흰 틈이 안 보이게)
    const disp = new Int16Array(hit);
    for (let pass = 0; pass < 3; pass++) {
      const prev = new Int16Array(disp);
      for (let y = 1; y < N - 1; y++) for (let xx = 1; xx < N - 1; xx++) {
        const i = y * N + xx;
        if (prev[i] !== -1 || label[i] >= 0) continue;   // 이미 칸이거나 바깥(선 아님)
        const n = prev[i - 1] >= 0 ? prev[i - 1] : prev[i + 1] >= 0 ? prev[i + 1] : prev[i - N] >= 0 ? prev[i - N] : prev[i + N];
        if (n >= 0) disp[i] = n;
      }
    }
    // 칸마다 마스크 캔버스 (칸이 차지하는 네모만큼)
    const sums = regions.map(() => [0, 0, 0, 0]);
    let colPx = null;
    if (this.src.color) {
      const cc = canvas(N), cx = cc.getContext('2d', { willReadFrequently: true });
      cx.drawImage(this.src.color, 0, 0, N, N); colPx = cx.getImageData(0, 0, N, N).data;
    }
    for (const r of regions) { r.x0 = Math.max(0, r.x0 - 3); r.y0 = Math.max(0, r.y0 - 3); r.x1 = Math.min(N - 1, r.x1 + 3); r.y1 = Math.min(N - 1, r.y1 + 3); }
    const imgs = regions.map((r) => new ImageData(r.x1 - r.x0 + 1, r.y1 - r.y0 + 1));
    for (let i = 0; i < NN; i++) {
      const k = disp[i];
      if (k < 0) continue;
      const r = regions[k], yy = (i / N) | 0, xx = i - yy * N;
      const w = r.x1 - r.x0 + 1, o = ((yy - r.y0) * w + (xx - r.x0)) * 4;
      const d = imgs[k].data; d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = 255;
      if (colPx && hit[i] === k) { const s = sums[k]; s[0] += colPx[i * 4]; s[1] += colPx[i * 4 + 1]; s[2] += colPx[i * 4 + 2]; s[3]++; }
    }
    regions.forEach((r, k) => {
      const m = canvas(r.x1 - r.x0 + 1, r.y1 - r.y0 + 1);
      m.getContext('2d').putImageData(imgs[k], 0, 0);
      r.mask = m;
      // 칸 안에서 손이 닿기 좋은 점 (무게중심에서 가장 가까운 칸 안 점)
      let best = -1, bd = 1e12;
      const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
      for (let y = r.y0; y <= r.y1; y += 2) for (let xx = r.x0; xx <= r.x1; xx += 2) {
        if (hit[y * N + xx] !== k) continue;
        const d = (xx - cx) ** 2 + (y - cy) ** 2; if (d < bd) { bd = d; best = y * N + xx; }
      }
      r.px = best >= 0 ? best % N : cx; r.py = best >= 0 ? (best / N) | 0 : cy;
    });
    this.hit = hit; this.regions = regions;
    this.assignNatural(sums);
    this.layer = canvas(N); this.lctx = this.layer.getContext('2d');
    this.tmp = canvas(N); this.tctx = this.tmp.getContext('2d');
    this.reset();
  }

  assignNatural(sums) {
    const R = this.regions, page = this.page;
    if (this.src.color) {
      R.forEach((r, k) => { const s = sums[k]; r.natural = s[3] ? nearestKey(s[0] / s[3], s[1] / s[3], s[2] / s[3]) : 'white'; });
    } else {
      const order = R.filter((r) => !r.tiny).sort((a, b) => b.area - a.area);
      const cols = page.colors?.length ? page.colors : ['red'];
      order.forEach((r, i) => { r.natural = cols[Math.min(i, cols.length - 1)]; });
      for (const [hx, hy, key] of page.hints || []) {
        const k = this.regionAt(hx * WORK, hy * WORK);
        if (k >= 0) R[k].natural = key;
      }
      R.forEach((r) => { if (r.tiny) r.natural = 'white'; });
    }
  }

  get fillable() { return this.regions.filter((r) => !r.tiny && r.natural !== 'white'); }
  get progress() { const f = this.fillable; return { done: f.filter((r) => r.color).length, total: f.length }; }
  get complete() { const p = this.progress; return p.total > 0 && p.done >= p.total; }

  reset() {
    this.lctx.clearRect(0, 0, WORK, WORK);
    this.anims = [];
    for (const r of this.regions) {
      r.color = null;
      // 아주 작은 칸·흰 칸(눈 반짝임 등)은 처음부터 칠해 둠
      if (r.tiny || r.natural === 'white') this.fill(r.idx, r.natural === 'white' ? '#ffffff' : COLOR[r.natural]?.hex || '#ffffff', null, true);
    }
  }

  regionAt(x, y) {
    const xi = Math.round(x), yi = Math.round(y);
    if (xi < 0 || yi < 0 || xi >= WORK || yi >= WORK) return -1;
    return this.hit[yi * WORK + xi];
  }

  // 붓 동그라미(반지름 r) 안에서 가장 많이 닿은 칸
  regionNear(x, y, r) {
    const k0 = this.regionAt(x, y);
    if (k0 >= 0 && !this.regions[k0].tiny) return k0;
    if (r <= 0) return k0;
    const votes = new Map();
    for (let a = 0; a < 12; a++) for (const f of [0.45, 0.9]) {
      const k = this.regionAt(x + Math.cos(a * Math.PI / 6) * r * f, y + Math.sin(a * Math.PI / 6) * r * f);
      if (k >= 0 && !this.regions[k].tiny) votes.set(k, (votes.get(k) || 0) + 1);
    }
    let best = -1, bv = 0;
    for (const [k, v] of votes) if (v > bv) { bv = v; best = k; }
    return best;
  }

  // 칸 k 를 색 hex 로 칠함. (x,y)에서 동그랗게 번지며 칠해짐. instant = 바로
  fill(k, hex, at = null, instant = false) {
    const r = this.regions[k];
    if (!r) return;
    this.anims = this.anims.filter((a) => a.k !== k);
    const ox = at ? at[0] : r.px, oy = at ? at[1] : r.py;
    const maxR = Math.hypot(Math.max(ox - r.x0, r.x1 - ox), Math.max(oy - r.y0, r.y1 - oy)) + 4;
    const a = { k, hex, ox, oy, maxR, t: instant ? 1 : 0 };
    if (instant) this._paint(a, 1); else this.anims.push(a);
  }

  _paint(a, p) {
    const r = this.regions[a.k], t = this.tctx;
    const w = r.mask.width, h = r.mask.height;
    t.clearRect(0, 0, w, h);
    t.globalCompositeOperation = 'source-over';
    t.fillStyle = a.hex;
    t.beginPath(); t.arc(a.ox - r.x0, a.oy - r.y0, Math.max(2, a.maxR * p), 0, Math.PI * 2); t.fill();
    // 물감이 번지는 가장자리를 조금 울퉁불퉁하게
    if (p < 1) {
      for (let i = 0; i < 9; i++) {
        const ang = i * 0.7 + a.k, rr = a.maxR * p;
        t.beginPath(); t.arc(a.ox - r.x0 + Math.cos(ang) * rr, a.oy - r.y0 + Math.sin(ang) * rr, rr * 0.18, 0, Math.PI * 2); t.fill();
      }
    }
    t.globalCompositeOperation = 'destination-in';
    t.drawImage(r.mask, 0, 0);
    t.globalCompositeOperation = 'source-over';
    this.lctx.drawImage(this.tmp, 0, 0, w, h, r.x0, r.y0, w, h);
  }

  // 매 프레임: 번지는 칠 진행
  step(dt) {
    if (!this.anims.length) return false;
    for (const a of this.anims) {
      a.t = Math.min(1, a.t + dt / 0.38);
      const e = 1 - Math.pow(1 - a.t, 3);
      this._paint(a, e);
    }
    this.anims = this.anims.filter((a) => a.t < 1);
    return true;
  }

  // 종이 그리기: 흰 종이 + 색 층 + 선(곱하기)
  draw(ctx, x, y, s) {
    ctx.save();
    ctx.fillStyle = '#fff'; ctx.fillRect(x, y, s, s);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.layer, x, y, s, s);
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(this.line, x, y, s, s);
    ctx.restore();
  }

  // 바탕 없이 그림만 오린 스티커 (하얀 테두리). 첫 화면에서 떠다니며 색이 채워짐
  sticker(cv) {
    const N = WORK, S = cv.width, x = cv.getContext('2d');
    if (!this.cut) {
      const m = canvas(N), d = new ImageData(N, N);
      for (let i = 0; i < N * N; i++) if (!this.out[i]) d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = d.data[i * 4 + 3] = 255;
      m.getContext('2d').putImageData(d, 0, 0); this.cut = m;
      this.rim = canvas(S); const r = this.rim.getContext('2d'), w = S * 0.022;
      for (let a = 0; a < 24; a++) r.drawImage(m, Math.cos(a * Math.PI / 12) * w, Math.sin(a * Math.PI / 12) * w, S, S);
      this.inner = canvas(S);
    }
    const n = this.inner.getContext('2d');
    n.globalCompositeOperation = 'source-over'; this.draw(n, 0, 0, S);
    n.globalCompositeOperation = 'destination-in'; n.drawImage(this.cut, 0, 0, S, S);
    x.clearRect(0, 0, S, S); x.drawImage(this.rim, 0, 0); x.drawImage(this.inner, 0, 0);
  }

  // 색칠책에 넣을 작은 그림 (JPEG 글자)
  thumb(size = 220) {
    const c = canvas(size), x = c.getContext('2d');
    this.draw(x, 0, 0, size);
    return c.toDataURL('image/jpeg', 0.82);
  }
}

// 그림 고르기 화면 등에 쓸 선 그림 미리보기
export async function previewOf(page, size = 200) {
  const src = await loadSource(page);
  if (!src) return null;
  const c = canvas(size); const x = c.getContext('2d');
  x.drawImage(src.line, 0, 0, size, size);
  return c;
}
