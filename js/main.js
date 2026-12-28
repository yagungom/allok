// 알록달록! 컬러링북 — 화면 흐름: 시작 → (카메라 준비) → 그림 고르기 → 칠하기 → 다 칠함 → 색칠책
import { $, $$, store, el } from './util.js';
import { PAGES, CATS, COLOR, pageById } from './pages.js';
import { Sheet, loadSource, previewOf } from './sheet.js';
import { Painter } from './game.js';
import { CameraVision, FakeVision } from './vision.js';
import { GameSound } from './sound.js';
import { speech } from './speech.js';
import * as fs from './fullscreen.js';
import { wantsPractice, askPractice } from './coach.js';
import { startLearn, KEY as LEARN } from './learn.js';

const SET_KEY = 'allok.settings', ALBUM_KEY = 'allok.album', ALBUM_MAX = 60;
const settings = Object.assign({ sfx: true, bgm: true, voice: true, mirror: true, reach: '1', model: 'lite', cam: '', mode: 'free' }, store.get(SET_KEY, {}));
const saveSettings = () => store.set(SET_KEY, settings);

const sound = new GameSound();
const app = { input: 'touch', page: null, cat: 'all', vision: null, sheet: null, fills: 0, lastSay: { t: 0, text: '' }, from: 'title' };

const painter = new Painter($('#game'), $('#hands'), {
  onColor: (key) => { sound.dip(); say(`${COLOR[key].name}!`, true); },
  onFill: (r, key) => {
    sound.splat(app.fills++);
    const c = COLOR[key];
    painter.pop(c.name, { color: c.hex, size: 0.55, x: painter.page.x + painter.page.s / 2, y: painter.page.y + painter.page.s * 0.08 });
    say(`${c.name}!`);
    updateDots();
  },
  onSame: () => sound.twinkle(),
  onComplete: () => finish(),
});

// ── 말하기 (색 이름은 너무 자주 겹치지 않게) ──
function say(text, force = false) {
  if (!settings.voice) return;
  const now = performance.now();
  if (!force && now - app.lastSay.t < 650 && app.lastSay.text === text) return;
  if (!force && now - app.lastSay.t < 350) return;
  app.lastSay = { t: now, text };
  speech.say(text, { lang: 'ko-KR', rate: 0.95, pitch: 1.15, maxMs: 3000 });
}
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b); };

// ── 화면 ──
const SCREENS = ['title', 'setup', 'loading', 'camerr', 'pick', 'play', 'album'];
function show(name) {
  for (const s of SCREENS) $(`#scr-${s}`).classList.toggle('on', s === name);
  $('#scr-done').classList.remove('on');
  document.body.dataset.screen = name;
  app.screen = name;
  painter.front = ['title', 'setup', 'loading', 'camerr'].includes(name);   // 첫 화면 쪽은 밝은 하늘색 바탕에 색칠 그림이 떠다님
}
const overlay = (id, on) => $(`#scr-${id}`).classList.toggle('on', on);

function unlockAudio() { sound.unlock(); speech.unlock(); }

// ── 시작 화면 ──
function setMode(mode) {
  settings.mode = mode; saveSettings();
  painter.setMode(mode);
  $$('.mode-btn').forEach((b) => { const on = b.dataset.mode === mode; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
}
$$('.mode-btn').forEach((b) => b.addEventListener('click', () => { unlockAudio(); sound.click(); setMode(b.dataset.mode); say(b.dataset.mode === 'real' ? '진짜 색으로 칠해요!' : '내 맘대로 칠해요!', true); }));

let want = 'touch';   // 고르기 창을 연 단추 (카메라로 / 폰으로)
function openSetup(input) { unlockAudio(); sound.click(); want = input; $('#scr-setup .privacy').hidden = input !== 'camera'; show('setup'); }
$('#btn-touch').addEventListener('click', () => openSetup('touch'));
$('#btn-cam').addEventListener('click', () => openSetup('camera'));
$('#btn-setup-back').addEventListener('click', () => { sound.click(); show('title'); });
$('#btn-go').addEventListener('click', () => { unlockAudio(); sound.click(); if (want === 'camera') { startCamera(); return; } stopCamera(); app.input = 'touch'; openPick(); });
$('#btn-camerr-touch').addEventListener('click', () => { app.input = 'touch'; openPick(); });
$('#btn-camerr-back').addEventListener('click', () => show('title'));
$('#btn-load-cancel').addEventListener('click', () => { stopCamera(); show('title'); });
$('#btn-album').addEventListener('click', () => { unlockAudio(); openAlbum('title'); });

async function startCamera() {
  show('loading');
  $('#loading-msg').textContent = '카메라를 켜고 있어요…';
  try {
    const fake = /[?&]fake/.test(location.search);
    if (!app.vision || app.vision.model !== settings.model) { app.vision?.destroy(); app.vision = fake ? new FakeVision() : new CameraVision({ model: settings.model }); }
    await app.vision.init((m) => { $('#loading-msg').textContent = m; });
    if (app.screen !== 'loading') return;
    $('#loading-msg').textContent = '카메라를 켜고 있어요…';
    await app.vision.start(settings.cam || null);
    if (app.screen !== 'loading') { app.vision.stop(); return; }
    painter.setVision(app.vision);
    app.input = 'camera';
    fillCameraList();
    openPick();
    say('손을 들어 보세요!', true);
  } catch (e) {
    console.warn(e);
    const n = e?.name || '';
    $('#camerr-msg').textContent = n === 'NotAllowedError' ? '카메라 사용을 허락해 주세요. 주소창 옆 자물쇠(또는 설정)에서 카메라를 허용으로 바꾼 뒤 다시 눌러요.'
      : n === 'NotFoundError' ? '이 기기에서 카메라를 찾지 못했어요.'
        : n === 'NotReadableError' ? '다른 앱이 카메라를 쓰고 있어요. 그 앱을 닫고 다시 해 보세요.'
          : '카메라나 손 찾기 엔진을 준비하지 못했어요. 손가락으로도 칠할 수 있어요.';
    show('camerr');
  }
}
function stopCamera() { app.vision?.stop(); painter.setVision(null); }

async function fillCameraList() {
  const cams = await CameraVision.listCameras();
  const sel = $('#set-cam'); sel.textContent = '';
  cams.forEach((c, i) => sel.append(el('option', { value: c.deviceId, text: c.label || `카메라 ${i + 1}` })));
  sel.value = app.vision?.deviceId || settings.cam || '';
  $('#cam-row').hidden = cams.length < 2;
}

// ── 그림 고르기 ──
const doneIds = () => new Set(store.get(ALBUM_KEY, []).map((a) => a.id));
function openPick() {
  show('pick');
  renderCats(); renderGrid();
  if (app.input === 'camera') $('#scr-pick').classList.add('cam'); else $('#scr-pick').classList.remove('cam');
  say('무엇을 칠할까?', true);
}
function renderCats() {
  const nav = $('#cats'); nav.textContent = '';
  for (const c of [{ key: 'all', name: '모두', color: '#ffb02e' }, ...CATS]) {
    const b = el('button', { type: 'button', class: `cat${app.cat === c.key ? ' on' : ''}`, 'data-hand': '', text: c.name });
    b.style.setProperty('--c', c.color);
    b.addEventListener('click', () => { sound.click(); app.cat = c.key; renderCats(); renderGrid(); if (c.key !== 'all') say(`${c.name}!`, true); });
    nav.append(b);
  }
}
function renderGrid() {
  const grid = $('#grid'); grid.textContent = '';
  const done = doneIds();
  const list = PAGES.filter((p) => app.cat === 'all' || p.cat === app.cat);
  for (const p of list) {
    const card = el('button', { type: 'button', class: 'pcard', 'data-hand': '', 'aria-label': p.name, hidden: true });
    const cat = CATS.find((c) => c.key === p.cat);
    card.style.setProperty('--c', cat.color);
    const pic = el('span', { class: 'pic' });
    card.append(pic, el('span', { class: 'pname', text: p.name }));
    if (done.has(p.id)) card.append(el('span', { class: 'badge', 'aria-label': '다 칠함', text: '★' }));
    card.addEventListener('click', () => { sound.click(); play(p); });
    grid.append(card);
    previewOf(p, 220).then((cv) => { if (!cv) { card.remove(); return; } pic.append(cv); card.hidden = false; });
  }
}
$('#btn-pick-back').addEventListener('click', () => { sound.click(); stopCamera(); show('title'); });
$('#btn-pick-album').addEventListener('click', () => { sound.click(); openAlbum('pick'); });

// ── 칠하기 ──
async function play(page) {
  const src = await loadSource(page);
  if (!src) return;
  app.page = page; app.fills = 0;
  app.sheet = new Sheet(page, src);
  painter.setMode(settings.mode);
  painter.reachMul = Number(settings.reach) || 1;
  painter.start(app.sheet);
  show('play');
  // 처음이면 어린이·손가락 그림이 같이 해 보여 줌 (카메라와 손가락은 따로)
  endGuide(); if (wantsPractice(LEARN, app.input)) painter.guide = startLearn(painter, { host: document.body, input: app.input, onDone: () => { painter.guide = null; } });
  $('#scr-play').classList.toggle('cam', app.input === 'camera');
  $('#play-name').textContent = page.name;
  updateDots();
  const hint = settings.mode === 'real'
    ? (app.input === 'camera' ? '팔을 휘휘 저어서 칠해요' : '그림을 문질러서 칠해요')
    : (app.input === 'camera' ? '손을 물감통에 대고, 그림으로 가져가요' : '물감통을 고르고, 그림을 문질러요');
  $('#play-hint').textContent = hint;
  $('#play-hint').classList.remove('fade'); void $('#play-hint').offsetWidth; $('#play-hint').classList.add('fade');
  say(`${josa(page.name, '을', '를')} 칠해 볼까?`, true);
  if (settings.bgm) sound.startBgm(0, 96);
}
function updateDots() {
  const d = $('#play-dots'); d.textContent = '';
  if (!app.sheet) return;
  const f = app.sheet.fillable;
  for (const r of f) {
    const i = el('i', {});
    if (r.color) i.style.setProperty('--c', COLOR[r.color].hex);
    else i.className = 'empty';
    d.append(i);
  }
}
function endGuide() { painter.guide?.close(); painter.guide = null; }
function leavePlay() { endGuide(); painter.stop(); sound.stopBgm(); app.sheet = null; }
$('#btn-play-back').addEventListener('click', () => { sound.click(); leavePlay(); openPick(); });
$('#btn-play-reset').addEventListener('click', () => { sound.click(); if (app.page) play(app.page); });

function finish() {
  const p = app.page;
  sound.finish();
  setTimeout(() => { sound.anim(p.anim); painter.pop(p.sound, { color: COLOR[app.sheet?.fillable[0]?.color || 'red']?.hex || '#ff4b4b', size: 1 }); }, 500);
  setTimeout(() => say(p.say, true), 900);
  // 색칠책에 넣기 (같은 그림은 새 것이 앞으로, 최대 60장)
  try {
    const album = store.get(ALBUM_KEY, []);
    album.unshift({ id: p.id, at: Date.now(), img: app.sheet.thumb(240) });
    while (album.length > ALBUM_MAX) album.pop();
    if (!store.set(ALBUM_KEY, album)) { album.splice(20); store.set(ALBUM_KEY, album); }
  } catch (e) { console.warn(e); }
  updateAlbumCount();
  setTimeout(() => { if (app.screen === 'play') $('#scr-done').classList.add('on'); }, 2600);
}
function nextPage() {
  const list = PAGES.filter((q) => (app.cat === 'all' || q.cat === app.cat));
  const avail = list.filter((q) => q.id !== app.page?.id);
  const done = doneIds();
  const i = list.findIndex((q) => q.id === app.page?.id);
  const order = [...list.slice(i + 1), ...list.slice(0, Math.max(0, i))];
  return order.find((q) => !done.has(q.id)) || order[0] || avail[0];
}
$('#btn-next').addEventListener('click', async () => {
  sound.click();
  let n = nextPage();
  for (let tries = 0; n && tries < PAGES.length; tries++) { if (await loadSource(n)) break; app.page = n; n = nextPage(); }
  if (n) { leavePlay(); play(n); }
});
$('#btn-again').addEventListener('click', () => { sound.click(); if (app.page) { leavePlay(); play(app.page); } });
$('#btn-done-album').addEventListener('click', () => { sound.click(); leavePlay(); openAlbum('pick'); });

// ── 색칠책 ──
function updateAlbumCount() { const n = store.get(ALBUM_KEY, []).length; $('#album-count').textContent = n ? `${n}장` : ''; }
function openAlbum(from) {
  app.from = from;
  show('album');
  const box = $('#album'); box.textContent = '';
  const list = store.get(ALBUM_KEY, []);
  $('#album-empty').hidden = list.length > 0;
  list.forEach((a, i) => {
    const p = pageById(a.id);
    const d = new Date(a.at);
    const b = el('button', { type: 'button', class: 'acard', 'data-hand': '', 'aria-label': p?.name || '그림' });
    const img = el('img', { alt: p?.name || '', src: /^data:image\/jpeg;base64,/.test(a.img) ? a.img : '' });
    b.style.setProperty('--tilt', `${((i * 37) % 7) - 3}deg`);
    b.append(img, el('span', { class: 'aname', text: `${p?.name || ''} · ${d.getMonth() + 1}월 ${d.getDate()}일` }));
    b.addEventListener('click', () => openView(i));
    box.append(b);
  });
  if (list.length) say('우리 집 색칠책이에요!', true);
}
let viewIdx = -1, delArm = 0;
function openView(i) {
  const a = store.get(ALBUM_KEY, [])[i]; if (!a) return;
  viewIdx = i; delArm = 0;
  $('#view-img').src = /^data:image\/jpeg;base64,/.test(a.img) ? a.img : '';
  const p = pageById(a.id);
  $('#view-cap').textContent = p ? p.name : '';
  $('#btn-view-del').textContent = '지우기';
  overlay('view', true);
  if (p) say(p.name, true);
}
$('#btn-view-close').addEventListener('click', () => overlay('view', false));
// 지우기는 두 번 눌러야 (실수 방지, 창 없이)
$('#btn-view-del').addEventListener('click', () => {
  if (Date.now() - delArm > 3000) { delArm = Date.now(); $('#btn-view-del').textContent = '한 번 더 누르면 지워요'; return; }
  const list = store.get(ALBUM_KEY, []); list.splice(viewIdx, 1); store.set(ALBUM_KEY, list);
  overlay('view', false); updateAlbumCount(); openAlbum(app.from);
});
$('#btn-album-back').addEventListener('click', () => { sound.click(); if (app.from === 'title') { stopCamera(); show('title'); } else openPick(); });

// ── 설정 ──
const chk = (id, key, fn) => { const c = $(id); c.checked = !!settings[key]; c.addEventListener('change', () => { settings[key] = c.checked; saveSettings(); fn?.(c.checked); }); };
chk('#set-sfx', 'sfx', (v) => { sound.sfxOn = v; });
chk('#set-bgm', 'bgm', (v) => { sound.bgmOn = v; if (!v) sound.stopBgm(); else if (app.screen === 'play') sound.startBgm(0, 96); });
chk('#set-voice', 'voice', (v) => { speech.on = v; if (!v) speech.stop(); });
chk('#set-mirror', 'mirror');
for (const [id, key] of [['#set-reach', 'reach'], ['#set-model', 'model'], ['#set-cam', 'cam']]) {
  const s = $(id); if (settings[key]) s.value = settings[key];
  s.addEventListener('change', () => {
    settings[key] = s.value; saveSettings();
    if (key === 'reach') painter.reachMul = Number(s.value) || 1;
    if (key === 'cam' && app.vision?.running) app.vision.start(s.value).catch(() => {});
  });
}
sound.sfxOn = settings.sfx; sound.bgmOn = settings.bgm; speech.on = settings.voice;
$('#btn-settings').addEventListener('click', () => { unlockAudio(); $('#voice-credit').textContent = speech.credit || ''; overlay('settings', true); });
$('#btn-practice').addEventListener('click', () => { sound.click(); askPractice(); overlay('settings', false); say('그림을 고르면 같이 칠해 봐요!', true); });
$('#btn-settings-close').addEventListener('click', () => overlay('settings', false));

// ── 전체화면 ──
const fsBtn = $('#btn-fs');
if (!fs.supported() || fs.isStandalone()) fsBtn.hidden = true;
fsBtn.addEventListener('click', () => { fs.toggle().catch(() => {}); });

// ── 손으로 버튼 누르기 + 거울 화면 ──
const dwell = new Map();
const mirror = $('#mirror'), mctx = mirror.getContext('2d');
function handLoop() {
  const now = performance.now();
  const pts = app.input === 'camera' ? painter.handPoints() : [];
  const seen = new Set();
  for (const h of pts) {
    seen.add(h.key);
    const hit = document.elementFromPoint(h.x, h.y)?.closest?.('[data-hand]');
    const target = hit && !hit.hidden && !hit.disabled && hit.closest('.screen.on') ? hit : null;
    let d = dwell.get(h.key);
    if (!d || d.el !== target) { d = { el: target, t0: now, cool: d?.cool || 0 }; dwell.set(h.key, d); }
    const b = painter.brushes.get(h.key);
    $$('.hand-hover').forEach((e) => { if (![...dwell.values()].some((x) => x.el === e)) e.classList.remove('hand-hover'); });
    if (target && now > d.cool) {
      target.classList.add('hand-hover');
      const ms = Number(target.dataset.handMs) || 1000;
      const p = (now - d.t0) / ms;
      if (b) b.dwell = Math.min(1, p);
      if (p >= 1) { d.cool = now + 900; d.t0 = now + 900; if (b) b.dwell = 0; target.classList.remove('hand-hover'); target.click(); }
    } else if (b) b.dwell = 0;
  }
  for (const k of dwell.keys()) if (!seen.has(k)) dwell.delete(k);
  if (!pts.length) $$('.hand-hover').forEach((e) => e.classList.remove('hand-hover'));
  // 거울: 카메라로 칠할 때 왼쪽 위 작은 화면
  const showMirror = app.input === 'camera' && settings.mirror && app.screen === 'play' && app.vision?.running;
  mirror.classList.toggle('on', !!showMirror);
  if (showMirror) {
    const w = mirror.width, h = mirror.height;
    mctx.clearRect(0, 0, w, h);
    app.vision.drawVideo(mctx, 0, 0, w, h);
    for (const a of app.vision.persons) for (const i of [15, 16]) {
      if (a[i * 3 + 2] < 0.3) continue;
      mctx.fillStyle = '#ffd43b'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 3;
      mctx.beginPath(); mctx.arc(a[i * 3] * w, a[i * 3 + 1] * h, 9, 0, Math.PI * 2); mctx.fill(); mctx.stroke();
    }
  }
  requestAnimationFrame(handLoop);
}
requestAnimationFrame(handLoop);

// ── 처음 ──
setMode(settings.mode);
updateAlbumCount();
show('title');
painter.loadFloaters(['apple', 'trex', 'car', 'cat', 'fish', 'plane'].map(pageById).filter(Boolean));
document.addEventListener('visibilitychange', () => { if (document.hidden) { sound.stopBgm(); speech.stop(); } else if (app.screen === 'play' && settings.bgm) sound.startBgm(0, 96); });
// 시험용: ?page=apple 로 바로 그 그림
const q = new URLSearchParams(location.search);
if (q.get('page') && pageById(q.get('page'))) { app.input = 'touch'; play(pageById(q.get('page'))); }
if (q.has('test')) window.__t = { painter, app };
