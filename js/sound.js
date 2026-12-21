// 알록달록 효과음 — 직접 합성(음원 파일 없음): 물감 촥!, 물감통 퐁, 다 칠했을 때 빰빠밤, 공룡 크앙
import { Sound } from './audio.js';

export class GameSound extends Sound {
  _noise(dur, { type = 'bandpass', freq = 1800, q = 1.2, vol = 0.4, when = 0, slideTo = null } = {}) {
    if (!this.ctx || !this.noise) return;
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource(); src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t); src.stop(t + dur + 0.05);
  }
  // 촥! 물감 뿌리기 — 칠할 때마다 음이 조금씩 올라감
  splat(n = 0) {
    this.sfx(() => {
      this._noise(0.16, { type: 'lowpass', freq: 2400, slideTo: 300, vol: 0.5 });
      const f = 392 * Math.pow(2, ([0, 2, 4, 7, 9, 12, 14, 16][n % 8]) / 12);
      this.tone(f, 0.16, { type: 'triangle', vol: 0.18, slide: f * 1.25, when: 0.02 });
    });
  }
  // 퐁 (물감통 고르기)
  dip() { this.sfx(() => { this.tone(520, 0.1, { type: 'sine', vol: 0.28, slide: 900 }); this.tone(1040, 0.08, { type: 'sine', vol: 0.1, when: 0.05 }); }); }
  // 반짝 (이미 칠한 곳)
  twinkle() { this.sfx(() => [1568, 2093].forEach((f, i) => this.tone(f, 0.08, { type: 'sine', vol: 0.08, when: i * 0.05 }))); }
  // 다 칠했다!
  finish() {
    this.sfx(() => {
      [523, 659, 784, 1047, 880, 1047, 1319].forEach((f, i) => this.tone(f, 0.2, { type: 'triangle', vol: 0.22, when: i * 0.1 }));
      [1568, 2093, 2637].forEach((f, i) => this.tone(f, 0.12, { type: 'sine', vol: 0.06, when: 0.75 + i * 0.07 }));
    });
  }
  // 그림마다 움직일 때 소리
  anim(kind) {
    this.sfx(() => {
      if (kind === 'roar') { this._noise(0.7, { type: 'lowpass', freq: 900, slideTo: 200, vol: 0.55, q: 3 }); this.tone(110, 0.6, { type: 'sawtooth', vol: 0.12, slide: 70 }); }
      else if (kind === 'drive') { this.tone(90, 0.8, { type: 'sawtooth', vol: 0.08, slide: 160 }); this._noise(0.8, { type: 'lowpass', freq: 400, vol: 0.2 }); }
      else if (kind === 'fly') this._noise(0.9, { type: 'bandpass', freq: 600, slideTo: 2400, vol: 0.35 });
      else if (kind === 'hop') [0, 0.32, 0.64].forEach((w) => this.tone(300, 0.14, { type: 'sine', vol: 0.2, slide: 700, when: w }));
      else [0, 0.2].forEach((w) => this.tone(600, 0.12, { type: 'triangle', vol: 0.16, slide: 1100, when: w }));
    });
  }
  click() { this.sfx(() => this.tone(880, 0.06, { type: 'triangle', vol: 0.14 })); }
}
