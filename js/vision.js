// 카메라 → 손 위치. 무거운 인식은 워커에서, 여기서는 영상 받기와 손 → 화면 붓 위치 바꾸기만
// 개인정보: 카메라 영상은 이 기기의 메모리 안에서만 처리되고, 저장·전송되지 않습니다.
import { PoseCore } from './pose-core.js';
import { Cutout } from './cutout.js';

const abs = (p) => new URL(p, document.baseURI).href;
const PATHS = { BUNDLE: 'vendor/mediapipe/vision_bundle.mjs', WASM: 'vendor/mediapipe/wasm', POSE: { lite: 'models/pose_landmarker_lite.task', full: 'models/pose_landmarker_full.task' } };
const HANDS = [[15, 17, 19, 21, 'L'], [16, 18, 20, 22, 'R']];
export const MAX_PEOPLE = 2;

export class CameraVision {
  constructor({ model = 'lite' } = {}) {
    this.kind = 'camera'; this.model = model;
    this.video = document.createElement('video');
    this.video.muted = true; this.video.playsInline = true; this.video.setAttribute('playsinline', '');
    this.PW = 448; this.PH = 252;
    this.cutout = new Cutout();   // 방을 지우고 오려 낸 사람 (작은 거울용)
    this.persons = []; this.seq = 0; this.at = 0; this.running = false; this.busy = false; this.ready = false; this.fid = 0;
    this.useWorker = typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function';
  }

  _cfg() { return { bundleUrl: abs(PATHS.BUNDLE), wasmBase: abs(PATHS.WASM).replace(/\/$/, ''), poseModel: abs(PATHS.POSE[this.model] || PATHS.POSE.lite), maxPeople: MAX_PEOPLE }; }

  async init(progress) {
    if (this.ready) return;
    if (this.useWorker) {
      try { await this._initWorker(progress); this.ready = true; return; }
      catch (e) { console.warn('워커 사용 불가 → 화면 쪽에서 처리', e); try { this.worker?.terminate(); } catch { /* noop */ } this.worker = null; }
    }
    this.core = new PoseCore(this._cfg());
    await this.core.init(progress);
    this.ready = true;
  }

  _initWorker(progress) {
    return new Promise((resolve, reject) => {
      const w = new Worker(new URL('./pose-worker.js', import.meta.url));
      this.worker = w;
      const timer = setTimeout(() => reject(new Error('worker init timeout')), 90000);
      w.onmessage = (e) => {
        const m = e.data;
        if (m.type === 'progress') progress?.(m.msg);
        else if (m.type === 'ready') { clearTimeout(timer); w.onmessage = (ev) => this._apply(ev.data); resolve(); }
        else if (m.type === 'error') { clearTimeout(timer); reject(new Error(m.message)); }
      };
      w.onerror = (ev) => { clearTimeout(timer); ev.preventDefault?.(); reject(new Error(ev.message || 'worker error')); };
      w.postMessage({ type: 'init', cfg: this._cfg() });
    });
  }

  static async listCameras() {
    try { return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput'); } catch { return []; }
  }

  async start(deviceId = null) {
    this.stop();
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no-camera-api'), { name: 'NotSupportedError' });
    const video = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } };
    if (deviceId) video.deviceId = { exact: deviceId }; else video.facingMode = { ideal: 'user' };
    this.stream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
    this.video.srcObject = this.stream;
    await this.video.play();
    this.deviceId = this.stream.getVideoTracks()[0]?.getSettings?.().deviceId || deviceId;
    this.running = true; this.busy = false;
    this._loop();
  }

  stop() {
    this.running = false;
    if (this.stream) { this.stream.getTracks().forEach((t) => t.stop()); this.stream = null; }
    this.video.srcObject = null; this.persons = []; this.cutout.clear();
  }

  _loop() {
    if (!this.running) return;
    const v = this.video;
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => { this._process(); this._loop(); });
    else requestAnimationFrame(() => { this._process(); this._loop(); });
  }

  // 영상을 16:9로 잘라 좌우 반전 (거울처럼)
  drawVideo(ctx, x, y, w, h) {
    const v = this.video;
    if (!v.videoWidth) return false;
    const tr = w / h, vr = v.videoWidth / v.videoHeight;
    let sx = 0, sy = 0, sw = v.videoWidth, sh = v.videoHeight;
    if (vr > tr) { sw = sh * tr; sx = (v.videoWidth - sw) / 2; } else { sh = sw / tr; sy = (v.videoHeight - sh) / 2; }
    ctx.save(); ctx.translate(x + w, y); ctx.scale(-1, 1);
    ctx.drawImage(v, sx, sy, sw, sh, 0, 0, w, h);
    ctx.restore();
    return true;
  }

  _process() {
    if (!this.running || !this.ready || !this.video.videoWidth) return;
    if (this.busy && performance.now() - this.busySince < (this.worker ? 4000 : 1500)) return;
    const small = this.cutout.hold(this.PW, this.PH, (c, w, h) => this.drawVideo(c, 0, 0, w, h));
    this.busy = true; this.busySince = performance.now();
    const id = ++this.fid;
    if (this.worker) {
      createImageBitmap(small).then((bmp) => {
        if (!this.worker || !this.running) { bmp.close(); this.busy = false; return; }
        this.worker.postMessage({ type: 'frame', id, bitmap: bmp }, [bmp]);
      }, () => { this.busy = false; });
    } else {
      try { this._apply({ type: 'result', id, ...this.core.process(small) }); } catch (e) { console.warn(e); this.busy = false; }
    }
  }

  _apply(r) {
    if (r?.type !== 'result') return;
    const fresh = r.id === this.fid; // 기다리다 다시 보낸 뒤 늦게 온 결과면 지금 잡아 둔 장면과 짝이 안 맞음 → 오리기에는 안 씀
    if (fresh) this.busy = false;
    if (!this.running) { r.mask?.close?.(); return; } // 끈 뒤에 늦게 온 결과
    if (fresh) this.cutout.apply(r.mask); else r.mask?.close?.();
    this.persons = r.persons || []; this.seq++; this.at = performance.now();
  }

  destroy() { this.stop(); try { this.worker?.terminate(); } catch { /* noop */ } this.worker = null; }
}

// 시험용 가짜 카메라 (?fake): 손 두 개가 천천히 원을 그림
export class FakeVision {
  constructor() { this.kind = 'camera'; this.fake = true; this.persons = []; this.seq = 0; this.ready = true; this.t0 = performance.now(); }
  async init() {}
  async start() { this.running = true; const tick = () => { if (!this.running) return; this._gen(); this.seq++; this.at = performance.now(); setTimeout(tick, 33); }; tick(); }
  stop() { this.running = false; this.persons = []; }
  destroy() { this.stop(); }
  _gen() {
    const t = (performance.now() - this.t0) / 1000;
    const a = new Array(99).fill(0);
    const set = (i, x, y) => { a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = 0.99; };
    set(0, 0.5, 0.3); set(2, 0.49, 0.28); set(5, 0.51, 0.28);
    set(11, 0.56, 0.45); set(12, 0.44, 0.45); set(23, 0.54, 0.7); set(24, 0.46, 0.7);
    const rx = 0.5 + Math.cos(t * 0.9) * 0.2, ry = 0.42 + Math.sin(t * 1.3) * 0.18;
    const lx = 0.5 + Math.cos(t * 0.7 + 2) * 0.22, ly = 0.45 + Math.sin(t * 1.1 + 1) * 0.2;
    for (const i of [15, 17, 19, 21]) set(i, rx, ry);
    for (const i of [16, 18, 20, 22]) set(i, lx, ly);
    this.persons = [a];
  }
}

// 사람 관절 → 화면 붓 위치. 몸 기준(어깨 가운데에서 팔 길이만큼)이라 멀리 서도 화면 끝까지 닿음
//  손이 엉덩이 아래로 내려가 있으면 붓을 들지 않음 (쉬는 손이 칠하지 않게)
export function handsFrom(persons, W, H, reachMul = 1) {
  const out = [];
  persons.forEach((a, pi) => {
    const X = (i) => a[i * 3], Y = (i) => a[i * 3 + 1], V = (i) => a[i * 3 + 2];
    // 영상 비율 16:9 → 거리 계산은 같은 단위로
    const ax = 16 / 9;
    const scx = (X(11) + X(12)) / 2, scy = (Y(11) + Y(12)) / 2;
    const sh = Math.hypot((X(11) - X(12)) * ax, Y(11) - Y(12));
    const torso = Math.hypot((scx - (X(23) + X(24)) / 2) * ax, scy - (Y(23) + Y(24)) / 2);
    const b = Math.max(sh, torso * 0.62, 0.03);
    const reach = b * 2.2 / reachMul;
    for (const [w, pk, ix, th, side] of HANDS) {
      if (Math.max(V(w), V(ix)) < 0.3) continue;
      const kx = (X(pk) + X(ix) + X(th)) / 3, ky = (Y(pk) + Y(ix) + Y(th)) / 3;
      const hx = X(w) + (kx - X(w)) * 1.3, hy = Y(w) + (ky - Y(w)) * 1.3;
      const nx = ((hx - scx) * ax) / reach, ny = (hy - (scy + b * 0.35)) / reach;
      const active = hy < scy + b * 1.45;
      out.push({ key: `${pi}${side}`, person: pi, x: W / 2 + nx * W * 0.58, y: H / 2 + ny * H * 0.8, active });
    }
  });
  return out;
}
