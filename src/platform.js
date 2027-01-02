/**
 * Platform Adapter for TikTok Mini Games (TTMinis.game / tt) + Local Browser Preview.
 * Provides unified Canvas 2D, Image, Touch/Mouse, Storage, Audio (BGM+SFX),
 * Lifecycle (onShow/onHide), Login, HTTP Request, and WebSocket bridges.
 */

function getTikTokAPI() {
  if (typeof globalThis !== 'undefined') {
    if (globalThis.TTMinis && globalThis.TTMinis.game) return globalThis.TTMinis.game;
    if (globalThis.tt && typeof globalThis.tt.createCanvas === 'function') return globalThis.tt;
  }
  return null;
}

function getQueryParam(key) {
  if (typeof globalThis === 'undefined' || !globalThis.location || !globalThis.location.search) return null;
  try {
    return new URLSearchParams(globalThis.location.search).get(key);
  } catch {
    return null;
  }
}

class RetroSfx {
  constructor(isTikTok) {
    this.isTikTok = isTikTok;
    this.ctx = null;
    this.muted = false;
  }

  _ensureCtx() {
    if (this.muted || this.isTikTok) return null;
    if (!this.ctx && typeof globalThis !== 'undefined') {
      const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch {
          return null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration = 0.08, type = 'square', volume = 0.08, slideTo = null) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playCast() {
    this.playTone(520, 0.12, 'triangle', 0.09, 210);
    setTimeout(() => this.playTone(180, 0.1, 'sine', 0.08, 90), 110);
  }

  playBite() {
    this.playTone(760, 0.07, 'square', 0.09);
    setTimeout(() => this.playTone(980, 0.1, 'square', 0.09), 80);
  }

  playCatch(isRare = false) {
    const notes = isRare ? [523, 659, 784, 1046, 1318] : [523, 659, 784];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.12, 'square', 0.08), i * 75);
    });
  }

  playFail() {
    this.playTone(300, 0.12, 'sawtooth', 0.07, 170);
    setTimeout(() => this.playTone(190, 0.18, 'sawtooth', 0.07, 110), 120);
  }

  playCoin() {
    this.playTone(988, 0.06, 'square', 0.07);
    setTimeout(() => this.playTone(1319, 0.13, 'square', 0.07), 60);
  }

  playClick() {
    this.playTone(620, 0.04, 'square', 0.05);
  }

  playNoiseBurst(duration = 0.25, { filterType = 'lowpass', freqStart = 600, freqEnd = 120, volume = 0.14, q = 1.0, delay = 0 } = {}) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    try {
      const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.value = q;
      const t0 = ctx.currentTime + delay;
      filter.frequency.setValueAtTime(Math.max(30, freqStart), t0);
      filter.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + duration);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t0);
      src.stop(t0 + duration + 0.02);
    } catch {}
  }

  playRodSplashFX(type) {
    if (type === 'lightning') {
      // Sharp thunderbolt crack + crackling mid-sparks + deep rolling rumble!
      this.playNoiseBurst(0.14, { filterType: 'bandpass', freqStart: 2400, freqEnd: 520, volume: 0.20, q: 1.4 });
      this.playNoiseBurst(0.55, { filterType: 'lowpass', freqStart: 420, freqEnd: 65, volume: 0.18, delay: 0.05 });
      this.playTone(135, 0.45, 'sawtooth', 0.10, 42);
      setTimeout(() => this.playTone(880, 0.07, 'square', 0.06, 320), 40);
      setTimeout(() => this.playTone(1240, 0.06, 'triangle', 0.05, 480), 95);
    } else if (type === 'magic') {
      // Mystical Sakura rune chime arpeggio + airy bell shimmer!
      this.playNoiseBurst(0.32, { filterType: 'bandpass', freqStart: 1800, freqEnd: 3400, volume: 0.06, q: 2.2 });
      const notes = [523, 659, 784, 988, 1318, 1568];
      notes.forEach((n, i) => {
        setTimeout(() => {
          this.playTone(n, 0.26, 'sine', 0.085);
          this.playTone(n * 2, 0.18, 'triangle', 0.035);
        }, i * 52);
      });
    } else if (type === 'beam') {
      // Radiant celestial laser swell + crystalline harmonic chord!
      this.playTone(260, 0.42, 'triangle', 0.11, 1046);
      this.playTone(390, 0.46, 'sine', 0.09, 1568);
      this.playNoiseBurst(0.38, { filterType: 'bandpass', freqStart: 900, freqEnd: 3600, volume: 0.09, q: 1.6 });
      setTimeout(() => {
        this.playTone(1046, 0.42, 'sine', 0.08);
        this.playTone(1318, 0.42, 'sine', 0.065);
        this.playTone(1568, 0.48, 'triangle', 0.06);
      }, 150);
    } else if (type === 'dragon') {
      // Epic Golden Dragon fiery boom + deep sub-rumble + blazing flame crackle + golden fifth!
      this.playNoiseBurst(0.68, { filterType: 'lowpass', freqStart: 780, freqEnd: 70, volume: 0.24 });
      this.playNoiseBurst(0.45, { filterType: 'bandpass', freqStart: 1600, freqEnd: 420, volume: 0.12, delay: 0.08 });
      this.playTone(115, 0.62, 'sawtooth', 0.13, 36);
      this.playTone(172, 0.50, 'triangle', 0.10, 54);
      setTimeout(() => {
        this.playTone(587, 0.32, 'triangle', 0.08, 880);
        this.playTone(880, 0.38, 'sine', 0.075);
      }, 120);
    } else if (type === 'cosmic_crystal') {
      // Tier-6 Cosmic Crystal: twin diagonal rune-beam convergence + spherical cosmic blast + crystal stardust chimes!
      this.playTone(440, 0.26, 'sine', 0.09, 1320);
      this.playTone(660, 0.26, 'triangle', 0.07, 1760);
      this.playNoiseBurst(0.22, { filterType: 'bandpass', freqStart: 1200, freqEnd: 3800, volume: 0.08, q: 2.0 });
      setTimeout(() => {
        // Spherical cosmic energy detonation!
        this.playNoiseBurst(0.62, { filterType: 'lowpass', freqStart: 880, freqEnd: 62, volume: 0.23 });
        this.playTone(124, 0.54, 'sawtooth', 0.12, 42);
        this.playTone(248, 0.42, 'triangle', 0.09, 76);
      }, 115);
      [880, 1175, 1397, 1760, 2093].forEach((n, i) => {
        setTimeout(() => {
          this.playTone(n, 0.24, 'sine', 0.065);
          this.playTone(n * 1.5, 0.16, 'triangle', 0.03);
        }, 145 + i * 58);
      });
    } else if (type === 'lava_magma') {
      // Tier-7 Joran Magma Purba: volcanic meteor whoosh + massive caldera eruption boom + crackling embers!
      this.playNoiseBurst(0.24, { filterType: 'bandpass', freqStart: 1600, freqEnd: 380, volume: 0.16, q: 1.4 });
      this.playTone(340, 0.22, 'sawtooth', 0.10, 88);
      setTimeout(() => {
        this.playNoiseBurst(0.85, { filterType: 'lowpass', freqStart: 920, freqEnd: 52, volume: 0.26 });
        this.playNoiseBurst(0.55, { filterType: 'bandpass', freqStart: 2100, freqEnd: 460, volume: 0.13, delay: 0.06 });
        this.playTone(96, 0.70, 'sawtooth', 0.14, 34);
        this.playTone(144, 0.54, 'triangle', 0.11, 48);
      }, 130);
      [523, 659, 784, 1046].forEach((n, i) => {
        setTimeout(() => {
          this.playTone(n, 0.22, 'triangle', 0.075);
        }, 200 + i * 65);
      });
    }
  }

  playLineSnap() {
    // Sharp taut line TWANG + SNAP crack + low drop!
    this.playNoiseBurst(0.12, { filterType: 'bandpass', freqStart: 3200, freqEnd: 780, volume: 0.24, q: 1.8 });
    this.playTone(980, 0.10, 'sawtooth', 0.13, 180);
    setTimeout(() => {
      this.playTone(210, 0.28, 'sawtooth', 0.11, 72);
      this.playNoiseBurst(0.22, { filterType: 'lowpass', freqStart: 360, freqEnd: 70, volume: 0.16 });
    }, 65);
  }

  playCrystalZap() {
    // Diagonal Crystal Bobber Lightning Strike + electric stun chime!
    this.playNoiseBurst(0.11, { filterType: 'bandpass', freqStart: 2900, freqEnd: 760, volume: 0.18, q: 1.7 });
    this.playTone(1380, 0.08, 'square', 0.075, 420);
    setTimeout(() => {
      this.playTone(880, 0.12, 'triangle', 0.08, 1760);
      this.playTone(1760, 0.15, 'sine', 0.06);
    }, 35);
  }

  playAltarCraft() {
    // Majestic Ancient Rune Altar crafting crescendo + cosmic burst + royal chord!
    [330, 440, 554, 659, 880, 1109, 1318, 1760].forEach((n, i) => {
      setTimeout(() => {
        this.playTone(n, 0.26, 'triangle', 0.085);
        this.playTone(n * 1.5, 0.20, 'sine', 0.045);
      }, i * 65);
    });
    setTimeout(() => {
      this.playNoiseBurst(0.70, { filterType: 'lowpass', freqStart: 980, freqEnd: 70, volume: 0.22 });
      this.playTone(130, 0.55, 'sawtooth', 0.10, 48);
    }, 340);
  }

  playBossHook(isSecret = false) {
    // Deep dramatic boss-fish water rumble + anomaly alert!
    this.playNoiseBurst(0.55, { filterType: 'lowpass', freqStart: 540, freqEnd: 65, volume: 0.22 });
    this.playTone(isSecret ? 92 : 108, 0.52, 'sawtooth', 0.12, 38);
    if (isSecret) {
      setTimeout(() => this.playTone(920, 0.16, 'square', 0.08, 240), 40);
      setTimeout(() => this.playTone(340, 0.22, 'triangle', 0.09, 1480), 140);
      this.playNoiseBurst(0.18, { filterType: 'bandpass', freqStart: 2600, freqEnd: 620, volume: 0.16, delay: 0.06 });
    } else {
      setTimeout(() => this.playTone(220, 0.28, 'sawtooth', 0.08, 165), 60);
      setTimeout(() => this.playTone(330, 0.32, 'triangle', 0.08, 440), 120);
    }
  }

  playBossPulse(isSecret = false) {
    // Rhythmic rumble & crackle during Mythic / Secret reeling struggle!
    this.playNoiseBurst(0.28, { filterType: 'lowpass', freqStart: 420, freqEnd: 75, volume: 0.15 });
    this.playTone(isSecret ? 84 : 96, 0.26, 'sawtooth', 0.09, 44);
    if (isSecret) {
      this.playNoiseBurst(0.11, { filterType: 'bandpass', freqStart: 2400, freqEnd: 720, volume: 0.12 });
      setTimeout(() => this.playTone(1180, 0.09, 'triangle', 0.06, 560), 30);
    } else {
      setTimeout(() => this.playTone(392, 0.14, 'triangle', 0.065, 294), 30);
    }
  }

  playBossFinisher(isSecret = false) {
    // Grand triumph explosion + heroic fanfare!
    this.playNoiseBurst(0.65, { filterType: 'lowpass', freqStart: 920, freqEnd: 85, volume: 0.22 });
    this.playTone(120, 0.55, 'sawtooth', 0.11, 44);
    const notes = isSecret
      ? [523, 659, 784, 1046, 1318, 1568, 2093]
      : [523, 659, 784, 1046, 1318, 1568];
    notes.forEach((n, i) => {
      setTimeout(() => {
        this.playTone(n, 0.24, 'triangle', 0.095);
        this.playTone(n * 1.5, 0.18, 'sine', 0.045);
      }, 60 + i * 70);
    });
  }
}

export function createPlatform() {
  const tt = getTikTokAPI();
  const isTikTok = Boolean(tt);
  const sfx = new RetroSfx(isTikTok);

  // Looping Background Music Controller (TTMinis.game.createInnerAudioContext on TikTok, Audio in browser)
  const bgm = (() => {
    let muted = false;
    let started = false;
    let pausedByLifecycle = false;
    let audio = null;

    function loadMutedPref() {
      try {
        const raw = isTikTok && tt.getStorageSync
          ? tt.getStorageSync('chibi_bgm_muted')
          : globalThis.localStorage?.getItem('chibi_bgm_muted');
        muted = raw === '1' || raw === true;
      } catch {}
    }

    function saveMutedPref() {
      try {
        if (isTikTok && tt.setStorageSync) tt.setStorageSync('chibi_bgm_muted', muted ? '1' : '0');
        else globalThis.localStorage?.setItem('chibi_bgm_muted', muted ? '1' : '0');
      } catch {}
    }

    function ensureAudio() {
      if (audio) return audio;
      if (isTikTok && typeof tt.createInnerAudioContext === 'function') {
        audio = tt.createInnerAudioContext();
        audio.src = './assets/bgm_island.wav?v=16';
        audio.loop = true;
        audio.volume = 0.42;
      } else if (typeof Audio !== 'undefined') {
        audio = new Audio('./assets/bgm_island.wav?v=16');
        audio.loop = true;
        audio.volume = 0.42;
      }
      return audio;
    }

    function startIfAllowed() {
      if (muted || started) return;
      const a = ensureAudio();
      if (!a) return;
      try {
        const res = a.play();
        if (res && typeof res.then === 'function') {
          res.then(() => { started = true; }).catch(() => { started = false; });
        } else {
          started = true;
        }
      } catch {
        started = false;
      }
    }

    function pauseForHide() {
      if (audio && started && !muted) {
        pausedByLifecycle = true;
        try { audio.pause(); } catch {}
        started = false;
      }
    }

    function resumeForShow() {
      if (pausedByLifecycle && !muted) {
        pausedByLifecycle = false;
        startIfAllowed();
      }
    }

    function toggle() {
      muted = !muted;
      saveMutedPref();
      const a = ensureAudio();
      if (!a) return muted;
      if (muted) {
        pausedByLifecycle = false;
        try { a.pause(); } catch {}
        started = false;
      } else {
        started = false;
        startIfAllowed();
      }
      return muted;
    }

    loadMutedPref();
    return {
      get muted() { return muted; },
      startIfAllowed,
      pauseForHide,
      resumeForShow,
      toggle,
    };
  })();

  // Register TikTok / Browser lifecycle hooks (auto-pause/resume BGM on background/foreground)
  const lifecycleHandlers = { show: [], hide: [] };
  if (isTikTok) {
    if (typeof tt.onHide === 'function') {
      tt.onHide(() => {
        bgm.pauseForHide();
        lifecycleHandlers.hide.forEach((fn) => fn());
      });
    }
    if (typeof tt.onShow === 'function') {
      tt.onShow((opts) => {
        bgm.resumeForShow();
        lifecycleHandlers.show.forEach((fn) => fn(opts));
      });
    }
  } else if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        bgm.pauseForHide();
        lifecycleHandlers.hide.forEach((fn) => fn());
      } else {
        bgm.resumeForShow();
        lifecycleHandlers.show.forEach((fn) => fn());
      }
    });
  }

  let mainCanvas;
  let screenWidth = 390;
  let screenHeight = 844;
  let pixelRatio = 2;
  let deferredInstallPrompt = null;
  let appInstalled = false;

  if (!isTikTok && typeof window !== 'undefined') {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
    });
    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      appInstalled = true;
    });
  }

  function isStandaloneMode() {
    if (isTikTok || typeof window === 'undefined') return false;
    if (appInstalled) return true;
    try {
      return (
        window.matchMedia('(display-mode: fullscreen)').matches ||
        window.matchMedia('(display-mode: standalone)').matches ||
        window.navigator.standalone === true
      );
    } catch {
      return false;
    }
  }

  function isFullscreen() {
    if (isTikTok || typeof document === 'undefined') return false;
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }

  async function toggleFullscreen() {
    if (isTikTok || typeof document === 'undefined') return false;
    try {
      if (isFullscreen()) {
        const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
        if (exitFn) await exitFn.call(document);
        return false;
      }
      const root = document.documentElement;
      const reqFn = root.requestFullscreen || root.webkitRequestFullscreen;
      if (reqFn) {
        await reqFn.call(root, { navigationUI: 'hide' });
        return true;
      }
    } catch {
      try {
        const root = document.documentElement;
        const reqFn = root.requestFullscreen || root.webkitRequestFullscreen;
        if (reqFn) {
          await reqFn.call(root);
          return true;
        }
      } catch {}
    }
    return isFullscreen();
  }

  function canInstallApp() {
    return !isTikTok && !isStandaloneMode() && Boolean(deferredInstallPrompt);
  }

  async function promptInstallApp() {
    if (isTikTok) return 'unsupported';
    if (isStandaloneMode()) return 'installed';
    if (deferredInstallPrompt) {
      try {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          deferredInstallPrompt = null;
          appInstalled = true;
          return 'accepted';
        }
        return 'dismissed';
      } catch {
        return 'manual_hint';
      }
    }
    const ua = typeof navigator !== 'undefined' ? (navigator.userAgent || '') : '';
    const isIOS = /iPad|iPhone|iPod/.test(ua);
    return isIOS ? 'ios_hint' : 'manual_hint';
  }

  if (isTikTok) {
    const sys = tt.getSystemInfoSync ? tt.getSystemInfoSync() : { windowWidth: 390, windowHeight: 844, pixelRatio: 2 };
    screenWidth = sys.windowWidth || 390;
    screenHeight = sys.windowHeight || 844;
    pixelRatio = Math.min(sys.pixelRatio || 2, 3);
    mainCanvas = tt.createCanvas();
    mainCanvas.width = Math.round(screenWidth * pixelRatio);
    mainCanvas.height = Math.round(screenHeight * pixelRatio);
  } else {
    const frame = document.getElementById('phone-frame') || document.body;
    mainCanvas = document.createElement('canvas');
    frame.appendChild(mainCanvas);
    const updateSize = () => {
      const rect = frame.getBoundingClientRect();
      screenWidth = Math.max(320, Math.round(rect.width || 390));
      screenHeight = Math.max(540, Math.round(rect.height || 700));
      pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.round(screenWidth * pixelRatio);
      const nextH = Math.round(screenHeight * pixelRatio);
      if (mainCanvas.width !== nextW) mainCanvas.width = nextW;
      if (mainCanvas.height !== nextH) mainCanvas.height = nextH;
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    document.addEventListener('fullscreenchange', () => setTimeout(updateSize, 80));
    document.addEventListener('webkitfullscreenchange', () => setTimeout(updateSize, 80));
    mainCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
    mainCanvas.addEventListener('selectstart', (e) => e.preventDefault());
  }

  function createOffscreenCanvas(w, h) {
    const c = isTikTok ? tt.createCanvas() : document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function createImage() {
    if (isTikTok && typeof tt.createImage === 'function') {
      return tt.createImage();
    }
    return new Image();
  }

  const pointerHandlers = { down: [], move: [], up: [], wheel: [] };
  const keysDown = new Set();

  if (!isTikTok && typeof window !== 'undefined') {
    window.addEventListener('keydown', (e) => {
      bgm.startIfAllowed();
      keysDown.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      keysDown.delete(e.code);
    });
    window.addEventListener('blur', () => {
      keysDown.clear();
    });
  }

  function emit(type, x, y) {
    if (type === 'down') bgm.startIfAllowed();
    for (const fn of pointerHandlers[type]) {
      fn(x, y);
    }
  }

  if (isTikTok) {
    if (tt.onTouchStart) {
      tt.onTouchStart((e) => {
        const t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
        if (t) emit('down', t.clientX, t.clientY);
      });
    }
    if (tt.onTouchMove) {
      tt.onTouchMove((e) => {
        const t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
        if (t) emit('move', t.clientX, t.clientY);
      });
    }
    if (tt.onTouchEnd) {
      tt.onTouchEnd((e) => {
        const t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
        if (t) emit('up', t.clientX, t.clientY);
      });
    }
    if (tt.onTouchCancel) {
      tt.onTouchCancel(() => emit('up', -1, -1));
    }
  } else {
    let isPointerDown = false;
    const toLocal = (clientX, clientY) => {
      const rect = mainCanvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * screenWidth,
        y: ((clientY - rect.top) / rect.height) * screenHeight,
      };
    };

    mainCanvas.addEventListener('pointerdown', (e) => {
      isPointerDown = true;
      mainCanvas.setPointerCapture?.(e.pointerId);
      const p = toLocal(e.clientX, e.clientY);
      emit('down', p.x, p.y);
    });
    mainCanvas.addEventListener('pointermove', (e) => {
      if (!isPointerDown) return;
      const p = toLocal(e.clientX, e.clientY);
      emit('move', p.x, p.y);
    });
    const finish = (e) => {
      if (!isPointerDown) return;
      isPointerDown = false;
      const p = toLocal(e.clientX, e.clientY);
      emit('up', p.x, p.y);
    };
    mainCanvas.addEventListener('pointerup', finish);
    mainCanvas.addEventListener('pointercancel', finish);
    mainCanvas.addEventListener('wheel', (e) => {
      for (const fn of pointerHandlers.wheel) fn(e.deltaY);
    }, { passive: true });
  }

  // Unified Login (TTMinis.game.login on TikTok; guest session / ?name= param in browser)
  function login() {
    if (isTikTok && typeof tt.login === 'function') {
      return new Promise((resolve) => {
        tt.login({
          success(res) {
            resolve({ isTikTok: true, code: res.code || null, guestId: null, name: null });
          },
          fail() {
            resolve({ isTikTok: true, code: null, guestId: null, name: null });
          },
        });
      });
    }

    // In browser, support ?name=Bimo&room=dermaga-1 for 2-tab testing, or persistent localStorage guest ID!
    const customName = getQueryParam('name');
    const idKey = customName ? `chibi_guest_id_${customName}` : 'chibi_guest_id_v1';
    let guestId = null;
    let savedName = null;
    try {
      const storeObj = customName ? globalThis.sessionStorage : globalThis.localStorage;
      guestId = storeObj?.getItem(idKey);
      if (!guestId) {
        guestId = 'p_' + Math.random().toString(36).slice(2, 8);
        storeObj?.setItem(idKey, guestId);
      }
      if (!customName) {
        savedName = globalThis.localStorage?.getItem('chibi_player_name_v1');
      }
    } catch {
      guestId = 'p_' + Math.random().toString(36).slice(2, 8);
    }

    return Promise.resolve({
      isTikTok: false,
      code: null,
      guestId,
      name: customName || savedName || `Pemancing_${guestId.slice(-4).toUpperCase()}`,
    });
  }

  function promptNickname(currentName) {
    if (isTikTok || typeof globalThis.prompt !== 'function') return null;
    const raw = globalThis.prompt('Masukkan nama pemancing (maks 16 huruf):', currentName || '');
    if (raw === null) return null;
    const clean = raw.trim().replace(/\s+/g, ' ').slice(0, 16);
    if (!clean) return null;
    try {
      globalThis.localStorage?.setItem('chibi_player_name_v1', clean);
    } catch {}
    return clean;
  }

  function promptChat() {
    if (isTikTok || typeof globalThis.prompt !== 'function') return null;
    const raw = globalThis.prompt('Tulis pesan ke Room Chat (maks 60 huruf):', '');
    if (raw === null) return null;
    const clean = raw.trim().replace(/\s+/g, ' ').slice(0, 60);
    return clean || null;
  }

  // Unified HTTP JSON Request (TTMinis.game.request on TikTok; fetch in browser)
  function httpRequest({ url, method = 'GET', data = null, timeout = 8000 }) {
    if (isTikTok && typeof tt.request === 'function') {
      return new Promise((resolve, reject) => {
        tt.request({
          url,
          method,
          data: data || undefined,
          header: { 'content-type': 'application/json' },
          timeout,
          success(res) {
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve(res.data);
            } else {
              reject(new Error(`HTTP ${res.statusCode}`));
            }
          },
          fail(err) {
            reject(err);
          },
        });
      });
    }

    const opts = {
      method,
      headers: { 'Content-Type': 'application/json' },
    };
    if (data && method !== 'GET') {
      opts.body = JSON.stringify(data);
    }
    return fetch(url, opts).then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    });
  }

  // Unified WebSocket Bridge (TTMinis.game.connectSocket on TikTok; WebSocket in browser)
  function connectSocket(url) {
    if (isTikTok && typeof tt.connectSocket === 'function') {
      const task = tt.connectSocket({ url });
      return {
        onOpen(cb) { task.onOpen(cb); },
        onMessage(cb) { task.onMessage((ev) => cb(ev.data)); },
        onClose(cb) { task.onClose(cb); },
        onError(cb) { task.onError(cb); },
        send(str) {
          try { task.send({ data: str }); } catch {}
        },
        close() {
          try { task.close(); } catch {}
        },
      };
    }

    if (typeof WebSocket === 'undefined') return null;
    const ws = new WebSocket(url);
    return {
      onOpen(cb) { ws.addEventListener('open', cb); },
      onMessage(cb) { ws.addEventListener('message', (ev) => cb(ev.data)); },
      onClose(cb) { ws.addEventListener('close', cb); },
      onError(cb) { ws.addEventListener('error', cb); },
      send(str) {
        if (ws.readyState === WebSocket.OPEN) {
          try { ws.send(str); } catch {}
        }
      },
      close() {
        try { ws.close(); } catch {}
      },
    };
  }

  return {
    isTikTok,
    canvas: mainCanvas,
    sfx,
    bgm,
    getQueryParam,
    getSize() {
      return { width: screenWidth, height: screenHeight, pixelRatio };
    },
    createOffscreenCanvas,
    createImage,
    onPointerDown(fn) { pointerHandlers.down.push(fn); },
    onPointerMove(fn) { pointerHandlers.move.push(fn); },
    onPointerUp(fn) { pointerHandlers.up.push(fn); },
    onWheel(fn) { pointerHandlers.wheel.push(fn); },
    onShow(fn) { lifecycleHandlers.show.push(fn); },
    onHide(fn) { lifecycleHandlers.hide.push(fn); },
    isKeyDown(code) { return keysDown.has(code); },
    login,
    promptNickname,
    promptChat,
    isStandaloneMode,
    isFullscreen,
    toggleFullscreen,
    canInstallApp,
    promptInstallApp,
    httpRequest,
    connectSocket,
    requestFrame(cb) {
      if (typeof requestAnimationFrame === 'function') return requestAnimationFrame(cb);
      return setTimeout(() => cb(Date.now()), 16);
    },
    vibrate(type = 'light') {
      if (isTikTok && tt.vibrateShort) {
        try { tt.vibrateShort({ type }); } catch {}
      } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate(type === 'heavy' ? 40 : 18); } catch {}
      }
    },
    loadJSON(key, fallback) {
      try {
        const raw = isTikTok && tt.getStorageSync
          ? tt.getStorageSync(key)
          : globalThis.localStorage?.getItem(key);
        if (!raw) return fallback;
        return typeof raw === 'string' ? JSON.parse(raw) : raw;
      } catch {
        return fallback;
      }
    },
    saveJSON(key, value) {
      try {
        const raw = JSON.stringify(value);
        if (isTikTok && tt.setStorageSync) {
          tt.setStorageSync(key, raw);
        } else {
          globalThis.localStorage?.setItem(key, raw);
        }
      } catch {
        // Ignore storage quota errors
      }
    },
  };
}
