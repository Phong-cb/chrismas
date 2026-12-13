/**
 * =========================================================================
 * HỆ THỐNG ÂM THANH GIÁNG SINH (WEB AUDIO API + NHẠC TÙY CHỈNH)
 * Bao gồm:
 *  - Nhạc nền Giáng sinh nhẹ nhàng (hộp nhạc Web Audio hoặc link/file riêng)
 *  - Bộ hiệu ứng SFX: bay hộp quà (whoosh), bật nắp hộp (popOpen),
 *    mở giấy thư (paperOpen), trả hộp quà (returnChime), lấp lánh (sparkle)
 *  - Điều khiển độc lập Nhạc nền & Hiệu ứng âm thanh, tôn trọng autoplay
 * =========================================================================
 */
(function () {
  "use strict";

  const AudioCtx = window.AudioContext || window.webkitAudioContext;

  const NOTES = {
    G3: 196.00, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00,
    A4: 440.00, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99
  };

  // Giai điệu hộp nhạc Giáng sinh ấm áp ("We Wish You a Merry Christmas" + đoạn dịu)
  const MELODY = [
    ["D4", "G3", 1.0], ["G4", "G3", 1.0], ["G4", null, 0.5], ["A4", null, 0.5], ["G4", null, 0.5], ["F4", null, 0.5],
    ["E4", "C4", 1.0], ["E4", null, 1.0], ["E4", "C4", 1.0],
    ["A4", "D4", 1.0], ["A4", null, 0.5], ["B4", null, 0.5], ["A4", null, 0.5], ["G4", null, 0.5],
    ["F4", "D4", 1.0], ["D4", null, 1.0], ["D4", null, 1.0],

    ["B4", "G3", 1.0], ["B4", null, 0.5], ["C5", null, 0.5], ["B4", null, 0.5], ["A4", null, 0.5],
    ["G4", "E4", 1.0], ["E4", null, 1.0], ["D4", "C4", 0.5], ["D4", null, 0.5],
    ["E4", "C4", 1.0], ["A4", "D4", 1.0], ["F4", null, 1.0],
    ["G4", "G3", 2.5], ["D4", null, 0.5],

    ["G4", "C4", 1.0], ["G4", null, 1.0], ["G4", null, 1.0],
    ["F4", "D4", 2.0], ["F4", null, 1.0],
    ["G4", "E4", 1.0], ["F4", null, 1.0], ["E4", null, 1.0],
    ["D4", "G3", 2.0], ["A4", null, 1.0],
    ["B4", "G3", 1.0], ["A4", null, 0.5], ["A4", null, 0.5], ["G4", "C4", 1.0],
    ["D5", "D4", 1.0], ["D4", null, 1.0], ["D4", null, 0.5], ["D4", null, 0.5],
    ["E4", "C4", 1.0], ["A4", "D4", 1.0], ["F4", null, 1.0],
    ["G4", "G3", 3.0]
  ];

  const BEAT_SEC = 0.4;
  let ctx = null;
  let musicGain = null;
  let sfxGain = null;
  let timerId = null;
  let stepIndex = 0;

  let isMusicPlaying = false;
  let isSfxEnabled = true;
  let customBgSrc = "";
  let customAudioEl = null;

  function ensureContext() {
    if (!AudioCtx) return false;
    if (!ctx) {
      ctx = new AudioCtx();
      musicGain = ctx.createGain();
      musicGain.gain.value = 0.2;
      musicGain.connect(ctx.destination);

      sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.32;
      sfxGain.connect(ctx.destination);
    }
    if (ctx.state === "suspended") {
      ctx.resume();
    }
    return true;
  }

  function playTone(freq, startTime, duration, targetGain, type = "sine", vol = 0.35) {
    if (!ctx || !targetGain) return;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(vol, startTime + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + 0.45);

    osc.connect(env);
    env.connect(targetGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.5);
  }

  function scheduleSynthBeat() {
    if (!isMusicPlaying || customBgSrc || !ctx) return;
    const [lead, bass, beats] = MELODY[stepIndex];
    const dur = beats * BEAT_SEC;
    const now = ctx.currentTime + 0.03;

    if (lead && NOTES[lead]) {
      playTone(NOTES[lead], now, dur, musicGain, "sine", 0.36);
      playTone(NOTES[lead] * 2, now, dur * 0.65, musicGain, "triangle", 0.06);
    }
    if (bass && NOTES[bass]) {
      playTone(NOTES[bass], now, dur * 1.15, musicGain, "triangle", 0.14);
    }

    stepIndex = (stepIndex + 1) % MELODY.length;
    timerId = window.setTimeout(scheduleSynthBeat, dur * 1000);
  }

  function stopCustomAudio() {
    if (customAudioEl) {
      customAudioEl.pause();
      customAudioEl.currentTime = 0;
    }
  }

  function startMusic() {
    if (isMusicPlaying) return true;

    if (customBgSrc) {
      if (!customAudioEl) {
        customAudioEl = new Audio();
        customAudioEl.loop = true;
        customAudioEl.volume = 0.45;
      }
      if (customAudioEl.src !== customBgSrc) {
        customAudioEl.src = customBgSrc;
      }
      isMusicPlaying = true;
      customAudioEl.play().catch(() => {
        // Nếu link nhạc ngoài lỗi thì tự chuyển về nhạc hộp nhạc Web Audio
        customBgSrc = "";
        if (ensureContext()) {
          scheduleSynthBeat();
        }
      });
      return true;
    }

    if (!ensureContext()) return false;
    isMusicPlaying = true;
    scheduleSynthBeat();
    return true;
  }

  function stopMusic() {
    isMusicPlaying = false;
    if (timerId) {
      window.clearTimeout(timerId);
      timerId = null;
    }
    stopCustomAudio();
  }

  function toggleMusic() {
    if (isMusicPlaying) {
      stopMusic();
      return false;
    }
    return startMusic();
  }

  function setCustomBgTrack(src) {
    const clean = (src || "").trim();
    if (clean === customBgSrc) return;
    const wasPlaying = isMusicPlaying;
    stopMusic();
    customBgSrc = clean;
    if (wasPlaying) {
      startMusic();
    }
  }

  function toggleSfx() {
    isSfxEnabled = !isSfxEnabled;
    if (isSfxEnabled) {
      playSparkle();
    }
    return isSfxEnabled;
  }

  // Tiếng gió lướt nhẹ khi hộp quà bay tới giữa màn hình hoặc bay trả về
  function playWhoosh(ascending = true) {
    if (!isSfxEnabled || !ensureContext()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(ascending ? 220 : 520, now);
    osc.frequency.exponentialRampToValueAtTime(ascending ? 560 : 190, now + 0.28);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(900, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.24, now + 0.06);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

    osc.connect(filter);
    filter.connect(env);
    env.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  // Tiếng bật nắp hộp quà + chuông mở quà
  function playPopOpen() {
    if (!isSfxEnabled || !ensureContext()) return;
    const now = ctx.currentTime;
    const popOsc = ctx.createOscillator();
    const popEnv = ctx.createGain();
    popOsc.type = "sine";
    popOsc.frequency.setValueAtTime(180, now);
    popOsc.frequency.exponentialRampToValueAtTime(640, now + 0.11);

    popEnv.gain.setValueAtTime(0.001, now);
    popEnv.gain.linearRampToValueAtTime(0.45, now + 0.02);
    popEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    popOsc.connect(popEnv);
    popEnv.connect(sfxGain);
    popOsc.start(now);
    popOsc.stop(now + 0.18);

    playTone(NOTES.C5, now + 0.08, 0.25, sfxGain, "sine", 0.28);
    playTone(NOTES.E5, now + 0.16, 0.32, sfxGain, "sine", 0.28);
    playTone(NOTES.G5, now + 0.24, 0.55, sfxGain, "sine", 0.3);
  }

  // Tiếng sột soạt nhẹ khi mở lá thư + hợp âm ấm áp
  function playPaperOpen() {
    if (!isSfxEnabled || !ensureContext()) return;
    const now = ctx.currentTime;

    // Tạo tiếng giấy mở từ white noise lọc thông dải (bandpass)
    const bufferSize = Math.floor(ctx.sampleRate * 0.22);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.setValueAtTime(2200, now);
    bandpass.Q.value = 1.4;

    const noiseEnv = ctx.createGain();
    noiseEnv.gain.setValueAtTime(0.001, now);
    noiseEnv.gain.linearRampToValueAtTime(0.28, now + 0.04);
    noiseEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    noise.connect(bandpass);
    bandpass.connect(noiseEnv);
    noiseEnv.connect(sfxGain);
    noise.start(now);

    playTone(NOTES.E5, now + 0.06, 0.35, sfxGain, "sine", 0.2);
    playTone(NOTES.G5, now + 0.14, 0.45, sfxGain, "sine", 0.2);
  }

  function playReturnChime() {
    if (!isSfxEnabled || !ensureContext()) return;
    const now = ctx.currentTime;
    playTone(NOTES.G4, now, 0.18, sfxGain, "sine", 0.25);
    playTone(NOTES.D4, now + 0.1, 0.28, sfxGain, "sine", 0.22);
  }

  function playSparkle() {
    if (!isSfxEnabled || !ensureContext()) return;
    const now = ctx.currentTime;
    playTone(NOTES.C5, now, 0.22, sfxGain, "sine", 0.22);
    playTone(NOTES.G5, now + 0.09, 0.35, sfxGain, "sine", 0.22);
  }

  window.HolidayAudio = {
    toggleMusic,
    stopMusic,
    toggleSfx,
    setCustomBgTrack,
    playWhoosh,
    playPopOpen,
    playPaperOpen,
    playReturnChime,
    playSparkle,
    isMusicPlaying: () => isMusicPlaying,
    isSfxEnabled: () => isSfxEnabled
  };
})();
