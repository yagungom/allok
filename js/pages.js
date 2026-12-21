// 색칠 그림 목록 — 그림 하나 = 선 그림(assets/pages/<id>.png, Codex가 그림)
//  · 선 그림 파일이 아직 없으면 js/placeholder.js 의 코드 그림(임시)으로, 그것도 없으면 목록에서 숨김
//  · say: 다 칠하면 읽어 주는 말 / sound: 그림이 움직일 때 나오는 말풍선 / anim: 움직이는 방식
//  · colors: '진짜 색' 모드에서 칸에 넣을 색. 가장 큰 칸부터 차례로 (hints 가 있으면 그 자리 칸은 그 색)
//  · hints: [[x, y, 색], …] x·y는 그림 안 0~1 비율. Claude가 Codex 그림을 보고 적어 넣음
//  · 그림을 더하려면: 여기에 한 줄 + docs/PROMPTS.md 에 프롬프트 + Codex가 assets/pages/<id>.png

// 물감 8색 (아이 눈에 또렷하게, 서로 헷갈리지 않게)
export const PALETTE = Object.freeze([
  { key: 'red', name: '빨강', adj: '빨간', hex: '#ff4b4b', dark: '#c42727' },
  { key: 'orange', name: '주황', adj: '주황', hex: '#ff9a2e', dark: '#c76a0c' },
  { key: 'yellow', name: '노랑', adj: '노란', hex: '#ffd43b', dark: '#c79e05' },
  { key: 'green', name: '초록', adj: '초록', hex: '#41c25e', dark: '#228a3a' },
  { key: 'blue', name: '파랑', adj: '파란', hex: '#3d8bff', dark: '#1f5fc4' },
  { key: 'purple', name: '보라', adj: '보라색', hex: '#a066f0', dark: '#6e3cba' },
  { key: 'pink', name: '분홍', adj: '분홍', hex: '#ff8cc6', dark: '#d25596' },
  { key: 'brown', name: '갈색', adj: '갈색', hex: '#b0723f', dark: '#7a4a22' },
]);
export const COLOR = Object.fromEntries(PALETTE.map((c) => [c.key, c]));

export const CATS = Object.freeze([
  { key: 'animal', name: '동물', color: '#ff9a2e' },
  { key: 'fruit', name: '과일', color: '#ff4b4b' },
  { key: 'veg', name: '채소', color: '#41c25e' },
  { key: 'dino', name: '공룡', color: '#3d8bff' },
  { key: 'ride', name: '탈것', color: '#a066f0' },
]);

import { HINTS } from './hints.js';

const P = (id, cat, name, say, anim, sound, colors, hints = null) => ({ id, cat, name, say, anim, sound, colors, hints: hints || HINTS[id] || null });

export const PAGES = Object.freeze([
  // 동물
  P('cat', 'animal', '고양이', '고양이! 주황 고양이!', 'hop', '야옹!', ['orange', 'pink', 'orange']),
  P('dog', 'animal', '강아지', '강아지! 갈색 강아지!', 'hop', '멍멍!', ['brown', 'brown', 'red']),
  P('chick', 'animal', '병아리', '병아리! 노란 병아리!', 'hop', '삐약삐약!', ['yellow', 'orange', 'yellow']),
  P('pig', 'animal', '돼지', '돼지! 분홍 돼지!', 'hop', '꿀꿀!', ['pink', 'pink', 'pink']),
  P('fish', 'animal', '물고기', '물고기! 파란 물고기!', 'swim', '뻐끔뻐끔!', ['blue', 'yellow', 'orange']),
  P('rabbit', 'animal', '토끼', '토끼! 분홍 토끼!', 'hop', '깡충깡충!', ['pink', 'pink', 'orange']),
  // 과일
  P('apple', 'fruit', '사과', '사과! 빨간 사과!', 'bounce', '아삭!', ['red', 'green', 'brown']),
  P('banana', 'fruit', '바나나', '바나나! 노란 바나나!', 'bounce', '냠냠!', ['yellow', 'yellow', 'brown']),
  P('strawberry', 'fruit', '딸기', '딸기! 빨간 딸기!', 'bounce', '새콤달콤!', ['red', 'green', 'brown']),
  P('grape', 'fruit', '포도', '포도! 보라색 포도!', 'bounce', '톡톡!', ['purple', 'purple', 'green']),
  P('watermelon', 'fruit', '수박', '수박! 초록 수박!', 'bounce', '시원해!', ['red', 'green', 'green']),
  // 채소
  P('carrot', 'veg', '당근', '당근! 주황 당근!', 'bounce', '아삭아삭!', ['orange', 'green', 'green']),
  P('tomato', 'veg', '토마토', '토마토! 빨간 토마토!', 'bounce', '톡!', ['red', 'green', 'green']),
  P('eggplant', 'veg', '가지', '가지! 보라색 가지!', 'bounce', '쭉쭉!', ['purple', 'green', 'green']),
  P('corn', 'veg', '옥수수', '옥수수! 노란 옥수수!', 'bounce', '팡팡!', ['yellow', 'green', 'green']),
  P('broccoli', 'veg', '브로콜리', '브로콜리! 초록 브로콜리!', 'bounce', '쑥쑥!', ['green', 'green', 'green']),
  // 공룡 (무섭지 않게, 웃는 얼굴)
  P('trex', 'dino', '티라노', '티라노! 초록 티라노!', 'roar', '크앙!', ['green', 'green', 'orange']),
  P('brachio', 'dino', '브라키오', '브라키오! 파란 브라키오!', 'roar', '우웅!', ['blue', 'blue', 'yellow']),
  P('tricera', 'dino', '트리케라톱스', '트리케라톱스! 주황 트리케라톱스!', 'roar', '크르릉!', ['orange', 'yellow', 'yellow']),
  P('stego', 'dino', '스테고', '스테고! 초록 스테고!', 'roar', '쿵쿵!', ['green', 'red', 'green']),
  // 탈것
  P('car', 'ride', '자동차', '자동차! 빨간 자동차!', 'drive', '부릉부릉!', ['red', 'blue', 'blue']),
  P('bus', 'ride', '버스', '버스! 노란 버스!', 'drive', '빵빵!', ['yellow', 'blue', 'blue']),
  P('plane', 'ride', '비행기', '비행기! 파란 비행기!', 'fly', '슝!', ['blue', 'red', 'red']),
  P('boat', 'ride', '배', '배! 빨간 배!', 'float', '둥실둥실!', ['red', 'yellow', 'blue']),
  P('train', 'ride', '기차', '기차! 초록 기차!', 'drive', '칙칙폭폭!', ['green', 'red', 'blue']),
]);

export const pageById = (id) => PAGES.find((p) => p.id === id);
