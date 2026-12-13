/**
 * =========================================================================
 * HIỆU ỨNG TUYẾT RƠI CANVAS (TỐI ƯU HIỆU NĂNG CHO DESKTOP & MOBILE)
 * =========================================================================
 */
(function () {
  "use strict";

  const canvas = document.getElementById("snowCanvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let flakes = [];
  let animationId = null;
  let isRunning = !prefersReducedMotion;
  let lastTime = 0;

  // Tính số lượng bông tuyết phù hợp với kích thước màn hình để không gây giật lag trên điện thoại
  function getTargetFlakeCount() {
    const area = window.innerWidth * window.innerHeight;
    return Math.min(85, Math.max(32, Math.floor(area / 18000)));
  }

  function createFlake(startAtTop = false) {
    const depth = Math.random(); // 0 = xa (nhỏ, chậm), 1 = gần (to, nhanh hơn nhẹ)
    return {
      x: Math.random() * width,
      y: startAtTop ? -10 - Math.random() * 40 : Math.random() * height,
      radius: 1.2 + depth * 2.6,
      speedY: 18 + depth * 32,       // pixel/giây (ổn định bất kể tần số quét 60Hz/120Hz)
      driftAmp: 8 + Math.random() * 14,
      driftFreq: 0.5 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
      opacity: 0.28 + depth * 0.55
    };
  }

  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = getTargetFlakeCount();
    if (flakes.length < targetCount) {
      while (flakes.length < targetCount) {
        flakes.push(createFlake(false));
      }
    } else if (flakes.length > targetCount) {
      flakes.length = targetCount;
    }
  }

  function renderFrame(timestamp) {
    if (!isRunning) return;

    if (!lastTime) lastTime = timestamp;
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05); // Giới hạn delta-time khi đổi tab
    lastTime = timestamp;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#FEF3C7";

    const timeSec = timestamp * 0.001;
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.y += f.speedY * dt;
      f.x += Math.sin(timeSec * f.driftFreq + f.phase) * f.driftAmp * dt;

      // Đưa bông tuyết quay lại đỉnh khi rơi hết màn hình
      if (f.y > height + 10) {
        flakes[i] = createFlake(true);
        continue;
      }
      if (f.x > width + 10) f.x = -10;
      if (f.x < -10) f.x = width + 10;

      ctx.globalAlpha = f.opacity;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    animationId = window.requestAnimationFrame(renderFrame);
  }

  function start() {
    if (isRunning && animationId) return;
    isRunning = true;
    lastTime = 0;
    canvas.classList.remove("is-paused");
    animationId = window.requestAnimationFrame(renderFrame);
  }

  function stop() {
    isRunning = false;
    canvas.classList.add("is-paused");
    if (animationId) {
      window.cancelAnimationFrame(animationId);
      animationId = null;
    }
    ctx.clearRect(0, 0, width, height);
  }

  function toggle() {
    if (isRunning) {
      stop();
    } else {
      start();
    }
    return isRunning;
  }

  // Tạm dừng khi người dùng chuyển sang tab khác để tiết kiệm pin
  document.addEventListener("visibilitychange", () => {
    if (!isRunning) return;
    if (document.hidden && animationId) {
      window.cancelAnimationFrame(animationId);
      animationId = null;
    } else if (!document.hidden && !animationId) {
      lastTime = 0;
      animationId = window.requestAnimationFrame(renderFrame);
    }
  });

  window.addEventListener("resize", resizeCanvas, { passive: true });

  resizeCanvas();
  if (isRunning) {
    animationId = window.requestAnimationFrame(renderFrame);
  } else {
    canvas.classList.add("is-paused");
  }

  window.SnowEngine = {
    toggle,
    isActive: () => isRunning
  };
})();
