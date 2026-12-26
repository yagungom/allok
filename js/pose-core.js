// 자세 인식 핵심 (워커·화면 쪽 같이 씀) — 손 위치 + 사람 모양(작은 거울에서 방을 지우고 사람만 보여 주기용)
//  결과: persons = 사람마다 관절 33개 (x, y, 보이는 정도) 0~1 비율, mask = 사람들 모양을 합친 그림(ImageData) 또는 null
// 개인정보: 영상 프레임은 이 기기 안에서만 처리되고 저장·전송되지 않습니다.
import { mergeMasks } from './cutout.js';

export class PoseCore {
  constructor(o) { Object.assign(this, o); this.lastTs = -1; this.persons = []; this.ms = 0; }

  async init(progress) {
    progress?.('손 찾는 엔진 불러오는 중… (처음 한 번만 조금 걸려요)');
    const mod = await import(this.bundleUrl);
    const fileset = await mod.FilesetResolver.forVisionTasks(this.wasmBase);
    progress?.('손 찾기 준비 중…');
    const make = (delegate) => mod.PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: this.poseModel, delegate }, runningMode: 'VIDEO',
      numPoses: this.maxPeople, outputSegmentationMasks: true, minPoseDetectionConfidence: 0.45, minPosePresenceConfidence: 0.45, minTrackingConfidence: 0.45,
    });
    try { this.poser = await make('GPU'); this.delegate = 'GPU'; }
    catch (e) { console.warn('GPU 가속 불가, CPU로 전환', e); this.poser = await make('CPU'); this.delegate = 'CPU'; }
    return { delegate: this.delegate };
  }

  process(src) {
    const t0 = performance.now();
    let ts = t0; if (ts <= this.lastTs) ts = this.lastTs + 1; this.lastTs = ts;
    let mask = null;
    try {
      const res = this.poser.detectForVideo(src, ts); // 콜백으로 받으면 사람 모양이 빈 채로 와서 돌려받는 방식으로 씀
      this.persons = (res.landmarks || []).map((lm) => {
        const a = new Array(99);
        for (let i = 0; i < 33; i++) { a[i * 3] = +lm[i].x.toFixed(4); a[i * 3 + 1] = +lm[i].y.toFixed(4); a[i * 3 + 2] = +(lm[i].visibility ?? 1).toFixed(2); }
        return a;
      });
      mask = mergeMasks(null, res.segmentationMasks, src.width, src.height);
    } catch (e) { console.warn('pose error', e); }
    this.ms = this.ms * 0.85 + (performance.now() - t0) * 0.15;
    return { persons: this.persons, mask, ms: this.ms };
  }
}
