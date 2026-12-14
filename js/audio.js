/**
 * =========================================================================
 * HỆ THỐNG ÂM THANH GIÁNG SINH (NHẠC MẶC ĐỊNH BẬT + SFX + NHẠC RIÊNG THƯ)
 * =========================================================================
 */
(function () {
  "use strict";

  const AudioCtx = window.AudioContext || window.webkitAudioContext;

  const NOTES = {
    G3: 196.00, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00,
    A4: 440.00, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99
  };

  // Các giai điệu Giáng sinh có sẵn (Web Audio API)
  const PRESET_MELODIES = {
    wish: [
      ["D4", "G3", 1.0], ["G4", "G3", 1.0], ["G4", null, 0.5], ["A4", null, 0.5], ["G4", null, 0.5], ["F4", null, 0.5],
      ["E4", "C4", 1.0], ["E4", null, 1.0], ["E4", "C4", 1.0],
      ["A4", "D4", 1.0], ["A4", null, 0.5], ["B4", null, 0.5], ["A4", null, 0.5], ["G4", null, 0.5],
      ["F4", "D4", 1.0], ["D4", null, 1.0], ["D4", null, 1.0],
      ["B4", "G3", 1.0], ["B4", null, 0.5], ["C5", null, 0.5], ["B4", null, 0.5], ["A4", null, 0.5],
      ["G4", "E4", 1.0], ["E4", null, 1.0], ["D4", "C4", 0.5], ["D4", null, 0.5],
      ["E4", "C4", 1.0], ["A4", "D4", 1.0], ["F4", null, 1.0],
      ["G4", "G3", 3.0]
    ],
    jingle: [
      ["E4", "C4", 0.75], ["E4", null, 0.75], ["E4", null, 1.5],
      ["E4", "C4", 0.75], ["E4", null, 0.75], ["E4", null, 1.5],
      ["E4", "C4", 0.75], ["G4", null, 0.75], ["C4", null, 1.0], ["D4", null, 0.5], ["E4", "C4", 3.0],
      ["F4", "F4", 0.75], ["F4", null, 0.75], ["F4", null, 1.0], ["F4", null, 0.5],
      ["F4", "C4", 0.75], ["E4", null, 0.75], ["E4", null, 0.75], ["E4", null, 0.75],
      ["E4", "G3", 0.75], ["D4", null, 0.75], ["D4", null, 0.75], ["E4", null, 0.75], ["D4", "G3", 1.5], ["G4", null, 1.5]
    ],
    silent: [
      ["G4", "C4", 1.5], ["A4", null, 0.5], ["G4", null, 1.0], ["E4", "C4", 3.0],
      ["G4", "C4", 1.5], ["A4", null, 0.5], ["G4", null, 1.0], ["E4", "C4", 3.0],
      ["D5", "G4", 2.0], ["D5", null, 1.0], ["B4", "G4", 3.0],
      ["C5", "C4", 2.0], ["C5", null, 1.0], ["G4", "E4", 3.0],
      ["A4", "F4", 2.0], ["A4", null, 1.0], ["C5", "F4", 1.5], ["B4", null, 0.5], ["A4", null, 1.0],
      ["G4", "C4", 1.5], ["A4", null, 0.5], ["G4", null, 1.0], ["E4", "C4", 3.0]
    ]
  };

  const BEAT_SEC = 0.4;
  let ctx = null;
  let musicGain = null;
  let sfxGain = null;

  let bgTimerId = null;
  let bgStepIndex = 0;

  let letterTimerId = null;
  let letterStepIndex = 0;
  let activeLetterPreset = "";

  // Mặc định BẬT nhạc nền & hiệu ứng
  let isMusicDesired = true;
  let isMusicActuallyPlaying = false;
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
      ctx.resume().catch(() => {});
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

  function scheduleBgBeat() {
    if (!isMusicDesired || !isMusicActuallyPlaying || customBgSrc || activeLetterPreset || !ctx) return;
    if (ctx.state === "suspended") return;

    const melody = PRESET_MELODIES.wish;
    const [lead, bass, beats] = melody[bgStepIndex];
    const dur = beats * BEAT_SEC;
    const now = ctx.currentTime + 0.03;

    if (lead && NOTES[lead]) {
      playTone(NOTES[lead], now, dur, musicGain, "sine", 0.34);
      playTone(NOTES[lead] * 2, now, dur * 0.65, musicGain, "triangle", 0.06);
    }
    if (bass && NOTES[bass]) {
      playTone(NOTES[bass], now, dur * 1.15, musicGain, "triangle", 0.14);
    }

    bgStepIndex = (bgStepIndex + 1) % melody.length;
    bgTimerId = window.setTimeout(scheduleBgBeat, dur * 1000);
  }

  function stopCustomBgAudio() {
    if (customAudioEl) {
      customAudioEl.pause();
      customAudioEl.currentTime = 0;
    }
  }

  function startMusic() {
    isMusicDesired = true;
    if (activeLetterPreset) return true;

    if (customBgSrc) {
      if (!customAudioEl) {
        customAudioEl = new Audio();
        customAudioEl.loop = true;
        customAudioEl.volume = 0.45;
      }
      if (customAudioEl.src !== customBgSrc) {
        customAudioEl.src = customBgSrc;
      }
      isMusicActuallyPlaying = true;
      customAudioEl.play().catch(() => {
        isMusicActuallyPlaying = false;
      });
      return true;
    }

    if (!ensureContext()) return false;
    if (ctx.state === "running") {
      if (!bgTimerId) {
        isMusicActuallyPlaying = true;
        scheduleBgBeat();
      }
    } else {
      ctx.resume().then(() => {
        if (isMusicDesired && !bgTimerId && !activeLetterPreset) {
          isMusicActuallyPlaying = true;
          scheduleBgBeat();
        }
      }).catch(() => {});
    }
    return true;
  }

  function stopMusic() {
    isMusicDesired = false;
    isMusicActuallyPlaying = false;
    if (bgTimerId) {
      window.clearTimeout(bgTimerId);
      bgTimerId = null;
    }
    stopCustomBgAudio();
  }

  function toggleMusic() {
    if (isMusicDesired) {
      stopMusic();
      return false;
    }
    startMusic();
    return true;
  }

  function setCustomBgTrack(src) {
    const clean = (src || "").trim();
    if (clean === customBgSrc) return;
    const wasDesired = isMusicDesired;
    if (bgTimerId) {
      window.clearTimeout(bgTimerId);
      bgTimerId = null;
    }
    stopCustomBgAudio();
    isMusicActuallyPlaying = false;
    customBgSrc = clean;
    if (wasDesired) {
      startMusic();
    }
  }

  // Nhạc riêng cho từng lá thư (preset Web Audio)
  function scheduleLetterPresetBeat() {
    if (!activeLetterPreset || !ctx) return;
    const key = activeLetterPreset.replace("preset:", "");
    const melody = PRESET_MELODIES[key] || PRESET_MELODIES.silent;
    const [lead, bass, beats] = melody[letterStepIndex];
    const dur = beats * 0.42;
    const now = ctx.currentTime + 0.03;

    if (lead && NOTES[lead]) {
      playTone(NOTES[lead], now, dur, musicGain, "sine", 0.38);
    }
    if (bass && NOTES[bass]) {
      playTone(NOTES[bass], now, dur * 1.15, musicGain, "triangle", 0.15);
    }

    letterStepIndex = (letterStepIndex + 1) % melody.length;
    letterTimerId = window.setTimeout(scheduleLetterPresetBeat, dur * 1000);
  }

  function startLetterPreset(presetValue) {
    stopLetterPreset();
    if (!presetValue || !presetValue.startsWith("preset:")) return false;
    if (!ensureContext()) return false;

    // Tạm ngưng nhạc nền chung để nhường giai điệu riêng cho lá thư
    if (bgTimerId) {
      window.clearTimeout(bgTimerId);
      bgTimerId = null;
    }
    if (customAudioEl) customAudioEl.pause();
    isMusicActuallyPlaying = false;

    activeLetterPreset = presetValue;
    letterStepIndex = 0;
    scheduleLetterPresetBeat();
    return true;
  }

  function stopLetterPreset() {
    const hadPreset = Boolean(activeLetterPreset);
    activeLetterPreset = "";
    if (letterTimerId) {
      window.clearTimeout(letterTimerId);
      letterTimerId = null;
    }
    if (hadPreset && isMusicDesired) {
      startMusic();
    }
  }

  function toggleSfx() {
    isSfxEnabled = !isSfxEnabled;
    if (isSfxEnabled) playSparkle();
    return isSfxEnabled;
  }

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

  function playPaperOpen() {
    if (!isSfxEnabled || !ensureContext()) return;
    const now = ctx.currentTime;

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

  // Tự mở khóa âm thanh ngay khi người dùng chạm/nhấn phím đầu tiên (nếu trình duyệt chặn autoplay lúc tải trang)
  function setupDefaultMusicAutoUnlock() {
    startMusic();
    const unlockOnce = () => {
      if (isMusicDesired && !isMusicActuallyPlaying && !activeLetterPreset) {
        startMusic();
      }
      window.removeEventListener("pointerdown", unlockOnce);
      window.removeEventListener("keydown", unlockOnce);
    };
    window.addEventListener("pointerdown", unlockOnce, { passive: true });
    window.addEventListener("keydown", unlockOnce, { passive: true });
  }

  window.HolidayAudio = {
    setupDefaultMusicAutoUnlock,
    toggleMusic,
    startMusic,
    stopMusic,
    toggleSfx,
    setCustomBgTrack,
    startLetterPreset,
    stopLetterPreset,
    isLetterPresetPlaying: () => Boolean(activeLetterPreset),
    playWhoosh,
    playPopOpen,
    playPaperOpen,
    playReturnChime,
    playSparkle,
    isMusicDesired: () => isMusicDesired,
    isSfxEnabled: () => isSfxEnabled
  };
})();
