(() => {
  const assets = new URL('./vendor/mediapipe/', document.currentScript.src);
  const labels = { open: '张开手掌', fist: '握拳', pinch: '轻捏', point: '指向' };

  async function loadModel() {
    const { FilesetResolver, HandLandmarker } = await import('./vendor/mediapipe/vision_bundle.mjs');
    if (!await FilesetResolver.isSimdSupported()) throw new Error('SIMD');
    const files = await FilesetResolver.forVisionTasks(assets + 'wasm');
    return HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: assets + 'hand_landmarker.task' },
      runningMode: 'VIDEO',
      numHands: 1,
      minHandDetectionConfidence: 0.6,
      minHandPresenceConfidence: 0.55
    });
  }

  function classify(points, aspect, holding) {
    // 用掌宽和掌长归一化，避免手掌方向、远近和横竖屏影响判断。
    const dist = (a, b) => {
      const p = points[a], q = points[b];
      return Math.hypot(p.x - q.x, (p.y - q.y) / aspect, (p.z - q.z) * 0.5);
    };
    const palm = Math.max(dist(0, 9), dist(5, 17));
    let extended = 0, folded = 0;
    for (const i of [8, 12, 16, 20]) {
      const reach = dist(i, 0) / dist(i - 2, 0);
      const length = dist(i, i - 3) / dist(i - 2, i - 3);
      if (reach > 1.12 && length > 1.48) extended++;
      if (reach < 1.04 || length < 1.18) folded++;
    }
    if (folded === 4 && dist(4, 5) < palm * 0.8) return 'fist';
    const gap = dist(4, 8) / palm;
    if (gap < (holding ? 0.48 : 0.29) && dist(8, 0) > palm * 0.85) return 'pinch';
    if (extended === 4 && gap > 0.52) return 'open';
    return 'point';
  }

  function tracker({ status, point, gesture }) {
    let x, y, previous, current, frames = 0, released = 0, pinched = false;
    return (points, aspect) => {
      if (!points) {
        previous = null;
        frames = released = 0;
        if (x != null) {
          x = y = current = null;
          point(null, null);
          status('未检测到手');
        }
        return;
      }
      const action = classify(points, aspect, pinched);
      const u = Math.max(0, Math.min(1, 1 - points[8].x));
      const v = Math.max(0, Math.min(1, points[8].y));
      // 捏合时暂时保持选点，防止食指弯曲时滑出照片。
      if (x == null) {
        status('已检测到手');
        x = u;
        y = v;
      } else if (action !== 'pinch') {
        const gain = Math.min(0.7, 0.28 + Math.hypot(u - x, v - y) * 2);
        x += (u - x) * gain;
        y += (v - y) * gain;
      }
      point(x, y, action);
      frames = action === previous ? frames + 1 : 1;
      previous = action;
      released = action === 'pinch' ? 0 : released + 1;
      if (pinched && released >= 3) {
        pinched = false;
        current = null;
      }
      if (frames < (action === 'pinch' ? 3 : 4) || action === current) return;
      current = action;
      status('已识别 · ' + labels[action]);
      if (action === 'point' || (action === 'pinch' && pinched)) return;
      if (action === 'pinch') pinched = true;
      gesture(action);
    };
  }

  window.createHands = (video, callbacks) => {
    const { status, point, error } = callbacks;
    let session;
    function stop() {
      if (!session) return;
      const { frame, stream, model } = session;
      session = null;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach(track => track.stop());
      video.srcObject = null;
      model?.close();
      point(null, null);
      status('摄像头已关闭');
    }
    async function start() {
      if (session) return;
      if (!window.isSecureContext || location.protocol === 'file:') {
        throw new Error('请通过 localhost 或 HTTPS 开启摄像头');
      }
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('浏览器不支持摄像头');
      const active = session = {};
      const interrupt = message => {
        if (session !== active) return;
        stop();
        if (error) error(message);
        else status(message);
      };
      try {
        status('等待摄像头授权');
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false
        });
        if (session !== active) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        active.stream = stream;
        stream.getVideoTracks()[0].onended = () => interrupt('摄像头已断开');
        video.playsInline = video.muted = true;
        video.srcObject = stream;
        await video.play();
        if (session !== active) return;
        status('正在加载手势识别');
        active.loading = true;
        const model = await loadModel();
        if (session !== active) {
          model.close();
          return;
        }
        active.model = model;
        const track = tracker(callbacks);
        status('未检测到手');
        let lastFrame = -1, lastTime = -1;
        function tick(time) {
          if (session !== active) return;
          active.frame = requestAnimationFrame(tick);
          if (video.readyState < 2 || time - lastFrame < 50 || video.currentTime === lastTime) return;
          lastFrame = time;
          lastTime = video.currentTime;
          try {
            const { landmarks } = model.detectForVideo(video, time);
            track(landmarks[0], video.videoWidth / video.videoHeight);
          } catch {
            interrupt('手势识别中断，请重试');
          }
        }
        active.frame = requestAnimationFrame(tick);
      } catch (cause) {
        if (session !== active) return;
        stop();
        if (active.loading) throw new Error('手势模型加载失败，请重试');
        if (cause.name === 'NotAllowedError') throw new Error('摄像头权限未获允许');
        if (cause.name === 'NotFoundError') throw new Error('未找到摄像头');
        throw new Error('无法开启摄像头，请检查设备');
      }
    }
    window.addEventListener('pagehide', stop);
    return { start, stop };
  };
})();
