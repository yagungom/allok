// 따라 하기 (처음 한 번): 물감통 고르기 → 그림 문지르기를 어린이(카메라)·손가락이 같이 해 보여 줌.  틀은 js/coach.js
//  색 이름 말하기는 놀이가 스스로 해 주므로 여기서는 그림만
import { Coach, at } from './coach.js';

export const KEY = 'allok.learned';
const FILLS = 2; // 이만큼 칠하면 끝

export function startLearn(P, opts) {
  const touch = opts.input === 'touch', shirt = '#ff6b5a', t0 = performance.now(), filled = () => (P.sheet ? P.sheet.progress.done : FILLS);
  const steps = [
    // 물감통을 톡. 내 맘대로 칠하기에만 있음 (진짜 색 모드는 색이 저절로 나옴)
    { id: 'pot', side: 'M', done: () => P.mode !== 'free' || filled() > 0 || P.pots.some((p) => p.dip > t0), loop: 2,
      kid: (q) => { const k = at(q, 0.2, 0, 0.7, 1, 1.5, 1, 1.9, 0); return { shirt, L: [-58 - 68 * k, 74 - 78 * k], R: [58, 74], look: -k, face: k > 0.7 ? 'open' : 'smile' }; },
      finger: () => { const p = P.pots[2] || P.pots[0]; return p ? { x: p.x / P.W, y: p.y / P.H } : null; } },
    // 그림을 쓱쓱
    { id: 'paint', side: 'L', done: () => filled() >= FILLS || P.state === 'done', loop: 1.8,
      kid: (q) => { const s = Math.sin(q * 7); return { shirt, L: [-70 + s * 24, -8 + Math.cos(q * 7) * 26], R: [70 + s * 24, -8 - Math.cos(q * 7) * 26], tilt: s * 0.06, face: 'open' }; },
      finger: () => { const g = P.inner, s = P.guide?.t * 5 || 0; return P.brushes.size ? null : { x: (g.x + g.s * (0.5 + Math.sin(s) * 0.2)) / P.W, y: (g.y + g.s * (0.52 + Math.sin(s * 0.4) * 0.16)) / P.H, press: 0.9 }; } },
  ];
  return new Coach({ ...opts, key: KEY, beside: true, here: () => P.state === 'play', steps: steps.map((s) => ({ ...s, kid: touch ? null : s.kid, finger: touch ? s.finger : null })) });
}
