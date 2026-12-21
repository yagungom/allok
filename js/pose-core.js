// 자세 인식 핵심 (워커·화면 쪽 같이 씀) — 손 위치만 쓰니 사람 분리(배경 지우기)는 안 함 → 가벼움
//  결과: 사람마다 관절 33개 (x, y, 보이는 정도) 0~1 비율
// 개인정보: 영상 프레임은 이 기기 안에서만 처리되고 저장·전송되지 않습니다.
export class PoseCore {
  constructor(o) { Object.assign(this, o); this.lastTs = -1; this.persons = []; this.ms = 0; }

  async init(progress) {
    progress?.('손 찾는 엔진 불러오는 중… (처음 한 번만 조금 걸려요)');
    const mod = await import(this.bundleUrl);
    const fileset = await mod.FilesetResolver.forVisionTasks(this.wasmBase);
    progress?.('손 찾기 준비 중…');
    const make = (delegate) => mod.PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: this.poseModel, delegate }, runningMode: 'VIDEO',
      numPoses: this.maxPeople, minPoseDetectionConfidence: 0.45, minPosePresenceConfidence: 0.45, minTrackingConfidence: 0.45,
    });
    try { this.poser = await make('GPU'); this.delegate = 'GPU'; }
    catch (e) { console.warn('GPU 가속 불가, CPU로 전환', e); this.poser = await make('CPU'); this.delegate = 'CPU'; }
    return { delegate: this.delegate };
  }

  process(src) {
    const t0 = performance.now();
    let ts = t0; if (ts <= this.lastTs) ts = this.lastTs + 1; this.lastTs = ts;
    try {
      this.poser.detectForVideo(src, ts, (res) => {
        this.persons = (res.landmarks || []).map((lm) => {
          const a = new Array(99);
          for (let i = 0; i < 33; i++) { a[i * 3] = +lm[i].x.toFixed(4); a[i * 3 + 1] = +lm[i].y.toFixed(4); a[i * 3 + 2] = +(lm[i].visibility ?? 1).toFixed(2); }
          return a;
        });
      });
    } catch (e) { console.warn('pose error', e); }
    this.ms = this.ms * 0.85 + (performance.now() - t0) * 0.15;
    return { persons: this.persons, ms: this.ms };
  }
}
