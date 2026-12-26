// 별도 처리(Web Worker): 자세 인식을 여기서 돌려 색칠 화면이 끊기지 않게
let core = null;
self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'init') {
    try {
      const { PoseCore } = await import('./pose-core.js');
      core = new PoseCore(m.cfg);
      const info = await core.init((msg) => self.postMessage({ type: 'progress', msg }));
      self.postMessage({ type: 'ready', info });
    } catch (err) { self.postMessage({ type: 'error', message: String(err?.message || err) }); }
  } else if (m.type === 'frame' && core) {
    let r;
    try { r = core.process(m.bitmap); if (r.mask) r.mask = await createImageBitmap(r.mask); } catch (err) { r = { persons: [], error: String(err?.message || err) }; }
    try { m.bitmap.close(); } catch { /* noop */ }
    self.postMessage({ type: 'result', id: m.id, ...r }, r.mask ? [r.mask] : []);
  }
};
