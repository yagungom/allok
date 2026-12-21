// 임시 코드 그림 — Codex 선 그림(assets/pages/<id>.png)이 오기 전까지 쓰는 간단한 그림 10장
//  400×400 상자 기준. regions = 칠하는 칸(뒤에서 앞 순서), lines = 칠하지 않는 선, dots = 눈·씨 같은 점
//  선 그림(흰 바탕 검은 선)과 '진짜 색' 그림을 같이 만들어서, Codex 그림과 똑같은 방법으로 칸을 나눔
import { COLOR } from './pages.js';

const C = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const E = (x, y, rx, ry) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
const R = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
const eye = (x, y, r = 11) => ({ d: C(x, y, r), fill: '#222', shine: [x + r * 0.35, y - r * 0.35, r * 0.38] });

const ART = {
  apple: {
    regions: [
      { d: R(191, 62, 18, 70, 8), c: 'brown' },
      { d: 'M200 118C150 82 66 98 66 200C66 292 128 362 176 352C190 349 210 349 224 352C272 362 334 292 334 200C334 98 250 82 200 118Z', c: 'red' },
      { d: 'M206 104C226 60 280 50 306 66C290 102 240 116 206 104Z', c: 'green' },
    ],
    lines: ['M222 96C248 84 270 76 290 70'],
    dots: [eye(160, 215), eye(240, 215)],
    smile: [200, 250, 28],
  },
  strawberry: {
    regions: [
      { d: R(193, 56, 14, 50, 6), c: 'brown' },
      { d: 'M200 362C116 320 64 222 86 160C106 106 294 106 314 160C336 222 284 320 200 362Z', c: 'red' },
      { d: 'M200 150L148 168L164 136L122 120L174 112L168 78L200 104L232 78L226 112L278 120L236 136L252 168Z', c: 'green' },
    ],
    dots: [[140, 190], [200, 185], [260, 190], [120, 240], [170, 250], [230, 250], [280, 240], [150, 295], [200, 300], [250, 295], [200, 335]]
      .map(([x, y]) => ({ d: E(x, y, 5, 8), fill: '#222' })),
  },
  carrot: {
    regions: [
      { d: 'M200 136C160 112 128 72 144 44C170 54 190 86 200 112C204 72 204 46 220 30C242 56 226 96 212 122C236 92 266 72 288 82C272 112 236 132 200 136Z', c: 'green' },
      { d: 'M138 142C170 120 240 120 266 146C282 162 232 282 206 362C200 374 192 372 190 360C164 282 118 166 138 142Z', c: 'orange' },
    ],
    lines: ['M162 192L194 198', 'M220 232L246 226', 'M174 264L200 270', 'M214 306L232 302'],
  },
  tomato: {
    regions: [
      { d: E(200, 225, 145, 120), c: 'red' },
      { d: 'M200 108L162 96L176 126L130 132L172 146L158 176L200 152L242 176L228 146L270 132L224 126L238 96Z', c: 'green' },
      { d: R(193, 66, 14, 46, 6), c: 'green' },
    ],
    lines: ['M110 250C120 290 150 315 180 325'],
  },
  chick: {
    regions: [
      { d: 'M160 330L146 372L178 362L190 372L188 330Z M212 330L210 372L222 362L254 372L240 330Z', c: 'orange' },
      { d: E(200, 262, 104, 86), c: 'yellow' },
      { d: C(200, 158, 68), c: 'yellow' },
      { d: 'M136 248C104 262 110 316 160 314C176 292 170 262 136 248Z', c: 'yellow' },
      { d: 'M182 172L218 172L200 200Z', c: 'orange' },
      { d: 'M188 92C180 70 196 60 204 76C210 60 228 66 214 92Z', c: 'yellow' },
    ],
    dots: [eye(174, 148, 10), eye(226, 148, 10)],
  },
  fish: {
    regions: [
      { d: 'M290 200L370 136L356 200L370 264Z', c: 'orange' },
      { d: 'M140 130C170 84 236 88 256 132Z', c: 'orange' },
      { d: E(190, 205, 124, 84), c: 'blue' },
      { d: 'M150 215C170 240 200 248 218 240C210 226 180 214 150 215Z', c: 'yellow' },
    ],
    lines: ['M250 140C270 180 270 230 250 270', 'M100 236C110 250 125 256 140 254'],
    dots: [eye(120, 190, 14)],
  },
  trex: {
    regions: [
      { d: 'M118 258C80 268 40 298 18 332C70 332 120 312 152 300Z', c: 'green' },
      { d: 'M148 300L142 366L188 366L186 304Z M212 304L210 366L254 366L246 298Z', c: 'green' },
      { d: 'M148 186L160 150L180 174L196 140L214 170L230 150L236 186Z', c: 'orange' },
      { d: 'M108 270C108 198 160 170 212 170C252 170 272 200 272 240C272 300 232 332 182 332C140 332 108 310 108 270Z', c: 'green' },
      { d: 'M206 196C196 122 228 78 290 78C352 78 378 108 372 142C366 170 330 172 300 172C280 176 266 200 256 218Z', c: 'green' },
      { d: 'M150 260C160 300 200 315 235 300C230 270 190 250 150 260Z', c: 'yellow' },
    ],
    lines: ['M300 148C320 156 344 154 362 146', 'M252 232C270 236 284 246 288 258'],
    dots: [eye(318, 112, 11)],
  },
  brachio: {
    regions: [
      { d: 'M100 270C60 280 40 300 24 322C70 316 100 302 120 296Z', c: 'blue' },
      { d: 'M120 300L116 366L154 366L156 306Z M240 300L236 366L274 366L276 304Z', c: 'blue' },
      { d: 'M248 246C258 182 268 120 286 80C296 56 344 56 350 80C354 98 332 104 316 104C306 146 302 204 304 256Z', c: 'blue' },
      { d: E(200, 272, 112, 66), c: 'blue' },
      { d: C(160, 262, 18), c: 'yellow' },
      { d: C(220, 248, 14), c: 'yellow' },
      { d: C(250, 290, 12), c: 'yellow' },
    ],
    dots: [eye(320, 76, 8)],
  },
  car: {
    regions: [
      { d: 'M48 262C48 232 70 222 100 216L132 160C142 146 156 140 176 140L256 140C276 140 290 150 300 166L330 216C356 222 362 236 362 262L362 292L48 292Z', c: 'red' },
      { d: 'M146 210L166 164L200 164L200 210Z', c: 'blue' },
      { d: 'M216 210L216 164L260 164C270 164 278 170 286 180L302 210Z', c: 'blue' },
    ],
    wheels: [[120, 296], [290, 296]],
    lines: ['M208 222L208 286', 'M226 236L246 236'],
  },
  boat: {
    regions: [
      { d: R(194, 76, 12, 214, 5), c: 'brown' },
      { d: 'M212 88L212 268L332 268Z', c: 'yellow' },
      { d: 'M188 120L188 268L96 268Z', c: 'orange' },
      { d: 'M66 284L334 284L292 346L108 346Z', c: 'red' },
      { d: 'M14 326C54 306 94 346 134 326C174 306 214 346 254 326C294 306 334 346 386 326L386 386L14 386Z', c: 'blue' },
    ],
    lines: [C(150, 312, 10), C(200, 312, 10), C(250, 312, 10)],
  },
};

export const hasPlaceholder = (id) => !!ART[id];

// 선 그림 + 진짜 색 그림을 size×size 캔버스 두 장으로
export function renderPlaceholder(id, size) {
  const a = ART[id];
  if (!a) return null;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, size, size); x.scale(size / 400, size / 400); x.lineJoin = 'round'; x.lineCap = 'round'; return [c, x]; };
  const [line, l] = mk(), [color, k] = mk();
  for (const r of a.regions) {
    const p = new Path2D(r.d);
    l.fillStyle = '#fff'; l.fill(p); l.lineWidth = 9; l.strokeStyle = '#1d1d1d'; l.stroke(p);
    k.fillStyle = COLOR[r.c].hex; k.fill(p);
  }
  for (const ctx of [l, k]) {
    ctx.strokeStyle = '#1d1d1d'; ctx.lineWidth = 7;
    for (const d of a.lines || []) ctx.stroke(new Path2D(d));
    for (const w of a.wheels || []) {
      const [x, y] = w;
      ctx.fillStyle = '#2b2b2b'; ctx.beginPath(); ctx.arc(x, y, 38, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d7dde3'; ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill();
    }
    for (const d of a.dots || []) {
      ctx.fillStyle = d.fill; ctx.fill(new Path2D(d.d));
      if (d.shine) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(d.shine[0], d.shine[1], d.shine[2], 0, Math.PI * 2); ctx.fill(); }
    }
    if (a.smile) { const [x, y, r] = a.smile; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(x, y - r * 0.6, r, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke(); }
  }
  return { line, color };
}
