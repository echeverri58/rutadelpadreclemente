(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // ../tmp/pf-build-phaser-shim-cRd4jP/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-cRd4jP/phaser-global-shim.cjs"(exports, module) {
      module.exports = globalThis.Phaser;
    }
  });

  // src/main.ts
  var import_phaser7 = __toESM(require_phaser_global_shim());

  // src/scenes/BootScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());

  // ../opt/pillowfort/web-kit/platform.ts
  var HOST_STORAGE_TIMEOUT_MS = 2e3;
  var timedOutStorages = /* @__PURE__ */ new WeakSet();
  function getPillowfort() {
    return globalThis.pillowfort;
  }
  function callHostStorage(storage, fn) {
    if (timedOutStorages.has(storage)) {
      return Promise.reject(new Error("Host storage timed out"));
    }
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        timedOutStorages.add(storage);
        console.warn(
          "[web-kit] host storage timed out; falling back to localStorage for this session."
        );
        reject(new Error("Host storage timed out"));
      }, HOST_STORAGE_TIMEOUT_MS);
      Promise.resolve().then(fn).then(
        (value) => {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            resolve(value);
          }
        },
        (err) => {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            reject(err);
          }
        }
      );
    });
  }
  function readLocalStorage(key, defaultValue) {
    try {
      const raw = globalThis.localStorage?.getItem(key);
      if (raw === null || raw === void 0) return defaultValue;
      return JSON.parse(raw);
    } catch {
      return defaultValue;
    }
  }
  function writeLocalStorage(key, value) {
    try {
      if (value === void 0) {
        globalThis.localStorage?.removeItem(key);
        return;
      }
      const serialized = JSON.stringify(value);
      if (serialized !== void 0) {
        globalThis.localStorage?.setItem(key, serialized);
      }
    } catch {
    }
  }
  async function loadState(key, defaultValue) {
    const storage = getPillowfort()?.storage;
    if (storage?.get) {
      try {
        const value = await callHostStorage(
          storage,
          () => storage.get(key, defaultValue)
        );
        return value === null || value === void 0 ? defaultValue : value;
      } catch {
      }
    }
    return readLocalStorage(key, defaultValue);
  }
  async function saveState(key, value) {
    const storage = getPillowfort()?.storage;
    if (storage?.set) {
      try {
        return await callHostStorage(storage, () => storage.set(key, value));
      } catch {
      }
    }
    writeLocalStorage(key, value);
    return value;
  }

  // ../opt/pillowfort/web-kit/audio.ts
  function clamp01(v) {
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
  }
  async function readSavedMute(key) {
    const val = await loadState(key, null);
    return typeof val === "boolean" ? val : null;
  }
  function writeSavedMute(key, muted) {
    void saveState(key, muted);
  }
  function createAudio(options = {}) {
    let bgmVolume = clamp01(options.bgmVolume ?? 0.5);
    let sfxVolume = clamp01(options.sfxVolume ?? 0.8);
    let muted = Boolean(options.muted ?? false);
    const muteStorageKey = options.muteStorageKey;
    const defaultSfxMinGapMs = Math.max(0, options.defaultSfxMinGapMs ?? 40);
    const now = options.now ?? (() => performance.now());
    let ctx = null;
    let masterGain = null;
    let bgmGain = null;
    let sfxGain = null;
    let disposed = false;
    let muteExplicitlySet = false;
    const rawBytes = /* @__PURE__ */ new Map();
    const decoded = /* @__PURE__ */ new Map();
    const pendingLoads = /* @__PURE__ */ new Map();
    const registeredKeys = /* @__PURE__ */ new Set();
    const pendingDecodes = /* @__PURE__ */ new Map();
    const lastSfxAt = /* @__PURE__ */ new Map();
    let currentBgm = null;
    let pendingBgm = null;
    let loadingBgmKey = null;
    let bgmGeneration = 0;
    if (muteStorageKey) {
      void readSavedMute(muteStorageKey).then((saved) => {
        if (!disposed && !muteExplicitlySet && saved !== null) {
          muted = saved;
          syncGains();
        }
      });
    }
    function syncGains() {
      if (masterGain) masterGain.gain.value = muted ? 0 : 1;
      if (bgmGain) bgmGain.gain.value = bgmVolume;
      if (sfxGain) sfxGain.gain.value = sfxVolume;
    }
    function ensureContext() {
      if (disposed) return null;
      if (ctx) return ctx;
      const ctor = options.createContext ?? (() => {
        const AudioCtx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!AudioCtx) throw new Error("AudioContext unavailable");
        return new AudioCtx();
      });
      try {
        ctx = ctor();
        masterGain = ctx.createGain();
        bgmGain = ctx.createGain();
        sfxGain = ctx.createGain();
        bgmGain.connect(masterGain);
        sfxGain.connect(masterGain);
        masterGain.connect(ctx.destination);
        syncGains();
        return ctx;
      } catch {
        ctx = null;
        return null;
      }
    }
    async function fetchBytes(url) {
      try {
        const res = await fetch(String(url));
        if (!res.ok) return null;
        return await res.arrayBuffer();
      } catch {
        return null;
      }
    }
    async function resolveBuffer(keyOrUrl) {
      if (disposed) return null;
      const cached = decoded.get(keyOrUrl);
      if (cached) return cached;
      const inflight = pendingDecodes.get(keyOrUrl);
      if (inflight) return inflight;
      const task = (async () => {
        try {
          const pendingLoad = pendingLoads.get(keyOrUrl);
          if (pendingLoad) {
            await pendingLoad;
            if (disposed) return null;
            const afterLoad = decoded.get(keyOrUrl);
            if (afterLoad) return afterLoad;
          }
          const audioCtx = ensureContext();
          if (!audioCtx) return null;
          let bytes = rawBytes.get(keyOrUrl);
          if (!bytes) {
            if (registeredKeys.has(keyOrUrl)) return null;
            const fetched = await fetchBytes(keyOrUrl);
            if (!fetched || disposed) return null;
            bytes = fetched;
          }
          const buf = await audioCtx.decodeAudioData(bytes.slice(0));
          if (disposed) return null;
          rawBytes.delete(keyOrUrl);
          decoded.set(keyOrUrl, buf);
          return buf;
        } catch {
          rawBytes.delete(keyOrUrl);
          return null;
        } finally {
          pendingDecodes.delete(keyOrUrl);
        }
      })();
      pendingDecodes.set(keyOrUrl, task);
      return task;
    }
    function stopBgm(fadeMs = 0) {
      bgmGeneration++;
      pendingBgm = null;
      loadingBgmKey = null;
      if (!currentBgm) return;
      const active = currentBgm;
      currentBgm = null;
      try {
        if (fadeMs > 0 && ctx && active.gain.gain.linearRampToValueAtTime) {
          const t = ctx.currentTime;
          active.gain.gain.cancelScheduledValues?.(t);
          active.gain.gain.setValueAtTime?.(active.gain.gain.value, t);
          active.gain.gain.linearRampToValueAtTime(0, t + fadeMs / 1e3);
          active.source.stop(t + fadeMs / 1e3);
        } else {
          active.source.stop();
        }
      } catch {
      }
    }
    function startBgmNow(key, opts, gen) {
      loadingBgmKey = key;
      void resolveBuffer(key).then((buffer) => {
        if (gen === bgmGeneration && loadingBgmKey === key) {
          loadingBgmKey = null;
        }
        if (disposed || gen !== bgmGeneration || !buffer || !ctx || !bgmGain) {
          return;
        }
        if (ctx.state === "suspended") {
          pendingBgm = { key, opts };
          return;
        }
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        const targetVol = clamp01(opts.volume ?? 1);
        source.buffer = buffer;
        source.loop = opts.loop ?? true;
        source.connect(gain);
        gain.connect(bgmGain);
        const fadeMs = Math.max(0, opts.fadeMs ?? 0);
        if (fadeMs > 0 && gain.gain.linearRampToValueAtTime) {
          const t = ctx.currentTime;
          gain.gain.setValueAtTime?.(0, t);
          gain.gain.linearRampToValueAtTime(targetVol, t + fadeMs / 1e3);
        } else {
          gain.gain.value = targetVol;
        }
        source.onended = () => {
          if (currentBgm?.source === source) {
            currentBgm = null;
          }
        };
        source.start();
        currentBgm = { key, source, gain };
      });
    }
    function playBgm(keyOrUrl, opts = {}) {
      if (disposed) return;
      if (currentBgm?.key === keyOrUrl || loadingBgmKey === keyOrUrl) return;
      stopBgm(opts.fadeMs ?? 0);
      const gen = ++bgmGeneration;
      const audioCtx = ensureContext();
      if (!audioCtx || audioCtx.state === "suspended") {
        pendingBgm = { key: keyOrUrl, opts };
        return;
      }
      startBgmNow(keyOrUrl, opts, gen);
    }
    async function unlock() {
      if (disposed) return;
      const audioCtx = ensureContext();
      if (!audioCtx) return;
      if (audioCtx.state === "suspended") {
        try {
          await audioCtx.resume();
        } catch {
          return;
        }
      }
      if (audioCtx.state === "running") {
        abort.abort();
        if (pendingBgm && !disposed) {
          const { key, opts } = pendingBgm;
          pendingBgm = null;
          startBgmNow(key, opts, bgmGeneration);
        }
      }
    }
    const abort = new AbortController();
    const win = globalThis.window;
    if (win?.addEventListener) {
      const onGesture = () => {
        void unlock();
      };
      win.addEventListener("pointerdown", onGesture, { signal: abort.signal });
      win.addEventListener("keydown", onGesture, { signal: abort.signal });
    }
    return {
      get context() {
        return ctx;
      },
      get bgmGain() {
        return bgmGain;
      },
      get sfxGain() {
        return sfxGain;
      },
      unlock,
      async load(tracks) {
        if (disposed) return { loaded: [], failed: Object.keys(tracks) };
        const loaded = [];
        const failed = [];
        await Promise.all(
          Object.entries(tracks).map(([key, url]) => {
            registeredKeys.add(key);
            const task = (async () => {
              const bytes = await fetchBytes(url);
              if (!bytes || disposed) {
                failed.push(key);
                return;
              }
              if (ctx) {
                try {
                  const buf = await ctx.decodeAudioData(bytes.slice(0));
                  if (disposed) {
                    failed.push(key);
                    return;
                  }
                  decoded.set(key, buf);
                  loaded.push(key);
                  return;
                } catch {
                  failed.push(key);
                  return;
                }
              }
              rawBytes.set(key, bytes);
              loaded.push(key);
            })();
            const tracked = task.finally(() => {
              if (pendingLoads.get(key) === tracked) {
                pendingLoads.delete(key);
              }
            });
            pendingLoads.set(key, tracked);
            return tracked;
          })
        );
        return { loaded, failed };
      },
      playBgm,
      stopBgm,
      playSfx(keyOrUrl, opts = {}) {
        if (disposed || muted) return;
        const audioCtx = ensureContext();
        if (!audioCtx || audioCtx.state === "suspended" || !sfxGain) return;
        const minGap = opts.minGapMs ?? defaultSfxMinGapMs;
        const t = now();
        const prev = lastSfxAt.get(keyOrUrl);
        if (minGap > 0 && prev !== void 0 && t - prev < minGap) return;
        lastSfxAt.set(keyOrUrl, t);
        void resolveBuffer(keyOrUrl).then((buffer) => {
          if (disposed || muted || !buffer || !ctx || !sfxGain) return;
          const source = ctx.createBufferSource();
          const gain = ctx.createGain();
          source.buffer = buffer;
          const baseRate = opts.rate ?? 1;
          const jitter = opts.jitter ?? 0;
          if (source.playbackRate) {
            source.playbackRate.value = jitter > 0 ? Math.max(0.25, baseRate + (Math.random() * 2 - 1) * jitter) : baseRate;
          }
          gain.gain.value = clamp01(opts.volume ?? 1);
          source.connect(gain);
          gain.connect(sfxGain);
          source.start();
        });
      },
      setMuted(next) {
        muteExplicitlySet = true;
        muted = Boolean(next);
        syncGains();
        if (muteStorageKey) writeSavedMute(muteStorageKey, muted);
      },
      toggleMute() {
        muteExplicitlySet = true;
        muted = !muted;
        syncGains();
        if (muteStorageKey) writeSavedMute(muteStorageKey, muted);
        return muted;
      },
      isMuted: () => muted,
      setBgmVolume(volume) {
        bgmVolume = clamp01(volume);
        syncGains();
      },
      setSfxVolume(volume) {
        sfxVolume = clamp01(volume);
        syncGains();
      },
      dispose() {
        disposed = true;
        stopBgm();
        abort.abort();
        const toClose = ctx;
        ctx = null;
        masterGain = null;
        bgmGain = null;
        sfxGain = null;
        void toClose?.close?.().catch(() => {
        });
      }
    };
  }

  // src/audio.ts
  var TRACKS = {
    bgm_ruta: "assets/audio/bgm_ruta.mp3",
    step: "assets/audio/sfx_step.wav",
    pickup: "assets/audio/sfx_pickup.wav",
    chop: "assets/audio/sfx_chop.wav",
    jump: "assets/audio/sfx_jump.wav",
    splash: "assets/audio/sfx_splash.wav",
    build: "assets/audio/sfx_build.wav",
    hurt: "assets/audio/sfx_hurt.wav",
    ui: "assets/audio/sfx_ui.wav",
    victory: "assets/audio/sfx_victory.wav"
  };
  var GameAudio = class {
    mgr;
    loaded = false;
    loadingPromise = null;
    bgmStarted = false;
    constructor() {
      this.mgr = createAudio({
        bgmVolume: 0.42,
        sfxVolume: 0.72,
        muteStorageKey: "ruta_padre_clemente_mute",
        defaultSfxMinGapMs: 55
      });
    }
    async ensureLoaded() {
      if (this.loaded) return;
      if (!this.loadingPromise) {
        this.loadingPromise = this.mgr.load(TRACKS).then(() => {
          this.loaded = true;
        });
      }
      return this.loadingPromise;
    }
    unlockAndStartBgm() {
      this.mgr.unlock();
      this.ensureLoaded().then(() => {
        if (!this.bgmStarted) {
          this.bgmStarted = true;
          this.mgr.playBgm("bgm_ruta", { loop: true, volume: 0.42, fadeMs: 600 });
        }
      });
    }
    playSfx(name, opts) {
      if (!this.loaded) return;
      this.mgr.playSfx(name, opts);
    }
    toggleMute() {
      const muted = this.mgr.toggleMute();
      return muted;
    }
    isMuted() {
      return this.mgr.isMuted();
    }
  };
  var gameAudio = new GameAudio();

  // src/scenes/BootScene.ts
  var BootScene = class extends import_phaser.default.Scene {
    constructor() {
      super("BootScene");
    }
    preload() {
      const w = this.scale.width;
      const h = this.scale.height;
      const bg = this.add.rectangle(w / 2, h / 2, w, h, 1708812);
      const barBg = this.add.rectangle(w / 2, h / 2 + 24, 280, 18, 3548181).setStrokeStyle(2, 13146962);
      const barFill = this.add.rectangle(w / 2 - 136, h / 2 + 24, 0, 12, 15250769).setOrigin(0, 0.5);
      const txt = this.add.text(w / 2, h / 2 - 14, "Cargando La Ruta del Padre Clemente...", {
        fontFamily: "VarelaRound, sans-serif",
        fontSize: "18px",
        color: "#f5e6c8"
      }).setOrigin(0.5);
      this.load.on("progress", (val) => {
        barFill.width = 272 * val;
      });
      this.load.on("complete", () => {
        bg.destroy();
        barBg.destroy();
        barFill.destroy();
        txt.destroy();
      });
      this.load.image("mapa_san_luis", "assets/map/mapa_san_luis.jpg");
      this.load.image("bg_buenos_aires", "assets/backgrounds/bg_buenos_aires.png");
      this.load.image("bg_la_tebaida", "assets/backgrounds/bg_la_tebaida.png");
      this.load.image("bg_el_cruce", "assets/backgrounds/bg_el_cruce.png");
      this.load.image("bg_la_josefina", "assets/backgrounds/bg_la_josefina.png");
      this.load.image("bg_el_prodigio", "assets/backgrounds/bg_el_prodigio.png");
      this.load.image("bg_san_luis_plaza", "assets/backgrounds/bg_san_luis_plaza.png");
      const chars = ["clemente", "joaquin", "mercedes", "pedro", "mateo"];
      for (const c of chars) {
        this.load.image(`portrait_${c}`, `assets/sprites/portrait_${c}.png`);
        this.load.image(`${c}_idle`, `assets/sprites/${c}_idle.png`);
        this.load.image(`${c}_walk1`, `assets/sprites/${c}_walk1.png`);
        this.load.image(`${c}_walk2`, `assets/sprites/${c}_walk2.png`);
        this.load.image(`${c}_back`, `assets/sprites/${c}_back.png`);
      }
      const actions = [
        "clemente_staff",
        "clemente_wave",
        "pedro_axe",
        "pedro_hammer",
        "pedro_log",
        "mercedes_brew",
        "mateo_spyglass"
      ];
      for (const a of actions) {
        this.load.image(a, `assets/sprites/${a}.png`);
      }
      const items = [
        "item_sack",
        "item_planks",
        "item_toolbox",
        "item_herbs",
        "item_medicine",
        "item_lantern",
        "item_satchel",
        "ui_heart",
        "ui_compass",
        "ui_food",
        "ui_axe",
        "ui_cross",
        "ui_campfire",
        "ui_mule",
        "ui_coin",
        "ui_pin",
        "ui_flag"
      ];
      for (const it of items) {
        this.load.image(it, `assets/sprites/${it}.png`);
      }
      this.load.image("bat_cave", "assets/sprites/bat_cave.png");
      this.load.image("boulder_rock", "assets/sprites/boulder_rock.png");
      this.load.image("fallen_log", "assets/sprites/fallen_log.png");
      this.load.image("medicinal_plant", "assets/sprites/medicinal_plant.png");
    }
    create() {
      gameAudio.ensureLoaded();
      this.scene.start("TitleScene");
    }
  };

  // src/scenes/TitleScene.ts
  var import_phaser2 = __toESM(require_phaser_global_shim());

  // src/types.ts
  var INITIAL_CAMPAIGN = {
    completedLevels: [],
    currentNode: 1,
    score: 0,
    resources: {
      vida: 90,
      comida: 80,
      herramientas: 75
    },
    partyNormX: 0.165,
    partyNormY: 0.205
  };
  var campaign = {
    completedLevels: [],
    currentNode: 1,
    score: 0,
    resources: { ...INITIAL_CAMPAIGN.resources },
    partyNormX: INITIAL_CAMPAIGN.partyNormX,
    partyNormY: INITIAL_CAMPAIGN.partyNormY
  };
  function resetCampaign() {
    campaign.completedLevels = [];
    campaign.currentNode = 1;
    campaign.score = 0;
    campaign.resources = { ...INITIAL_CAMPAIGN.resources };
    campaign.partyNormX = INITIAL_CAMPAIGN.partyNormX;
    campaign.partyNormY = INITIAL_CAMPAIGN.partyNormY;
  }
  function clampResource(v) {
    return Math.max(0, Math.min(100, Math.round(v)));
  }
  function isLevelUnlocked(id) {
    if (id === 1) return true;
    if (id <= 5) return campaign.completedLevels.includes(id - 1);
    return [1, 2, 3, 4, 5].every((n) => campaign.completedLevels.includes(n));
  }
  function markLevelComplete(id, bonusScore) {
    if (!campaign.completedLevels.includes(id)) {
      campaign.completedLevels.push(id);
      campaign.completedLevels.sort((a, b) => a - b);
    }
    campaign.score += bonusScore;
    if (id < 5) {
      campaign.currentNode = Math.max(campaign.currentNode, id + 1);
    } else if (id === 5) {
      campaign.currentNode = 6;
    }
  }

  // src/scenes/TitleScene.ts
  var TitleScene = class extends import_phaser2.default.Scene {
    _starting = false;
    mapBg;
    veil;
    cardContainer;
    paradeContainer;
    walkers = [];
    animTimer = 0;
    onResizeBound;
    constructor() {
      super("TitleScene");
    }
    init() {
      this._starting = false;
      this.walkers = [];
      this.animTimer = 0;
    }
    create() {
      if (window.game) {
        window.game.state.screen = "title";
        window.game.state.level = 0;
        window.game.state.player = null;
      }
      const w = this.scale.width;
      const h = this.scale.height;
      this.mapBg = this.add.image(w / 2, h / 2, "mapa_san_luis").setOrigin(0.5);
      this.veil = this.add.rectangle(w / 2, h / 2, w, h, 1708296, 0.56);
      this.cardContainer = this.add.container(w / 2, h * 0.43);
      const panelBg = this.add.graphics();
      panelBg.fillStyle(2890767, 0.92);
      panelBg.fillRoundedRect(-300, -145, 600, 290, 14);
      panelBg.lineStyle(4, 14199640, 1);
      panelBg.strokeRoundedRect(-300, -145, 600, 290, 14);
      panelBg.lineStyle(2, 8016168, 0.9);
      panelBg.strokeRoundedRect(-290, -135, 580, 270, 10);
      const compassL = this.add.image(-245, -92, "ui_compass").setDisplaySize(40, 40);
      const crossR = this.add.image(245, -92, "ui_cross").setDisplaySize(34, 40);
      const title = this.add.text(0, -90, "LA RUTA DEL\nPADRE CLEMENTE", {
        fontFamily: "Spectral, Georgia, serif",
        fontSize: "36px",
        fontStyle: "bold",
        color: "#ffdf8c",
        align: "center",
        stroke: "#1a0f06",
        strokeThickness: 6,
        lineSpacing: 2
      }).setOrigin(0.5);
      const subtitle = this.add.text(0, -24, "San Luis, Antioquia  \xB7  1875 - 1882", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "14px",
        color: "#f3dec0",
        stroke: "#1a0f06",
        strokeThickness: 3
      }).setOrigin(0.5);
      const desc = this.add.text(0, 12, "Recorre el mapa hist\xF3rico, supera los 5 desaf\xEDos\ny funda la plaza de San Luis.", {
        fontFamily: "VarelaRound, sans-serif",
        fontSize: "15px",
        color: "#e8d5b7",
        align: "center"
      }).setOrigin(0.5);
      const btnBg = this.add.rectangle(0, 74, 260, 52, 10177823, 1).setStrokeStyle(3, 16766840).setInteractive({ useHandCursor: true });
      const btnText = this.add.text(0, 74, "\xA1COMENZAR AVENTURA!", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "15px",
        color: "#fff9e6",
        stroke: "#2a1205",
        strokeThickness: 3
      }).setOrigin(0.5);
      btnBg.on("pointerover", () => {
        btnBg.setFillStyle(12214054);
        btnBg.setScale(1.04);
        btnText.setScale(1.04);
      });
      btnBg.on("pointerout", () => {
        btnBg.setFillStyle(10177823);
        btnBg.setScale(1);
        btnText.setScale(1);
      });
      btnBg.on("pointerdown", () => this.startGame());
      const credit = this.add.text(0, 122, "Creado por John Charcos", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "13px",
        color: "#ffd27a",
        stroke: "#1a0f06",
        strokeThickness: 3
      }).setOrigin(0.5);
      this.cardContainer.add([panelBg, compassL, crossR, title, subtitle, desc, btnBg, btnText, credit]);
      this.paradeContainer = this.add.container(w / 2, h - 54);
      const strip = this.add.rectangle(0, 16, 1600, 64, 2233611, 0.85).setStrokeStyle(2, 9397813);
      this.paradeContainer.add(strip);
      const cast = [
        { keys: ["clemente_walk1", "clemente_walk2"], offset: -180 },
        { keys: ["joaquin_walk1", "joaquin_walk2"], offset: -90 },
        { keys: ["mercedes_walk1", "mercedes_walk2"], offset: 0 },
        { keys: ["pedro_walk1", "pedro_walk2"], offset: 90 },
        { keys: ["mateo_idle", "mateo_walk2"], offset: 185 }
      ];
      for (const c of cast) {
        const sp = this.add.image(c.offset, 28, c.keys[0]).setOrigin(0.5, 1);
        const scale = 68 / Math.max(1, sp.height);
        sp.setScale(scale);
        this.paradeContainer.add(sp);
        this.walkers.push({ sprite: sp, keys: c.keys, baseOffset: c.offset });
      }
      this.input.keyboard?.on("keydown-SPACE", () => this.startGame());
      this.input.keyboard?.on("keydown-ENTER", () => this.startGame());
      this.layout(w, h);
      this.onResizeBound = () => this.layout(this.scale.width, this.scale.height);
      this.scale.on("resize", this.onResizeBound);
      this.events.once("shutdown", () => {
        if (this.onResizeBound) this.scale.off("resize", this.onResizeBound);
      });
    }
    layout(w, h) {
      const scaleCover = Math.max(w / 1920, h / 1252) * 1.06;
      this.mapBg.setPosition(w / 2, h / 2).setScale(scaleCover);
      this.veil.setPosition(w / 2, h / 2).setSize(w, h);
      const cardScale = Math.min(1, (w - 32) / 620, (h - 90) / 310);
      this.cardContainer.setPosition(w / 2, h * (h < 450 ? 0.42 : 0.43)).setScale(cardScale);
      const paradeScale = Math.min(1, h < 450 ? 0.72 : 1);
      this.paradeContainer.setPosition(w / 2, h - (h < 450 ? 34 : 48)).setScale(paradeScale);
    }
    startGame() {
      if (this._starting) return;
      this._starting = true;
      gameAudio.unlockAndStartBgm();
      gameAudio.playSfx("ui");
      if (window.game) {
        window.game.state.score = campaign.score;
        window.game.state.lives = campaign.resources.vida;
      }
      this.scene.start("IntroScene");
    }
    update(_time, delta) {
      const dt = Math.min(delta, 50) / 1e3;
      this.animTimer += dt;
      this.mapBg.x = this.scale.width / 2 + Math.sin(this.animTimer * 0.35) * 18;
      this.mapBg.y = this.scale.height / 2 + Math.cos(this.animTimer * 0.25) * 10;
      const frameIdx = Math.floor(this.animTimer * 4.5) % 2;
      for (let i = 0; i < this.walkers.length; i++) {
        const w = this.walkers[i];
        w.sprite.setTexture(w.keys[frameIdx]);
        w.sprite.y = 28 - Math.abs(Math.sin(this.animTimer * 7 + i * 0.9)) * 4;
      }
    }
  };

  // src/scenes/IntroScene.ts
  var import_phaser3 = __toESM(require_phaser_global_shim());
  var INTRO_PAGES = [
    {
      badge: "CR\xD3NICA DE LA EXPEDICI\xD3N \xB7 1875 - 1882",
      title: "El inicio de San Luis (1875 - 1882)",
      body: "\xAB\xA1Bienvenidos, viajeros! En 1875 partimos por las monta\xF1as y r\xEDos de Antioquia con el sue\xF1o de fundar un nuevo hogar: el pueblo de San Luis.\n\nNo camino solo: junto a m\xED marchan valientes pioneros listos para abrir trocha entre la selva, los r\xEDos y la neblina.\xBB",
      poseKey: "clemente_staff"
    },
    {
      badge: "C\xD3MO JUGAR \xB7 EL MAPA Y LOS RECURSOS",
      title: "Recorre la ruta y cuida a la expedici\xF3n",
      body: "\xABSigue el camino punteado en el mapa para visitar los 5 hitos hist\xF3ricos, desde Buenos Aires hasta El Prodigio. Al completarlos todos, desbloquear\xE1s la fundaci\xF3n de CM. San Luis.\xBB",
      poseKey: "clemente_idle"
    },
    {
      badge: "C\xD3MO JUGAR \xB7 LOS MINIJUEGOS",
      title: "Supera cada desaf\xEDo hist\xF3rico",
      body: "\xABEn cada lugar vivir\xE1s una aventura distinta: reunir provisiones, despejar derrumbes con el hacha del Maestro Pedro, cruzar r\xEDos, construir un puente y buscar plantas medicinales.\xBB",
      poseKey: "clemente_wave"
    }
  ];
  var IntroScene = class extends import_phaser3.default.Scene {
    pageIndex = 0;
    _finishing = false;
    animTimer = 0;
    mapBg;
    veil;
    cardContainer;
    badgeText;
    titleText;
    bodyText;
    clementePose;
    pageVisuals = [];
    pageDots = [];
    pageCounterText;
    backBtnBg;
    backBtnText;
    nextBtnBg;
    nextBtnText;
    onResizeBound;
    constructor() {
      super("IntroScene");
    }
    init() {
      this.pageIndex = 0;
      this._finishing = false;
      this.animTimer = 0;
      this.pageVisuals = [];
      this.pageDots = [];
    }
    create() {
      if (window.game) {
        window.game.state.screen = "intro";
        window.game.state.level = 0;
        window.game.state.score = campaign.score;
        window.game.state.lives = campaign.resources.vida;
        window.game.state.player = null;
      }
      const w = this.scale.width;
      const h = this.scale.height;
      this.mapBg = this.add.image(w / 2, h / 2, "mapa_san_luis").setOrigin(0.5);
      this.veil = this.add.rectangle(w / 2, h / 2, w, h, 1576968, 0.68);
      this.cardContainer = this.add.container(w / 2, h / 2);
      const panelBg = this.add.graphics();
      panelBg.fillStyle(2890767, 0.96);
      panelBg.fillRoundedRect(-380, -208, 760, 416, 14);
      panelBg.lineStyle(4, 14199640, 1);
      panelBg.strokeRoundedRect(-380, -208, 760, 416, 14);
      panelBg.lineStyle(2, 8016168, 0.9);
      panelBg.strokeRoundedRect(-370, -198, 740, 396, 10);
      panelBg.lineStyle(1.5, 9068851, 0.85);
      panelBg.lineBetween(-352, -148, 352, -148);
      panelBg.lineBetween(-352, 134, 352, 134);
      const crossL = this.add.image(-338, -174, "ui_cross").setDisplaySize(26, 30);
      const compassR = this.add.image(338, -174, "ui_compass").setDisplaySize(30, 30);
      this.badgeText = this.add.text(0, -174, "", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "13px",
        color: "#ffd27a",
        stroke: "#1a0f06",
        strokeThickness: 3
      }).setOrigin(0.5);
      const leftFrame = this.add.graphics();
      leftFrame.fillStyle(2102026, 0.92);
      leftFrame.fillRoundedRect(-354, -134, 158, 254, 10);
      leftFrame.lineStyle(2, 11041854, 0.95);
      leftFrame.strokeRoundedRect(-354, -134, 158, 254, 10);
      const portraitFrame = this.add.rectangle(-275, -76, 94, 94, 3876373).setStrokeStyle(2.5, 15252582);
      const portraitImg = this.add.image(-275, -76, "portrait_clemente").setDisplaySize(86, 86);
      const speakerNameBg = this.add.rectangle(-275, -18, 142, 22, 3875859).setStrokeStyle(1.5, 13146962);
      const speakerName = this.add.text(-275, -18, "PADRE CLEMENTE", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "10px",
        color: "#ffdf8c"
      }).setOrigin(0.5);
      const poseShadow = this.add.ellipse(-275, 102, 54, 14, 0, 0.42);
      this.clementePose = this.add.image(-275, 102, "clemente_staff").setOrigin(0.5, 1);
      this.scalePoseSprite();
      this.titleText = this.add.text(-178, -130, "", {
        fontFamily: "Spectral, Georgia, serif",
        fontSize: "23px",
        fontStyle: "bold",
        color: "#ffdf8c",
        stroke: "#1a0f06",
        strokeThickness: 4
      }).setOrigin(0, 0);
      this.bodyText = this.add.text(-178, -96, "", {
        fontFamily: "VarelaRound, sans-serif",
        fontSize: "15px",
        color: "#f5e8d0",
        wordWrap: { width: 526 },
        lineSpacing: 4
      }).setOrigin(0, 0);
      this.cardContainer.add([
        panelBg,
        crossL,
        compassR,
        this.badgeText,
        leftFrame,
        portraitFrame,
        portraitImg,
        speakerNameBg,
        speakerName,
        poseShadow,
        this.clementePose,
        this.titleText,
        this.bodyText
      ]);
      this.buildPage1Visuals();
      this.buildPage2Visuals();
      this.buildPage3Visuals();
      this.buildNavBar();
      this.input.keyboard?.on("keydown-SPACE", () => this.nextPage());
      this.input.keyboard?.on("keydown-ENTER", () => this.nextPage());
      this.input.keyboard?.on("keydown-RIGHT", () => this.nextPage());
      this.input.keyboard?.on("keydown-LEFT", () => this.prevPage());
      this.input.keyboard?.on("keydown-ESC", () => this.goToMap());
      this.renderPage();
      this.layout(w, h);
      this.onResizeBound = () => this.layout(this.scale.width, this.scale.height);
      this.scale.on("resize", this.onResizeBound);
      this.events.once("shutdown", () => {
        if (this.onResizeBound) this.scale.off("resize", this.onResizeBound);
      });
    }
    scalePoseSprite() {
      const targetH = 96;
      const h = Math.max(1, this.clementePose.height);
      this.clementePose.setScale(targetH / h);
    }
    buildPage1Visuals() {
      const c = this.add.container(0, 0);
      const companions = [
        { key: "portrait_joaquin", name: "Don Joaqu\xEDn", role: "Gu\xEDa y arriero" },
        { key: "portrait_mercedes", name: "Do\xF1a Mercedes", role: "Curandera" },
        { key: "portrait_pedro", name: "Maestro Pedro", role: "Carpintero" },
        { key: "portrait_mateo", name: "Mateo y perro", role: "Explorador" }
      ];
      const startX = -114;
      const stepX = 133;
      const y = 66;
      for (let i = 0; i < companions.length; i++) {
        const comp = companions[i];
        const cx = startX + i * stepX;
        const box = this.add.rectangle(cx, y, 124, 100, 2102026, 0.92).setStrokeStyle(1.5, 10252859);
        const pic = this.add.image(cx, y - 18, comp.key).setDisplaySize(50, 50);
        const nm = this.add.text(cx, y + 20, comp.name, {
          fontFamily: "Silkscreen, monospace",
          fontSize: "9px",
          color: "#ffe099"
        }).setOrigin(0.5);
        const rl = this.add.text(cx, y + 36, comp.role, {
          fontFamily: "VarelaRound, sans-serif",
          fontSize: "11px",
          color: "#d8c5a8"
        }).setOrigin(0.5);
        c.add([box, pic, nm, rl]);
      }
      this.cardContainer.add(c);
      this.pageVisuals.push(c);
    }
    buildPage2Visuals() {
      const c = this.add.container(0, 0);
      const cards = [
        {
          icons: ["ui_compass"],
          heading: "MOVERSE EN MAPA",
          desc: "Usa Flechas, WASD o toca / haz clic en la ruta o un hito."
        },
        {
          icons: ["ui_pin"],
          heading: "ENTRAR AL HITO",
          desc: "Ac\xE9rcate a un lugar libre y pulsa Espacio, Enter o \xAB\xA1ENTRAR!\xBB."
        },
        {
          icons: ["ui_heart", "ui_food", "ui_axe"],
          heading: "3 RECURSOS",
          desc: "Cuida tu Vida/\xC1nimo, la Comida y las Herramientas."
        }
      ];
      const startX = -90;
      const stepX = 176;
      const y = 56;
      for (let i = 0; i < cards.length; i++) {
        const item = cards[i];
        const cx = startX + i * stepX;
        const box = this.add.rectangle(cx, y, 166, 118, 2102026, 0.92).setStrokeStyle(1.5, 10252859);
        c.add(box);
        if (item.icons.length === 1) {
          c.add(this.add.image(cx, y - 34, item.icons[0]).setDisplaySize(32, 32));
        } else {
          for (let k = 0; k < item.icons.length; k++) {
            const ix = cx + (k - 1) * 32;
            c.add(this.add.image(ix, y - 34, item.icons[k]).setDisplaySize(26, 26));
          }
        }
        const hd = this.add.text(cx, y - 6, item.heading, {
          fontFamily: "Silkscreen, monospace",
          fontSize: "10px",
          color: "#ffd27a"
        }).setOrigin(0.5);
        const ds = this.add.text(cx, y + 28, item.desc, {
          fontFamily: "VarelaRound, sans-serif",
          fontSize: "12px",
          color: "#efe0c6",
          align: "center",
          wordWrap: { width: 152 },
          lineSpacing: 2
        }).setOrigin(0.5);
        c.add([hd, ds]);
      }
      this.cardContainer.add(c);
      this.pageVisuals.push(c);
    }
    buildPage3Visuals() {
      const c = this.add.container(0, 0);
      const cards = [
        {
          icon: "pedro_axe",
          heading: "TECLADO",
          desc: "\u2190 \u2192 / A D caminar \xB7 \u2191 / W saltar \xB7 Espacio saltar, hacha o construir."
        },
        {
          icon: "ui_axe",
          heading: "PANTALLA T\xC1CTIL",
          desc: "Usa los botones en pantalla: \u25C0 \u25B6 caminar, \u2B06 saltar y \u{1FA93} hacha."
        },
        {
          icon: "ui_flag",
          heading: "META: SAN LUIS",
          desc: "Supera los 5 hitos para celebrar la fundaci\xF3n de CM. San Luis."
        }
      ];
      const startX = -90;
      const stepX = 176;
      const y = 56;
      for (let i = 0; i < cards.length; i++) {
        const item = cards[i];
        const cx = startX + i * stepX;
        const box = this.add.rectangle(cx, y, 166, 118, 2102026, 0.92).setStrokeStyle(1.5, 10252859);
        const iconImg = this.add.image(cx, y - 34, item.icon);
        const scale = 34 / Math.max(1, iconImg.height, iconImg.width);
        iconImg.setScale(scale);
        const hd = this.add.text(cx, y - 6, item.heading, {
          fontFamily: "Silkscreen, monospace",
          fontSize: "10px",
          color: "#ffd27a"
        }).setOrigin(0.5);
        const ds = this.add.text(cx, y + 28, item.desc, {
          fontFamily: "VarelaRound, sans-serif",
          fontSize: "12px",
          color: "#efe0c6",
          align: "center",
          wordWrap: { width: 152 },
          lineSpacing: 2
        }).setOrigin(0.5);
        c.add([box, iconImg, hd, ds]);
      }
      this.cardContainer.add(c);
      this.pageVisuals.push(c);
    }
    buildNavBar() {
      const navY = 166;
      const skipBtnBg = this.add.rectangle(-296, navY, 116, 42, 4401944, 0.96).setStrokeStyle(2, 10252859).setInteractive({ useHandCursor: true });
      const skipBtnText = this.add.text(-296, navY, "SALTAR", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "12px",
        color: "#e5d1b0"
      }).setOrigin(0.5);
      skipBtnBg.on("pointerover", () => skipBtnBg.setFillStyle(5716e3));
      skipBtnBg.on("pointerout", () => skipBtnBg.setFillStyle(4401944));
      skipBtnBg.on("pointerdown", () => this.goToMap());
      this.backBtnBg = this.add.rectangle(-166, navY, 112, 42, 4862236, 0.96).setStrokeStyle(2, 13146962).setInteractive({ useHandCursor: true });
      this.backBtnText = this.add.text(-166, navY, "\u25C0 ATR\xC1S", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "12px",
        color: "#fff3d4"
      }).setOrigin(0.5);
      this.backBtnBg.on("pointerover", () => this.backBtnBg.setFillStyle(6504998));
      this.backBtnBg.on("pointerout", () => this.backBtnBg.setFillStyle(4862236));
      this.backBtnBg.on("pointerdown", () => this.prevPage());
      for (let i = 0; i < INTRO_PAGES.length; i++) {
        const dot = this.add.circle(-16 + i * 24, navY - 8, 6, 7032366).setStrokeStyle(1.5, 14199640);
        this.pageDots.push(dot);
        this.cardContainer.add(dot);
      }
      this.pageCounterText = this.add.text(8, navY + 11, "1 / 3", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "11px",
        color: "#d9c19c"
      }).setOrigin(0.5);
      this.nextBtnBg = this.add.rectangle(262, navY, 180, 46, 10177823, 1).setStrokeStyle(3, 16766840).setInteractive({ useHandCursor: true });
      this.nextBtnText = this.add.text(262, navY, "SIGUIENTE \u25B6", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "14px",
        color: "#fff9e6",
        stroke: "#261105",
        strokeThickness: 3
      }).setOrigin(0.5);
      this.nextBtnBg.on("pointerover", () => {
        const isLast = this.pageIndex >= INTRO_PAGES.length - 1;
        this.nextBtnBg.setFillStyle(isLast ? 3642443 : 12214054);
        this.nextBtnBg.setScale(1.03);
        this.nextBtnText.setScale(1.03);
      });
      this.nextBtnBg.on("pointerout", () => {
        const isLast = this.pageIndex >= INTRO_PAGES.length - 1;
        this.nextBtnBg.setFillStyle(isLast ? 2980414 : 10177823);
        this.nextBtnBg.setScale(1);
        this.nextBtnText.setScale(1);
      });
      this.nextBtnBg.on("pointerdown", () => this.nextPage());
      this.cardContainer.add([
        skipBtnBg,
        skipBtnText,
        this.backBtnBg,
        this.backBtnText,
        this.pageCounterText,
        this.nextBtnBg,
        this.nextBtnText
      ]);
    }
    renderPage() {
      const page = INTRO_PAGES[this.pageIndex];
      const isFirst = this.pageIndex === 0;
      const isLast = this.pageIndex === INTRO_PAGES.length - 1;
      this.badgeText.setText(page.badge);
      this.titleText.setText(page.title);
      this.bodyText.setText(page.body);
      this.clementePose.setTexture(page.poseKey);
      this.scalePoseSprite();
      for (let i = 0; i < this.pageVisuals.length; i++) {
        this.pageVisuals[i].setVisible(i === this.pageIndex);
      }
      for (let i = 0; i < this.pageDots.length; i++) {
        const active = i === this.pageIndex;
        this.pageDots[i].setFillStyle(active ? 16766826 : 6046248);
        this.pageDots[i].setScale(active ? 1.2 : 1);
      }
      this.pageCounterText.setText(`${this.pageIndex + 1} / ${INTRO_PAGES.length}`);
      this.backBtnBg.setVisible(!isFirst);
      this.backBtnText.setVisible(!isFirst);
      this.nextBtnBg.setFillStyle(isLast ? 2980414 : 10177823);
      this.nextBtnBg.setStrokeStyle(3, isLast ? 11075512 : 16766840);
      this.nextBtnText.setText(isLast ? "\xA1IR AL MAPA!" : "SIGUIENTE \u25B6");
    }
    nextPage() {
      if (this._finishing) return;
      gameAudio.unlockAndStartBgm();
      gameAudio.playSfx("ui");
      if (this.pageIndex < INTRO_PAGES.length - 1) {
        this.pageIndex += 1;
        this.renderPage();
      } else {
        this.goToMap();
      }
    }
    prevPage() {
      if (this._finishing) return;
      if (this.pageIndex > 0) {
        gameAudio.playSfx("ui");
        this.pageIndex -= 1;
        this.renderPage();
      }
    }
    goToMap() {
      if (this._finishing) return;
      this._finishing = true;
      gameAudio.unlockAndStartBgm();
      gameAudio.playSfx("ui");
      this.scene.start("MapScene");
    }
    layout(w, h) {
      const scaleCover = Math.max(w / 1920, h / 1252) * 1.06;
      this.mapBg.setPosition(w / 2, h / 2).setScale(scaleCover);
      this.veil.setPosition(w / 2, h / 2).setSize(w, h);
      const padX = w < 900 ? 20 : 36;
      const padY = h < 450 ? 16 : 32;
      const cardScale = Math.min(1, (w - padX) / 760, (h - padY) / 416);
      this.cardContainer.setPosition(w / 2, h / 2).setScale(cardScale);
    }
    update(_time, delta) {
      const dt = Math.min(delta, 50) / 1e3;
      this.animTimer += dt;
      this.mapBg.x = this.scale.width / 2 + Math.sin(this.animTimer * 0.3) * 14;
      this.mapBg.y = this.scale.height / 2 + Math.cos(this.animTimer * 0.22) * 8;
      this.clementePose.y = 102 - Math.abs(Math.sin(this.animTimer * 3.2)) * 3.5;
    }
  };

  // src/scenes/MapScene.ts
  var import_phaser4 = __toESM(require_phaser_global_shim());

  // src/data/mapData.ts
  var MAP_NODES = [
    {
      id: 1,
      name: "1. BUENOS AIRES",
      shortName: "Buenos Aires",
      region: "Alta monta\xF1a con neblina y posada",
      heroName: "Mateo y su perro",
      portraitKey: "portrait_mateo",
      goalText: "Recoge 12 provisiones, sacos y herramientas antes de que se acabe el tiempo.",
      controlsHintDesktop: "\u2190 \u2192 / A D moverse \xB7 Espacio saltar",
      controlsHintTouch: "Usa los botones \u25C0 \u25B6 y \u2B06 para saltar",
      normX: 0.165,
      normY: 0.205
    },
    {
      id: 2,
      name: "2. LA TEBAIDA",
      shortName: "La Tebaida",
      region: "Bosque h\xFAmedo y derrumbe \xB7 Quebrada La Tebaida",
      heroName: "Maestro Pedro",
      portraitKey: "portrait_pedro",
      goalText: "Corta 8 troncos y rocas del derrumbe con tu hacha esquivando piedras que ruedan.",
      controlsHintDesktop: "\u2190 \u2192 moverse \xB7 Espacio hacha \xB7 \u2191 saltar",
      controlsHintTouch: "Usa \u25C0 \u25B6, \u2B06 saltar y \u{1FA93} hacha",
      normX: 0.255,
      normY: 0.575
    },
    {
      id: 3,
      name: "3. EL CRUCE",
      shortName: "El Cruce",
      region: "R\xEDo Dormil\xF3n bajo lluvia torrencial",
      heroName: "Don Joaqu\xEDn",
      portraitKey: "portrait_joaquin",
      goalText: "Cruza el R\xEDo Dormil\xF3n saltando entre piedras y troncos flotantes bajo la tormenta.",
      controlsHintDesktop: "\u2190 \u2192 / A D moverse \xB7 Espacio / \u2191 saltar",
      controlsHintTouch: "Usa \u25C0 \u25B6 y \u2B06 para saltar entre piedras",
      normX: 0.432,
      normY: 0.555
    },
    {
      id: 4,
      name: "4. LA JOSEFINA",
      shortName: "La Josefina",
      region: "R\xEDo Saman\xE1 caudaloso",
      heroName: "Maestro Pedro, Padre Clemente y Don Joaqu\xEDn",
      portraitKey: "portrait_clemente",
      goalText: "Recoge 6 tablas flotantes y ll\xE9valas al borde del r\xEDo para armar el puente y cruzar.",
      controlsHintDesktop: "\u2190 \u2192 moverse \xB7 Espacio / \u2191 saltar y construir",
      controlsHintTouch: "Recoge tablas y ll\xE9valas al borde del puente",
      normX: 0.575,
      normY: 0.725
    },
    {
      id: 5,
      name: "5. EL PRODIGIO",
      shortName: "El Prodigio",
      region: "Caverna y selva profunda",
      heroName: "Mateo, su perro y Do\xF1a Mercedes",
      portraitKey: "portrait_mercedes",
      goalText: "Explora la caverna esquivando murci\xE9lagos y lleva 6 plantas medicinales a Do\xF1a Mercedes.",
      controlsHintDesktop: "\u2190 \u2192 moverse \xB7 Espacio / \u2191 saltar",
      controlsHintTouch: "Usa \u25C0 \u25B6 y \u2B06 para esquivar y recoger plantas",
      normX: 0.855,
      normY: 0.335
    },
    {
      id: 6,
      name: "CM. SAN LUIS",
      shortName: "CM. San Luis",
      region: "Plaza de Fundaci\xF3n (1875 - 1882)",
      heroName: "Toda la expedici\xF3n",
      portraitKey: "portrait_clemente",
      goalText: "\xA1Todos los hitos completados! Entra a la plaza para celebrar la fundaci\xF3n de San Luis.",
      controlsHintDesktop: "Pulsa Espacio o clic para entrar",
      controlsHintTouch: "Toca para celebrar la fundaci\xF3n",
      normX: 0.345,
      normY: 0.425
    }
  ];
  var ROUTE_SEGMENTS = {
    "1-2": [
      { x: 0.165, y: 0.205 },
      { x: 0.215, y: 0.225 },
      { x: 0.238, y: 0.285 },
      { x: 0.275, y: 0.355 },
      { x: 0.27, y: 0.465 },
      { x: 0.255, y: 0.575 }
    ],
    "2-3": [
      { x: 0.255, y: 0.575 },
      { x: 0.285, y: 0.625 },
      { x: 0.345, y: 0.675 },
      { x: 0.425, y: 0.715 },
      { x: 0.465, y: 0.665 },
      { x: 0.432, y: 0.555 }
    ],
    "3-4": [
      { x: 0.432, y: 0.555 },
      { x: 0.475, y: 0.62 },
      { x: 0.515, y: 0.668 },
      { x: 0.575, y: 0.725 }
    ],
    "4-5": [
      { x: 0.575, y: 0.725 },
      { x: 0.625, y: 0.665 },
      { x: 0.652, y: 0.555 },
      { x: 0.715, y: 0.525 },
      { x: 0.79, y: 0.455 },
      { x: 0.855, y: 0.335 }
    ],
    "5-6": [
      { x: 0.855, y: 0.335 },
      { x: 0.74, y: 0.51 },
      { x: 0.575, y: 0.545 },
      { x: 0.425, y: 0.495 },
      { x: 0.345, y: 0.425 }
    ]
  };
  function getNodeById(id) {
    return MAP_NODES.find((n) => n.id === id) || MAP_NODES[0];
  }

  // src/ui/HudOverlay.ts
  var HudOverlay = class {
    scene;
    container;
    bgBar;
    vidaIcon;
    vidaBarBg;
    vidaBarFill;
    vidaText;
    comidaIcon;
    comidaBarBg;
    comidaBarFill;
    comidaText;
    herrIcon;
    herrBarBg;
    herrBarFill;
    herrText;
    objBg;
    objText;
    muteBtnBg;
    muteBtnText;
    backBtnBg = null;
    backBtnText = null;
    barMaxW = 78;
    constructor(scene, opts = {}) {
      this.scene = scene;
      this.container = scene.add.container(0, 0).setDepth(500);
      this.bgBar = scene.add.graphics();
      this.container.add(this.bgBar);
      const labelStyle = {
        fontFamily: "Silkscreen, monospace",
        fontSize: "12px",
        color: "#fff8e7",
        stroke: "#24160b",
        strokeThickness: 3
      };
      this.vidaIcon = scene.add.image(0, 0, "ui_heart").setOrigin(0.5);
      this.vidaBarBg = scene.add.rectangle(0, 0, this.barMaxW, 12, 2824720).setOrigin(0, 0.5).setStrokeStyle(2, 7031339);
      this.vidaBarFill = scene.add.rectangle(0, 0, this.barMaxW - 2, 8, 14238011).setOrigin(0, 0.5);
      this.vidaText = scene.add.text(0, 0, "90%", labelStyle).setOrigin(0, 0.5);
      this.comidaIcon = scene.add.image(0, 0, "ui_food").setOrigin(0.5);
      this.comidaBarBg = scene.add.rectangle(0, 0, this.barMaxW, 12, 2824720).setOrigin(0, 0.5).setStrokeStyle(2, 7031339);
      this.comidaBarFill = scene.add.rectangle(0, 0, this.barMaxW - 2, 8, 15247416).setOrigin(0, 0.5);
      this.comidaText = scene.add.text(0, 0, "80%", labelStyle).setOrigin(0, 0.5);
      this.herrIcon = scene.add.image(0, 0, "ui_axe").setOrigin(0.5);
      this.herrBarBg = scene.add.rectangle(0, 0, this.barMaxW, 12, 2824720).setOrigin(0, 0.5).setStrokeStyle(2, 7031339);
      this.herrBarFill = scene.add.rectangle(0, 0, this.barMaxW - 2, 8, 6069961).setOrigin(0, 0.5);
      this.herrText = scene.add.text(0, 0, "75%", labelStyle).setOrigin(0, 0.5);
      this.objBg = scene.add.rectangle(0, 0, 220, 32, 3876374, 0.94).setOrigin(0.5).setStrokeStyle(2, 13146962);
      this.objText = scene.add.text(0, 0, opts.objectiveLabel || "", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "13px",
        color: "#ffdf8c",
        stroke: "#1e1209",
        strokeThickness: 3
      }).setOrigin(0.5);
      this.muteBtnBg = scene.add.rectangle(0, 0, 44, 34, 4862236, 0.95).setOrigin(0.5).setStrokeStyle(2, 13146962).setInteractive({ useHandCursor: true });
      this.muteBtnText = scene.add.text(0, 0, gameAudio.isMuted() ? "MUTE" : "SON", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "11px",
        color: "#fff3d4"
      }).setOrigin(0.5);
      this.muteBtnBg.on("pointerdown", (p) => {
        p.event?.stopPropagation();
        const muted = gameAudio.toggleMute();
        this.muteBtnText.setText(muted ? "MUTE" : "SON");
        if (!muted) gameAudio.playSfx("ui");
      });
      this.container.add([
        this.vidaIcon,
        this.vidaBarBg,
        this.vidaBarFill,
        this.vidaText,
        this.comidaIcon,
        this.comidaBarBg,
        this.comidaBarFill,
        this.comidaText,
        this.herrIcon,
        this.herrBarBg,
        this.herrBarFill,
        this.herrText,
        this.objBg,
        this.objText,
        this.muteBtnBg,
        this.muteBtnText
      ]);
      if (opts.showBackToMap && opts.onBackToMap) {
        const cb = opts.onBackToMap;
        this.backBtnBg = scene.add.rectangle(0, 0, 74, 34, 6043165, 0.95).setOrigin(0.5).setStrokeStyle(2, 14265698).setInteractive({ useHandCursor: true });
        this.backBtnText = scene.add.text(0, 0, "MAPA", {
          fontFamily: "Silkscreen, monospace",
          fontSize: "12px",
          color: "#fff3d4"
        }).setOrigin(0.5);
        this.backBtnBg.on("pointerdown", (p) => {
          p.event?.stopPropagation();
          gameAudio.playSfx("ui");
          cb();
        });
        this.container.add([this.backBtnBg, this.backBtnText]);
      }
      this.container.setScrollFactor(0, 0, true);
      this.refreshValues();
      this.layout(scene.scale.width, scene.scale.height);
    }
    setObjective(text) {
      this.objText.setText(text);
      const show = text.length > 0;
      this.objBg.setVisible(show);
      this.objText.setVisible(show);
      if (show) {
        this.objBg.setSize(Math.max(170, this.objText.width + 26), 30);
      }
    }
    refreshValues() {
      const { vida, comida, herramientas } = campaign.resources;
      this.vidaBarFill.width = Math.max(0, (this.barMaxW - 2) * vida / 100);
      this.comidaBarFill.width = Math.max(0, (this.barMaxW - 2) * comida / 100);
      this.herrBarFill.width = Math.max(0, (this.barMaxW - 2) * herramientas / 100);
      this.vidaText.setText(`${vida}%`);
      this.comidaText.setText(`${comida}%`);
      this.herrText.setText(`${herramientas}%`);
      this.muteBtnText.setText(gameAudio.isMuted() ? "MUTE" : "SON");
    }
    layout(w, _h) {
      const compact = w < 900;
      const barH = compact ? 44 : 50;
      const topY = barH / 2;
      this.bgBar.clear();
      this.bgBar.fillStyle(2299404, 0.9);
      this.bgBar.fillRect(0, 0, w, barH);
      this.bgBar.lineStyle(2, 13146962, 0.9);
      this.bgBar.lineBetween(0, barH, w, barH);
      const iconSize = compact ? 24 : 28;
      this.barMaxW = compact ? 58 : 82;
      const stepX = compact ? 132 : 168;
      const startX = compact ? 56 : 24;
      const placeMeter = (idx, icon, bg, fill, txt) => {
        const bx = startX + idx * stepX;
        icon.setPosition(bx + iconSize / 2, topY);
        icon.setDisplaySize(iconSize, iconSize);
        bg.setPosition(bx + iconSize + 6, topY);
        bg.setSize(this.barMaxW, 12);
        fill.setPosition(bx + iconSize + 7, topY);
        txt.setPosition(bx + iconSize + this.barMaxW + 11, topY);
        txt.setFontSize(compact ? "11px" : "12px");
      };
      placeMeter(0, this.vidaIcon, this.vidaBarBg, this.vidaBarFill, this.vidaText);
      placeMeter(1, this.comidaIcon, this.comidaBarBg, this.comidaBarFill, this.comidaText);
      placeMeter(2, this.herrIcon, this.herrBarBg, this.herrBarFill, this.herrText);
      const muteX = w - 32;
      this.muteBtnBg.setPosition(muteX, topY);
      this.muteBtnText.setPosition(muteX, topY);
      let rightEdge = muteX - 30;
      if (this.backBtnBg && this.backBtnText) {
        const backX = rightEdge - 42;
        this.backBtnBg.setPosition(backX, topY);
        this.backBtnText.setPosition(backX, topY);
        rightEdge = backX - 46;
      }
      const metersEndX = startX + 3 * stepX;
      const showObj = this.objText.text.length > 0;
      this.objBg.setVisible(showObj);
      this.objText.setVisible(showObj);
      if (showObj) {
        const pillW = Math.max(150, this.objText.width + 24);
        this.objBg.setSize(pillW, 28);
        if (rightEdge - metersEndX >= pillW + 12) {
          const cx = (metersEndX + rightEdge) / 2;
          this.objBg.setPosition(cx, topY);
          this.objText.setPosition(cx, topY);
        } else {
          this.objBg.setPosition(w / 2, barH + 20);
          this.objText.setPosition(w / 2, barH + 20);
        }
      }
      this.refreshValues();
    }
    destroy() {
      this.container.destroy(true);
    }
  };

  // src/scenes/MapScene.ts
  var MapScene = class extends import_phaser4.default.Scene {
    mapImg;
    routeGfx;
    hud;
    mapLeft = 0;
    mapTop = 0;
    mapW = 1280;
    mapH = 720;
    nodeVisuals = [];
    // Party leader + followers
    leader;
    follower1;
    follower2;
    partyShadow;
    trailHistory = [];
    // Waypoint auto-walk queue
    targetQueue = [];
    pendingEnterNode = null;
    activeNearNode = null;
    // Bottom action banner (no trivia, pure level entry!)
    bannerContainer;
    bannerPortrait;
    bannerTitle;
    bannerGoal;
    bannerBtnBg;
    bannerBtnText;
    creditFooter;
    // Input
    cursors;
    wasd;
    spaceKey;
    enterKey;
    animTime = 0;
    stepSoundTimer = 0;
    _entering = false;
    onResizeBound;
    constructor() {
      super("MapScene");
    }
    init() {
      this._entering = false;
      this.nodeVisuals = [];
      this.targetQueue = [];
      this.pendingEnterNode = null;
      this.activeNearNode = null;
      this.trailHistory = [];
      this.animTime = 0;
    }
    create() {
      if (window.game) {
        window.game.state.screen = "map";
        window.game.state.level = 0;
        window.game.state.score = campaign.score;
        window.game.state.lives = campaign.resources.vida;
        window.game.state.completedLevels = [...campaign.completedLevels];
        window.game.state.resources = { ...campaign.resources };
      }
      const w = this.scale.width;
      const h = this.scale.height;
      this.cameras.main.setBackgroundColor(2759954);
      this.mapImg = this.add.image(w / 2, h / 2, "mapa_san_luis").setOrigin(0.5);
      this.routeGfx = this.add.graphics().setDepth(5);
      this.mapImg.setInteractive();
      this.mapImg.on("pointerdown", (pointer) => {
        if (pointer.y < 54) return;
        gameAudio.unlockAndStartBgm();
        const nx = import_phaser4.default.Math.Clamp((pointer.x - this.mapLeft) / Math.max(1, this.mapW), 0.05, 0.95);
        const ny = import_phaser4.default.Math.Clamp((pointer.y - this.mapTop) / Math.max(1, this.mapH), 0.08, 0.92);
        this.targetQueue = [{ x: nx, y: ny }];
        this.pendingEnterNode = null;
        gameAudio.playSfx("step", { volume: 0.35 });
      });
      for (const info of MAP_NODES) {
        const unlocked = isLevelUnlocked(info.id);
        const completed = campaign.completedLevels.includes(info.id);
        const ring = this.add.circle(0, 0, info.id === 6 ? 26 : 20, unlocked ? 16766826 : 6048314, unlocked ? 0.32 : 0.25).setStrokeStyle(3, completed ? 6022013 : unlocked ? 16766826 : 9402980).setDepth(12);
        const iconKey = completed ? "ui_flag" : info.id === 6 ? "ui_cross" : "ui_pin";
        const badge = this.add.image(0, 0, iconKey).setDepth(15).setDisplaySize(26, 26);
        if (!unlocked) badge.setAlpha(0.45);
        const labelBg = this.add.rectangle(0, 0, 120, 22, 2364939, 0.88).setStrokeStyle(1.5, completed ? 6022013 : unlocked ? 14725724 : 7232329).setDepth(16);
        const label = this.add.text(0, 0, info.shortName, {
          fontFamily: "Silkscreen, monospace",
          fontSize: "10px",
          color: completed ? "#a8ffb8" : unlocked ? "#ffe7a6" : "#a89886"
        }).setOrigin(0.5).setDepth(17);
        const statusIcon = this.add.text(0, 0, completed ? "\u2713" : unlocked ? "\u2605" : "\u{1F512}", {
          fontFamily: "VarelaRound, sans-serif",
          fontSize: "12px",
          color: completed ? "#6bff8a" : "#ffdf6b",
          stroke: "#1a0f06",
          strokeThickness: 3
        }).setOrigin(0.5).setDepth(18);
        const hitZone = this.add.circle(0, 0, 32, 16777215, 1e-3).setDepth(25).setInteractive({ useHandCursor: true });
        hitZone.on("pointerdown", (p) => {
          p.event?.stopPropagation();
          gameAudio.unlockAndStartBgm();
          this.walkToNode(info.id);
        });
        this.nodeVisuals.push({ info, ring, badge, labelBg, label, statusIcon, hitZone });
      }
      this.partyShadow = this.add.ellipse(0, 0, 36, 12, 0, 0.35).setDepth(28);
      this.follower2 = this.add.image(0, 0, "mateo_idle").setOrigin(0.5, 1).setDepth(29);
      this.follower1 = this.add.image(0, 0, "joaquin_idle").setOrigin(0.5, 1).setDepth(30);
      this.leader = this.add.image(0, 0, "clemente_idle").setOrigin(0.5, 1).setDepth(32);
      for (let i = 0; i < 24; i++) {
        this.trailHistory.push({ nx: campaign.partyNormX, ny: campaign.partyNormY });
      }
      this.createActionBanner();
      this.creditFooter = this.add.text(0, 0, "Creado por John Charcos", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "11px",
        color: "#ffdf8c",
        backgroundColor: "#24160bcc",
        padding: { x: 8, y: 4 }
      }).setOrigin(1, 1).setDepth(45);
      const doneCount = campaign.completedLevels.length;
      const objStr = doneCount >= 5 ? "\xA1META DESBLOQUEADA: CM. SAN LUIS!" : `Hitos: ${doneCount}/5 \xB7 Camina al siguiente hito`;
      this.hud = new HudOverlay(this, { objectiveLabel: objStr });
      if (this.input.keyboard) {
        this.cursors = this.input.keyboard.createCursorKeys();
        this.wasd = {
          W: this.input.keyboard.addKey(import_phaser4.default.Input.Keyboard.KeyCodes.W),
          A: this.input.keyboard.addKey(import_phaser4.default.Input.Keyboard.KeyCodes.A),
          S: this.input.keyboard.addKey(import_phaser4.default.Input.Keyboard.KeyCodes.S),
          D: this.input.keyboard.addKey(import_phaser4.default.Input.Keyboard.KeyCodes.D)
        };
        this.spaceKey = this.input.keyboard.addKey(import_phaser4.default.Input.Keyboard.KeyCodes.SPACE);
        this.enterKey = this.input.keyboard.addKey(import_phaser4.default.Input.Keyboard.KeyCodes.ENTER);
      }
      this.layout(w, h);
      this.updatePartyVisuals(false, 1);
      this.checkNearMilestone();
      this.onResizeBound = () => this.layout(this.scale.width, this.scale.height);
      this.scale.on("resize", this.onResizeBound);
      this.events.once("shutdown", () => {
        if (this.onResizeBound) this.scale.off("resize", this.onResizeBound);
        this.hud.destroy();
      });
    }
    createActionBanner() {
      this.bannerContainer = this.add.container(0, 0).setDepth(60);
      const bg = this.add.rectangle(0, 0, 560, 74, 2759182, 0.94).setStrokeStyle(3, 14199640);
      this.bannerPortrait = this.add.image(-238, 0, "portrait_mateo").setDisplaySize(56, 56);
      this.bannerTitle = this.add.text(-196, -16, "1. BUENOS AIRES", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "14px",
        color: "#ffdf8c"
      }).setOrigin(0, 0.5);
      this.bannerGoal = this.add.text(-196, 12, "", {
        fontFamily: "VarelaRound, sans-serif",
        fontSize: "13px",
        color: "#f2e4cc",
        wordWrap: { width: 320 }
      }).setOrigin(0, 0.5);
      this.bannerBtnBg = this.add.rectangle(206, 0, 124, 46, 10177823).setStrokeStyle(2.5, 16766840).setInteractive({ useHandCursor: true });
      this.bannerBtnText = this.add.text(206, 0, "\xA1ENTRAR!", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "14px",
        color: "#fff8e6"
      }).setOrigin(0.5);
      this.bannerBtnBg.on("pointerdown", (p) => {
        p.event?.stopPropagation();
        if (this.activeNearNode && isLevelUnlocked(this.activeNearNode.id)) {
          this.enterMilestone(this.activeNearNode.id);
        }
      });
      this.bannerContainer.add([
        bg,
        this.bannerPortrait,
        this.bannerTitle,
        this.bannerGoal,
        this.bannerBtnBg,
        this.bannerBtnText
      ]);
      this.bannerContainer.setVisible(false);
    }
    normToScreen(nx, ny) {
      return {
        x: this.mapLeft + nx * this.mapW,
        y: this.mapTop + ny * this.mapH
      };
    }
    layout(w, h) {
      const topPad = w < 900 ? 46 : 52;
      const availH = Math.max(200, h - topPad);
      const mapAspect = 1920 / 1252;
      const viewAspect = w / availH;
      if (viewAspect > mapAspect) {
        this.mapH = availH;
        this.mapW = availH * mapAspect;
      } else {
        this.mapW = w;
        this.mapH = w / mapAspect;
      }
      const cx = w / 2;
      const cy = topPad + availH / 2;
      this.mapLeft = cx - this.mapW / 2;
      this.mapTop = cy - this.mapH / 2;
      this.mapImg.setPosition(cx, cy).setDisplaySize(this.mapW, this.mapH);
      this.routeGfx.clear();
      const segKeys = ["1-2", "2-3", "3-4", "4-5", "5-6"];
      for (let i = 0; i < segKeys.length; i++) {
        const pts = ROUTE_SEGMENTS[segKeys[i]];
        const done = campaign.completedLevels.includes(i + 1);
        this.routeGfx.lineStyle(done ? 4 : 2.5, done ? 6480765 : 16766826, done ? 0.85 : 0.45);
        for (let j = 0; j < pts.length - 1; j++) {
          const a = this.normToScreen(pts[j].x, pts[j].y);
          const b = this.normToScreen(pts[j + 1].x, pts[j + 1].y);
          this.routeGfx.lineBetween(a.x, a.y, b.x, b.y);
        }
      }
      const compact = w < 900;
      for (const nv of this.nodeVisuals) {
        const pos = this.normToScreen(nv.info.normX, nv.info.normY);
        nv.ring.setPosition(pos.x, pos.y);
        nv.badge.setPosition(pos.x, pos.y - 6).setDisplaySize(compact ? 22 : 28, compact ? 22 : 28);
        nv.statusIcon.setPosition(pos.x + 14, pos.y - 16);
        nv.hitZone.setPosition(pos.x, pos.y);
        const lblW = Math.max(78, nv.label.width + 14);
        nv.labelBg.setPosition(pos.x, pos.y + 22).setSize(lblW, 20);
        nv.label.setPosition(pos.x, pos.y + 22);
      }
      const charH = import_phaser4.default.Math.Clamp(this.mapH * 0.088, 34, 54);
      this.leader.setScale(charH / Math.max(1, this.leader.height));
      this.follower1.setScale(charH * 0.88 / Math.max(1, this.follower1.height));
      this.follower2.setScale(charH * 0.82 / Math.max(1, this.follower2.height));
      const bannerScale = Math.min(1, (w - 24) / 580, h < 440 ? 0.78 : 1);
      this.bannerContainer.setPosition(w / 2, h - (h < 440 ? 34 : 46)).setScale(bannerScale);
      this.creditFooter.setPosition(w - 10, h - 8);
      this.hud.layout(w, h);
      this.updatePartyVisuals(false, 1);
    }
    walkToNode(targetId) {
      const dest = getNodeById(targetId);
      let nearestId = 1;
      let bestD = Infinity;
      for (const n of MAP_NODES) {
        const d = Math.hypot(n.normX - campaign.partyNormX, n.normY - campaign.partyNormY);
        if (d < bestD) {
          bestD = d;
          nearestId = n.id;
        }
      }
      const queue = [];
      if (nearestId === targetId && bestD < 0.06) {
        if (isLevelUnlocked(targetId)) {
          this.enterMilestone(targetId);
          return;
        }
      }
      if (nearestId < targetId) {
        for (let id = nearestId; id < targetId; id++) {
          const seg = ROUTE_SEGMENTS[`${id}-${id + 1}`];
          if (seg) {
            for (let i = 1; i < seg.length; i++) queue.push({ ...seg[i] });
          }
        }
      } else if (nearestId > targetId) {
        for (let id = nearestId; id > targetId; id--) {
          const seg = ROUTE_SEGMENTS[`${id - 1}-${id}`];
          if (seg) {
            for (let i = seg.length - 2; i >= 0; i--) queue.push({ ...seg[i] });
          }
        }
      } else {
        queue.push({ x: dest.normX, y: dest.normY });
      }
      this.targetQueue = queue;
      this.pendingEnterNode = isLevelUnlocked(targetId) ? targetId : null;
      gameAudio.playSfx("ui");
    }
    enterMilestone(id) {
      if (this._entering) return;
      if (!isLevelUnlocked(id)) return;
      this._entering = true;
      gameAudio.playSfx("ui");
      const node = getNodeById(id);
      campaign.partyNormX = node.normX;
      campaign.partyNormY = node.normY;
      campaign.currentNode = id;
      if (id === 6) {
        this.scene.start("SanLuisFinaleScene");
      } else {
        this.scene.start("LevelScene", { levelId: id });
      }
    }
    checkNearMilestone() {
      let found = null;
      let bestD = 0.065;
      for (const n of MAP_NODES) {
        const d = Math.hypot(n.normX - campaign.partyNormX, n.normY - campaign.partyNormY);
        if (d < bestD) {
          bestD = d;
          found = n;
        }
      }
      this.activeNearNode = found;
      if (found) {
        const unlocked = isLevelUnlocked(found.id);
        const completed = campaign.completedLevels.includes(found.id);
        this.bannerContainer.setVisible(true);
        this.bannerPortrait.setTexture(found.portraitKey);
        this.bannerTitle.setText(found.name);
        if (unlocked) {
          this.bannerGoal.setText(found.goalText);
          this.bannerBtnBg.setFillStyle(found.id === 6 ? 2980414 : 10177823);
          this.bannerBtnText.setText(found.id === 6 ? "\xA1CELEBRAR!" : completed ? "REJUGAR" : "\xA1ENTRAR!");
        } else {
          const prev = found.id === 6 ? "los 5 hitos" : getNodeById(found.id - 1).shortName;
          this.bannerGoal.setText(`Completa primero ${prev} para desbloquear este lugar.`);
          this.bannerBtnBg.setFillStyle(4865331);
          this.bannerBtnText.setText("BLOQUEADO");
        }
      } else {
        this.bannerContainer.setVisible(false);
      }
    }
    updatePartyVisuals(moving, dirX) {
      const pos = this.normToScreen(campaign.partyNormX, campaign.partyNormY);
      const frame = moving ? Math.floor(this.animTime * 7) % 2 : -1;
      this.partyShadow.setPosition(pos.x, pos.y + 2);
      this.leader.setPosition(pos.x, pos.y + 4);
      this.leader.setTexture(frame === -1 ? "clemente_idle" : frame === 0 ? "clemente_walk1" : "clemente_walk2");
      if (dirX !== 0) this.leader.setFlipX(dirX < 0);
      const f1Pt = this.trailHistory[Math.min(10, this.trailHistory.length - 1)] || { nx: campaign.partyNormX, ny: campaign.partyNormY };
      const f2Pt = this.trailHistory[Math.min(20, this.trailHistory.length - 1)] || { nx: campaign.partyNormX, ny: campaign.partyNormY };
      const p1 = this.normToScreen(f1Pt.nx, f1Pt.ny);
      const p2 = this.normToScreen(f2Pt.nx, f2Pt.ny);
      this.follower1.setPosition(p1.x - 14, p1.y + 2);
      this.follower1.setTexture(frame === -1 ? "joaquin_idle" : frame === 0 ? "joaquin_walk1" : "joaquin_walk2");
      if (dirX !== 0) this.follower1.setFlipX(dirX < 0);
      this.follower2.setPosition(p2.x - 28, p2.y + 4);
      this.follower2.setTexture(frame === -1 ? "mateo_idle" : frame === 0 ? "mateo_idle" : "mateo_walk2");
      if (dirX !== 0) this.follower2.setFlipX(dirX < 0);
      if (window.game) {
        window.game.state.player = { x: Math.round(pos.x), y: Math.round(pos.y) };
      }
    }
    update(_time, delta) {
      const dt = Math.min(delta, 50) / 1e3;
      this.animTime += dt;
      for (const nv of this.nodeVisuals) {
        const unlocked = isLevelUnlocked(nv.info.id);
        const completed = campaign.completedLevels.includes(nv.info.id);
        if (unlocked && !completed) {
          const pulse = 1 + Math.sin(this.animTime * 4.5) * 0.16;
          nv.ring.setScale(pulse);
        } else {
          nv.ring.setScale(1);
        }
      }
      let kx = 0;
      let ky = 0;
      if (this.cursors?.left.isDown || this.wasd?.A.isDown) kx -= 1;
      if (this.cursors?.right.isDown || this.wasd?.D.isDown) kx += 1;
      if (this.cursors?.up.isDown || this.wasd?.W.isDown) ky -= 1;
      if (this.cursors?.down.isDown || this.wasd?.S.isDown) ky += 1;
      let moving = false;
      let dirX = 0;
      const speed = 0.22;
      if (kx !== 0 || ky !== 0) {
        this.targetQueue = [];
        this.pendingEnterNode = null;
        const len = Math.hypot(kx, ky);
        campaign.partyNormX = import_phaser4.default.Math.Clamp(campaign.partyNormX + kx / len * speed * dt, 0.05, 0.95);
        campaign.partyNormY = import_phaser4.default.Math.Clamp(campaign.partyNormY + ky / len * speed * dt, 0.08, 0.92);
        moving = true;
        dirX = kx;
      } else if (this.targetQueue.length > 0) {
        const next = this.targetQueue[0];
        const dx = next.x - campaign.partyNormX;
        const dy = next.y - campaign.partyNormY;
        const dist = Math.hypot(dx, dy);
        if (dist <= speed * dt * 1.15) {
          campaign.partyNormX = next.x;
          campaign.partyNormY = next.y;
          this.targetQueue.shift();
          if (this.targetQueue.length === 0 && this.pendingEnterNode) {
            const id = this.pendingEnterNode;
            this.pendingEnterNode = null;
            this.checkNearMilestone();
            if (isLevelUnlocked(id)) {
              this.enterMilestone(id);
              return;
            }
          }
        } else {
          campaign.partyNormX += dx / dist * speed * dt;
          campaign.partyNormY += dy / dist * speed * dt;
          moving = true;
          dirX = dx;
        }
      }
      if (moving) {
        this.trailHistory.unshift({ nx: campaign.partyNormX, ny: campaign.partyNormY });
        if (this.trailHistory.length > 26) this.trailHistory.pop();
        this.stepSoundTimer -= dt;
        if (this.stepSoundTimer <= 0) {
          this.stepSoundTimer = 0.28;
          gameAudio.playSfx("step", { volume: 0.28, jitter: 0.12 });
        }
      }
      this.updatePartyVisuals(moving, dirX);
      this.checkNearMilestone();
      if ((import_phaser4.default.Input.Keyboard.JustDown(this.spaceKey) || import_phaser4.default.Input.Keyboard.JustDown(this.enterKey)) && this.activeNearNode && isLevelUnlocked(this.activeNearNode.id)) {
        this.enterMilestone(this.activeNearNode.id);
      }
    }
  };

  // src/scenes/LevelScene.ts
  var import_phaser5 = __toESM(require_phaser_global_shim());
  var LevelScene = class extends import_phaser5.default.Scene {
    levelId = 1;
    hud;
    worldW = 1280;
    groundY = 560;
    bgImage;
    groundStrip;
    weatherGfx;
    // Player state
    player;
    playerShadow;
    px = 140;
    py = 560;
    vx = 0;
    vy = 0;
    onGround = true;
    facing = 1;
    invulnTimer = 0;
    actionTimer = 0;
    animTimer = 0;
    stepTimer = 0;
    // Level-specific entities & progress
    pickups = [];
    obstacles = [];
    platforms = [];
    bridgePlanks = [];
    npcClemente;
    npcJoaquin;
    npcMercedes;
    carryIndicator;
    carryIcon;
    carryCountText;
    goalFlag;
    progress = 0;
    targetProgress = 10;
    carriedCount = 0;
    timeLeft = 45;
    spawnTimer = 0;
    hazardTimer = 0;
    lastSafeX = 120;
    lastSafeY = 500;
    bridgeCrossing = false;
    // Weather particles
    weatherDrops = [];
    lightningAlpha = 0;
    // Level 3 animated waterfall (Río Dormilón)
    waterfallGfx;
    waterfallStreaks = [];
    waterfallMist = [];
    waterfallRipples = [];
    // State overlays
    finished = false;
    failed = false;
    introBanner;
    endOverlay;
    // Input
    cursors;
    wasd;
    spaceKey;
    touchLeft = false;
    touchRight = false;
    touchJumpJust = false;
    touchActionJust = false;
    touchContainer;
    onResizeBound;
    constructor() {
      super("LevelScene");
    }
    init(data) {
      this.levelId = data?.levelId || 1;
      this.finished = false;
      this.failed = false;
      this.bridgeCrossing = false;
      this.progress = 0;
      this.carriedCount = 0;
      this.invulnTimer = 0;
      this.actionTimer = 0;
      this.animTimer = 0;
      this.stepTimer = 0;
      this.spawnTimer = 0.4;
      this.hazardTimer = 1.6;
      this.pickups = [];
      this.obstacles = [];
      this.platforms = [];
      this.bridgePlanks = [];
      this.weatherDrops = [];
      this.lightningAlpha = 0;
      this.waterfallGfx = void 0;
      this.waterfallStreaks = [];
      this.waterfallMist = [];
      this.waterfallRipples = [];
      this.touchLeft = false;
      this.touchRight = false;
      this.touchJumpJust = false;
      this.touchActionJust = false;
      this.npcClemente = void 0;
      this.npcJoaquin = void 0;
      this.npcMercedes = void 0;
      this.goalFlag = void 0;
      this.carryIndicator = void 0;
      this.endOverlay = void 0;
      if (campaign.resources.vida < 35) {
        campaign.resources.vida = 75;
      }
    }
    create() {
      const w = this.scale.width;
      const h = this.scale.height;
      this.groundY = Math.round(h * 0.8);
      this.worldW = this.levelId === 3 ? 2250 : this.levelId === 5 ? 2100 : Math.max(1280, w);
      if (window.game) {
        window.game.state.screen = "playing";
        window.game.state.level = this.levelId;
        window.game.state.score = campaign.score;
        window.game.state.lives = campaign.resources.vida;
      }
      const bgMap = {
        1: "bg_buenos_aires",
        2: "bg_la_tebaida",
        3: "bg_el_cruce",
        4: "bg_la_josefina",
        5: "bg_el_prodigio"
      };
      this.bgImage = this.add.image(this.worldW / 2, h / 2, bgMap[this.levelId] || "bg_buenos_aires").setOrigin(0.5).setDepth(0);
      if (this.levelId === 3) {
        this.layoutLevel3Background(w, h);
        this.waterfallGfx = this.add.graphics().setDepth(2).setScrollFactor(0.35, 1);
        this.initLevel3Waterfall();
      } else {
        const bgScale = Math.max(this.worldW / 2048, h / 1024);
        this.bgImage.setScale(bgScale);
      }
      this.groundStrip = this.add.graphics().setDepth(4);
      this.drawTerrainOverlay(h);
      this.weatherGfx = this.add.graphics().setDepth(200).setScrollFactor(0);
      this.initWeather(w, h);
      this.cameras.main.setBounds(0, 0, this.worldW, h);
      this.px = this.levelId === 4 ? 220 : 120;
      this.py = this.groundY;
      this.vx = 0;
      this.vy = 0;
      this.onGround = true;
      this.facing = 1;
      this.playerShadow = this.add.ellipse(this.px, this.py + 2, 46, 12, 0, 0.36).setDepth(18);
      this.player = this.add.image(this.px, this.py, this.getHeroIdleKey()).setOrigin(0.5, 1).setDepth(25);
      this.syncHeroScale();
      this.setupLevelContent(h);
      if (this.worldW > w) {
        this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
      }
      this.hud = new HudOverlay(this, {
        showBackToMap: true,
        onBackToMap: () => this.scene.start("MapScene"),
        objectiveLabel: this.getObjectiveString()
      });
      this.createTouchControls(w, h);
      this.createIntroBanner(w);
      if (this.input.keyboard) {
        this.cursors = this.input.keyboard.createCursorKeys();
        this.wasd = {
          W: this.input.keyboard.addKey(import_phaser5.default.Input.Keyboard.KeyCodes.W),
          A: this.input.keyboard.addKey(import_phaser5.default.Input.Keyboard.KeyCodes.A),
          S: this.input.keyboard.addKey(import_phaser5.default.Input.Keyboard.KeyCodes.S),
          D: this.input.keyboard.addKey(import_phaser5.default.Input.Keyboard.KeyCodes.D)
        };
        this.spaceKey = this.input.keyboard.addKey(import_phaser5.default.Input.Keyboard.KeyCodes.SPACE);
      }
      this.onResizeBound = () => this.handleResize(this.scale.width, this.scale.height);
      this.scale.on("resize", this.onResizeBound);
      this.events.once("shutdown", () => {
        if (this.onResizeBound) this.scale.off("resize", this.onResizeBound);
        this.hud.destroy();
      });
    }
    getHeroIdleKey() {
      if (this.levelId === 1 || this.levelId === 5) return "mateo_idle";
      if (this.levelId === 2 || this.levelId === 4) return "pedro_idle";
      return "joaquin_idle";
    }
    syncHeroScale() {
      const targetH = 82;
      const texH = Math.max(1, this.player.height);
      this.player.setScale(targetH / texH);
    }
    drawTerrainOverlay(h) {
      this.groundStrip.clear();
      if (this.levelId === 3) {
        this.groundStrip.fillStyle(1464946, 0.72);
        this.groundStrip.fillRect(190, this.groundY - 4, this.worldW - 380, h - this.groundY + 12);
        this.groundStrip.fillStyle(4929572, 0.92);
        this.groundStrip.fillRect(0, this.groundY - 12, 200, h - this.groundY + 20);
        this.groundStrip.fillRect(this.worldW - 200, this.groundY - 12, 200, h - this.groundY + 20);
        this.groundStrip.fillStyle(3828533, 0.95);
        this.groundStrip.fillRect(0, this.groundY - 16, 200, 10);
        this.groundStrip.fillRect(this.worldW - 200, this.groundY - 16, 200, 10);
      } else if (this.levelId === 4) {
        const riverLeft = Math.round(this.worldW * 0.54);
        const riverRight = Math.round(this.worldW * 0.87);
        this.groundStrip.fillStyle(5389093, 0.88);
        this.groundStrip.fillRect(0, this.groundY - 6, riverLeft, h - this.groundY + 14);
        this.groundStrip.fillStyle(4025910, 0.9);
        this.groundStrip.fillRect(0, this.groundY - 10, riverLeft, 8);
        this.groundStrip.fillStyle(1336706, 0.78);
        this.groundStrip.fillRect(riverLeft, this.groundY - 2, riverRight - riverLeft, h - this.groundY + 10);
        this.groundStrip.fillStyle(5389093, 0.88);
        this.groundStrip.fillRect(riverRight, this.groundY - 6, this.worldW - riverRight, h - this.groundY + 14);
        this.groundStrip.fillStyle(4025910, 0.9);
        this.groundStrip.fillRect(riverRight, this.groundY - 10, this.worldW - riverRight, 8);
      } else {
        const col = this.levelId === 5 ? 3878954 : 5651750;
        this.groundStrip.fillStyle(col, 0.72);
        this.groundStrip.fillRect(0, this.groundY - 4, this.worldW, h - this.groundY + 10);
        this.groundStrip.lineStyle(3, 2956817, 0.8);
        this.groundStrip.lineBetween(0, this.groundY - 4, this.worldW, this.groundY - 4);
      }
    }
    initWeather(w, h) {
      const count = this.levelId === 3 ? 90 : this.levelId === 1 ? 24 : this.levelId === 2 ? 42 : 0;
      for (let i = 0; i < count; i++) {
        this.weatherDrops.push({
          x: Math.random() * w,
          y: Math.random() * h,
          speed: this.levelId === 1 ? 28 + Math.random() * 22 : 420 + Math.random() * 220,
          len: this.levelId === 1 ? 90 + Math.random() * 120 : 16 + Math.random() * 14
        });
      }
    }
    setupLevelContent(_h) {
      if (this.levelId === 1) {
        this.targetProgress = 12;
        this.timeLeft = 45;
        for (let i = 0; i < 4; i++) {
          this.spawnBuenosAiresItem(240 + i * 220);
        }
      } else if (this.levelId === 2) {
        this.targetProgress = 8;
        this.timeLeft = 60;
        this.spawnTebaidaObstacle(420);
        this.spawnTebaidaObstacle(720);
        this.spawnTebaidaObstacle(1020);
      } else if (this.levelId === 3) {
        this.targetProgress = 100;
        this.timeLeft = 65;
        this.py = this.groundY - 14;
        this.lastSafeX = 110;
        this.lastSafeY = this.groundY - 14;
        const specs = [
          { x: 270, yOff: -6, kind: "stone", vx: 0, range: 0 },
          { x: 430, yOff: -12, kind: "floatlog", vx: 55, range: 60 },
          { x: 620, yOff: -4, kind: "stone", vx: 0, range: 0 },
          { x: 800, yOff: -14, kind: "floatlog", vx: -65, range: 70 },
          { x: 990, yOff: -8, kind: "stone", vx: 0, range: 0 },
          { x: 1170, yOff: -12, kind: "floatlog", vx: 70, range: 75 },
          { x: 1360, yOff: -6, kind: "stone", vx: 0, range: 0 },
          { x: 1540, yOff: -16, kind: "floatlog", vx: -72, range: 75 },
          { x: 1730, yOff: -8, kind: "stone", vx: 0, range: 0 },
          { x: 1910, yOff: -10, kind: "floatlog", vx: 60, range: 60 }
        ];
        for (const s of specs) {
          const key = s.kind === "stone" ? "boulder_rock" : "fallen_log";
          const sp = this.add.image(s.x, this.groundY + s.yOff, key).setOrigin(0.5, 0.35).setDepth(12);
          if (s.kind === "stone") {
            sp.setDisplaySize(96, 56);
          } else {
            sp.setDisplaySize(128, 44);
          }
          this.platforms.push({
            sprite: sp,
            x: s.x,
            y: this.groundY + s.yOff - 10,
            w: s.kind === "stone" ? 92 : 122,
            h: 28,
            kind: s.kind,
            vx: s.vx,
            minX: s.x - s.range,
            maxX: s.x + s.range
          });
        }
        this.goalFlag = this.add.image(this.worldW - 95, this.groundY - 14, "ui_flag").setOrigin(0.5, 1).setDisplaySize(54, 62).setDepth(16);
      } else if (this.levelId === 4) {
        this.targetProgress = 6;
        this.timeLeft = 65;
        this.npcClemente = this.add.image(68, this.groundY - 4, "clemente_staff").setOrigin(0.5, 1).setDepth(20);
        this.npcClemente.setScale(80 / Math.max(1, this.npcClemente.height));
        this.npcJoaquin = this.add.image(132, this.groundY - 4, "joaquin_idle").setOrigin(0.5, 1).setDepth(20);
        this.npcJoaquin.setScale(80 / Math.max(1, this.npcJoaquin.height));
        const riverLeft = Math.round(this.worldW * 0.54);
        this.add.text(riverLeft + 4, this.groundY - 72, "\u2B07 PUENTE", {
          fontFamily: "Silkscreen, monospace",
          fontSize: "12px",
          color: "#ffdf8c",
          stroke: "#1a0f06",
          strokeThickness: 3
        }).setOrigin(0.5).setDepth(22);
        this.createCarryIndicator("item_planks");
        this.spawnJosefinaPlank(290);
        this.spawnJosefinaPlank(440);
      } else if (this.levelId === 5) {
        this.targetProgress = 6;
        this.timeLeft = 75;
        this.npcMercedes = this.add.image(96, this.groundY - 2, "mercedes_brew").setOrigin(0.5, 1).setDepth(20);
        this.npcMercedes.setScale(84 / Math.max(1, this.npcMercedes.height));
        this.add.text(96, this.groundY - 96, "CAMPAMENTO\nDO\xD1A MERCEDES", {
          fontFamily: "Silkscreen, monospace",
          fontSize: "10px",
          color: "#a8ffb8",
          align: "center",
          stroke: "#1a0f06",
          strokeThickness: 3
        }).setOrigin(0.5).setDepth(22);
        this.createCarryIndicator("medicinal_plant");
        const herbXs = [520, 820, 1120, 1400, 1680, 1920];
        for (const hx of herbXs) {
          const halo = this.add.circle(hx, this.groundY - 24, 24, 9305968, 0.25).setDepth(14);
          const sp = this.add.image(hx, this.groundY - 2, "medicinal_plant").setOrigin(0.5, 1).setDisplaySize(54, 54).setDepth(16);
          this.pickups.push({
            sprite: sp,
            halo,
            kind: "herb",
            vx: 0,
            vy: 0,
            baseY: this.groundY - 2,
            life: 999,
            collected: false
          });
        }
        const batXs = [640, 1020, 1340, 1640, 1860];
        for (let i = 0; i < batXs.length; i++) {
          const sp = this.add.image(batXs[i], this.groundY - 125, "bat_cave").setDisplaySize(66, 48).setDepth(22);
          this.obstacles.push({
            sprite: sp,
            hp: 1,
            maxHp: 1,
            kind: "bat",
            vx: i % 2 === 0 ? -95 : 95,
            baseY: this.groundY - 115 - i % 2 * 35,
            phase: i * 1.4
          });
        }
      }
    }
    createCarryIndicator(iconKey) {
      this.carryIndicator = this.add.container(this.px, this.py - 96).setDepth(40).setVisible(false);
      const pill = this.add.rectangle(0, 0, 56, 26, 2364939, 0.9).setStrokeStyle(2, 16766826);
      this.carryIcon = this.add.image(-12, 0, iconKey).setDisplaySize(20, 20);
      this.carryCountText = this.add.text(12, 0, "x1", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "12px",
        color: "#ffdf8c"
      }).setOrigin(0.5);
      this.carryIndicator.add([pill, this.carryIcon, this.carryCountText]);
    }
    createIntroBanner(w) {
      const info = getNodeById(this.levelId);
      const isTouch = window.matchMedia?.("(pointer: coarse)").matches;
      const hint = isTouch ? info.controlsHintTouch : info.controlsHintDesktop;
      this.introBanner = this.add.container(w / 2, 108).setDepth(300).setScrollFactor(0, 0, true);
      const bg = this.add.rectangle(0, 0, Math.min(w - 32, 540), 74, 2364939, 0.92).setStrokeStyle(2.5, 14199640);
      const t1 = this.add.text(0, -16, `${info.name} \u2014 ${info.heroName}`, {
        fontFamily: "Silkscreen, monospace",
        fontSize: "13px",
        color: "#ffdf8c"
      }).setOrigin(0.5);
      const t2 = this.add.text(0, 6, info.goalText, {
        fontFamily: "VarelaRound, sans-serif",
        fontSize: "12px",
        color: "#f5e8d0",
        align: "center",
        wordWrap: { width: Math.min(w - 64, 500) }
      }).setOrigin(0.5);
      const t3 = this.add.text(0, 26, hint, {
        fontFamily: "Silkscreen, monospace",
        fontSize: "10px",
        color: "#c8d6a0"
      }).setOrigin(0.5);
      this.introBanner.add([bg, t1, t2, t3]);
      this.introBanner.setScrollFactor(0, 0, true);
      this.time.delayedCall(3400, () => {
        if (this.introBanner) {
          this.tweens.add({
            targets: this.introBanner,
            alpha: 0,
            duration: 450,
            onComplete: () => this.introBanner?.destroy()
          });
        }
      });
    }
    createTouchControls(w, h) {
      this.touchContainer = this.add.container(0, 0).setDepth(400);
      const makeBtn = (x, y, label, fill, onDown, onUp, iconKey) => {
        const bg = this.add.circle(x, y, 30, fill, 0.86).setStrokeStyle(3, 14199640).setInteractive({ useHandCursor: true }).setScrollFactor(0);
        let inner;
        if (iconKey) {
          inner = this.add.image(x, y, iconKey).setDisplaySize(30, 30).setScrollFactor(0);
        } else {
          inner = this.add.text(x, y, label, {
            fontFamily: "VarelaRound, sans-serif",
            fontSize: "24px",
            fontStyle: "bold",
            color: "#fff8e6"
          }).setOrigin(0.5).setScrollFactor(0);
        }
        bg.on("pointerdown", (p) => {
          p.event?.stopPropagation();
          bg.setScale(0.92);
          onDown();
        });
        const release = () => {
          bg.setScale(1);
          onUp?.();
        };
        bg.on("pointerup", release);
        bg.on("pointerout", release);
        this.touchContainer.add([bg, inner]);
        return { bg, inner };
      };
      const yPos = h - 46;
      makeBtn(48, yPos, "\u25C4", 3875859, () => {
        this.touchLeft = true;
      }, () => {
        this.touchLeft = false;
      });
      makeBtn(122, yPos, "\u25BA", 3875859, () => {
        this.touchRight = true;
      }, () => {
        this.touchRight = false;
      });
      if (this.levelId === 2) {
        makeBtn(w - 122, yPos, "\u25B2", 2973242, () => {
          this.touchJumpJust = true;
        });
        makeBtn(w - 48, yPos, "", 10175260, () => {
          this.touchActionJust = true;
        }, void 0, "ui_axe");
      } else {
        makeBtn(w - 52, yPos, "\u25B2", 2973242, () => {
          this.touchJumpJust = true;
          this.touchActionJust = true;
        });
      }
      this.touchContainer.setScrollFactor(0, 0, true);
    }
    handleResize(w, h) {
      this.hud.layout(w, h);
      this.touchContainer.destroy(true);
      this.createTouchControls(w, h);
      this.cameras.main.setBounds(0, 0, this.worldW, h);
      if (this.levelId === 3 && this.bgImage) {
        this.layoutLevel3Background(w, h);
      }
    }
    getObjectiveString() {
      const t = Math.max(0, Math.ceil(this.timeLeft));
      if (this.levelId === 1) return `Provisiones: ${this.progress}/${this.targetProgress} \xB7 ${t}s`;
      if (this.levelId === 2) return `Derrumbe: ${this.progress}/${this.targetProgress}`;
      if (this.levelId === 3) {
        const pct = Math.min(100, Math.round(this.px / (this.worldW - 140) * 100));
        return `R\xEDo Dormil\xF3n: ${pct}%`;
      }
      if (this.levelId === 4) return `Puente Saman\xE1: ${this.progress}/${this.targetProgress}`;
      return `Plantas: ${this.progress}/${this.targetProgress} (Llevas: ${this.carriedCount})`;
    }
    spawnBuenosAiresItem(x) {
      const ix = x ?? import_phaser5.default.Math.Between(110, this.worldW - 110);
      const roll = Math.random();
      const kind = roll < 0.65 ? "food" : "tool";
      const key = kind === "food" ? Math.random() < 0.6 ? "item_sack" : "ui_food" : Math.random() < 0.5 ? "item_toolbox" : "item_satchel";
      const y = this.groundY - import_phaser5.default.Math.Between(14, 96);
      const halo = this.add.circle(ix, y - 16, 24, kind === "food" ? 16766826 : 7391231, 0.28).setDepth(14);
      const sp = this.add.image(ix, y, key).setOrigin(0.5, 1).setDisplaySize(44, 44).setDepth(16);
      this.pickups.push({
        sprite: sp,
        halo,
        kind,
        vx: 0,
        vy: 0,
        baseY: y,
        life: 9.5,
        collected: false
      });
    }
    spawnTebaidaObstacle(x) {
      const ox = x ?? import_phaser5.default.Math.Between(280, this.worldW - 120);
      const isLog = Math.random() < 0.55;
      const sp = this.add.image(ox, this.groundY, isLog ? "fallen_log" : "boulder_rock").setOrigin(0.5, 1).setDisplaySize(isLog ? 96 : 70, isLog ? 54 : 66).setDepth(17);
      const hpBar = this.add.rectangle(ox, this.groundY - 72, 48, 7, 6022013).setStrokeStyle(1, 1707782).setDepth(19);
      this.obstacles.push({
        sprite: sp,
        hp: 2,
        maxHp: 2,
        kind: isLog ? "log" : "rock",
        vx: 0,
        baseY: this.groundY,
        phase: 0,
        hpBar
      });
    }
    spawnJosefinaPlank(x) {
      const riverLeft = Math.round(this.worldW * 0.54);
      const px = x ?? import_phaser5.default.Math.Between(190, riverLeft - 60);
      const y = this.groundY - 8;
      const halo = this.add.circle(px, y - 14, 24, 16766826, 0.3).setDepth(14);
      const sp = this.add.image(px, y, "item_planks").setOrigin(0.5, 1).setDisplaySize(50, 42).setDepth(16);
      this.pickups.push({
        sprite: sp,
        halo,
        kind: "plank",
        vx: 0,
        vy: 0,
        baseY: y,
        life: 16,
        collected: false
      });
    }
    damagePlayer(amount, msg) {
      if (this.invulnTimer > 0 || this.finished || this.failed) return;
      this.invulnTimer = 1.1;
      campaign.resources.vida = clampResource(campaign.resources.vida - amount);
      this.hud.refreshValues();
      gameAudio.playSfx("hurt");
      this.cameras.main.shake(150, 8e-3);
      this.player.setTint(16733525).setTintMode(import_phaser5.default.TintModes.FILL);
      this.time.delayedCall(180, () => {
        if (this.player?.active) this.player.clearTint().setTintMode(import_phaser5.default.TintModes.MULTIPLY);
      });
      if (msg) this.spawnFloatingText(this.px, this.py - 88, msg, "#ff8e72");
      if (campaign.resources.vida <= 0) {
        this.showRetryOverlay("\xA1La expedici\xF3n necesita un respiro!");
      }
    }
    spawnFloatingText(x, y, text, color = "#ffdf8c") {
      const t = this.add.text(x, y, text, {
        fontFamily: "Silkscreen, monospace",
        fontSize: "13px",
        color,
        stroke: "#1a0f06",
        strokeThickness: 3
      }).setOrigin(0.5).setDepth(90);
      this.tweens.add({
        targets: t,
        y: y - 42,
        alpha: 0,
        duration: 850,
        onComplete: () => t.destroy()
      });
    }
    spawnBurst(x, y, color, count = 8) {
      for (let i = 0; i < count; i++) {
        const p = this.add.rectangle(x, y, 7, 7, color).setDepth(85);
        const ang = Math.PI * 2 * i / count + Math.random() * 0.4;
        const dist = 26 + Math.random() * 34;
        this.tweens.add({
          targets: p,
          x: x + Math.cos(ang) * dist,
          y: y + Math.sin(ang) * dist - 12,
          alpha: 0,
          scale: 0.2,
          duration: 420,
          onComplete: () => p.destroy()
        });
      }
    }
    forceComplete() {
      if (this.finished) return;
      this.completeLevel();
    }
    completeLevel() {
      if (this.finished) return;
      this.finished = true;
      gameAudio.playSfx("victory");
      campaign.resources.vida = clampResource(campaign.resources.vida + 15);
      campaign.resources.comida = clampResource(campaign.resources.comida + 10);
      campaign.resources.herramientas = clampResource(campaign.resources.herramientas + 10);
      markLevelComplete(this.levelId, 250 + Math.round(this.timeLeft) * 5);
      this.hud.refreshValues();
      if (window.game) {
        window.game.state.score = campaign.score;
        window.game.state.lives = campaign.resources.vida;
        window.game.state.completedLevels = [...campaign.completedLevels];
        window.game.state.resources = { ...campaign.resources };
      }
      const w = this.scale.width;
      const h = this.scale.height;
      const info = getNodeById(this.levelId);
      this.endOverlay = this.add.container(w / 2, h / 2).setDepth(600).setScrollFactor(0, 0, true);
      const panel = this.add.rectangle(0, 0, 440, 210, 2496267, 0.95).setStrokeStyle(3, 6480765);
      const title = this.add.text(0, -64, `\xA1${info.shortName.toUpperCase()} SUPERADO!`, {
        fontFamily: "Silkscreen, monospace",
        fontSize: "18px",
        color: "#8effa4",
        stroke: "#140b05",
        strokeThickness: 4
      }).setOrigin(0.5);
      const sub = this.add.text(0, -16, "La expedici\xF3n avanza hacia San Luis.\n+15 \xC1nimo \xB7 +10 Comida \xB7 +10 Herramientas", {
        fontFamily: "VarelaRound, sans-serif",
        fontSize: "15px",
        color: "#f5e8d0",
        align: "center"
      }).setOrigin(0.5);
      const btnBg = this.add.rectangle(0, 56, 230, 48, 2980414).setStrokeStyle(3, 11075512).setInteractive({ useHandCursor: true }).setScrollFactor(0);
      const btnTxt = this.add.text(0, 56, "VOLVER AL MAPA", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "14px",
        color: "#ffffff"
      }).setOrigin(0.5).setScrollFactor(0);
      btnBg.on("pointerdown", () => {
        gameAudio.playSfx("ui");
        this.scene.start("MapScene");
      });
      this.endOverlay.add([panel, title, sub, btnBg, btnTxt]);
      this.endOverlay.setScrollFactor(0, 0, true);
    }
    showRetryOverlay(reason) {
      if (this.failed || this.finished) return;
      this.failed = true;
      const w = this.scale.width;
      const h = this.scale.height;
      this.endOverlay = this.add.container(w / 2, h / 2).setDepth(600).setScrollFactor(0, 0, true);
      const panel = this.add.rectangle(0, 0, 420, 195, 2757645, 0.95).setStrokeStyle(3, 15233876);
      const title = this.add.text(0, -54, "\xA1CASI LO LOGRAS!", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "18px",
        color: "#ffb096"
      }).setOrigin(0.5);
      const sub = this.add.text(0, -14, reason, {
        fontFamily: "VarelaRound, sans-serif",
        fontSize: "15px",
        color: "#f5e8d0",
        align: "center"
      }).setOrigin(0.5);
      const retryBg = this.add.rectangle(-86, 52, 152, 44, 10177823).setStrokeStyle(2.5, 16766840).setInteractive({ useHandCursor: true }).setScrollFactor(0);
      const retryTxt = this.add.text(-86, 52, "REINTENTAR", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "13px",
        color: "#ffffff"
      }).setOrigin(0.5).setScrollFactor(0);
      retryBg.on("pointerdown", () => {
        campaign.resources.vida = 80;
        gameAudio.playSfx("ui");
        this.scene.restart({ levelId: this.levelId });
      });
      const mapBg = this.add.rectangle(86, 52, 140, 44, 4862236).setStrokeStyle(2.5, 13146962).setInteractive({ useHandCursor: true }).setScrollFactor(0);
      const mapTxt = this.add.text(86, 52, "IR AL MAPA", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "13px",
        color: "#fff3d4"
      }).setOrigin(0.5).setScrollFactor(0);
      mapBg.on("pointerdown", () => {
        campaign.resources.vida = 75;
        gameAudio.playSfx("ui");
        this.scene.start("MapScene");
      });
      this.endOverlay.add([panel, title, sub, retryBg, retryTxt, mapBg, mapTxt]);
      this.endOverlay.setScrollFactor(0, 0, true);
    }
    performAxeSwing() {
      if (this.actionTimer > 0) return;
      this.actionTimer = 0.28;
      gameAudio.playSfx("chop");
      this.player.setTexture("pedro_axe");
      this.syncHeroScale();
      const hitX = this.px + this.facing * 52;
      let hitAny = false;
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const ob = this.obstacles[i];
        if (ob.kind !== "log" && ob.kind !== "rock") continue;
        if (Math.abs(ob.sprite.x - hitX) < 76) {
          hitAny = true;
          ob.hp -= 1;
          this.spawnBurst(ob.sprite.x, ob.sprite.y - 26, ob.kind === "log" ? 12088892 : 10265512, 7);
          this.cameras.main.shake(90, 5e-3);
          if (ob.hpBar) ob.hpBar.width = Math.max(0, 48 * (ob.hp / ob.maxHp));
          if (ob.hp <= 0) {
            ob.sprite.destroy();
            ob.hpBar?.destroy();
            this.obstacles.splice(i, 1);
            this.progress += 1;
            campaign.score += 40;
            this.spawnFloatingText(hitX, this.py - 84, `\xA1DESPEJADO! ${this.progress}/${this.targetProgress}`, "#8effa4");
            if (this.progress >= this.targetProgress) {
              this.completeLevel();
              return;
            }
          }
          break;
        }
      }
      if (!hitAny) {
        this.spawnBurst(hitX, this.py - 36, 16770208, 4);
      }
    }
    placeBridgePlank() {
      if (this.carriedCount <= 0) return;
      this.carriedCount -= 1;
      this.progress += 1;
      this.actionTimer = 0.35;
      gameAudio.playSfx("build");
      this.player.setTexture("pedro_hammer");
      this.syncHeroScale();
      const riverLeft = Math.round(this.worldW * 0.54);
      const riverRight = Math.round(this.worldW * 0.87);
      const segW = (riverRight - riverLeft) / this.targetProgress;
      const bx = riverLeft + (this.progress - 0.5) * segW;
      const plank = this.add.image(bx, this.groundY - 4, "item_planks").setOrigin(0.5, 0.5).setDisplaySize(segW + 10, 22).setDepth(15);
      this.bridgePlanks.push(plank);
      this.spawnBurst(bx, this.groundY - 12, 15250769, 8);
      this.spawnFloatingText(bx, this.groundY - 56, `Puente ${this.progress}/${this.targetProgress}`, "#ffdf8c");
      if (this.progress >= this.targetProgress) {
        this.bridgeCrossing = true;
        this.spawnFloatingText(riverLeft + 90, this.groundY - 96, "\xA1PUENTE LISTO! \xA1CRUZAMOS!", "#8effa4");
      }
    }
    update(_time, delta) {
      const dt = Math.min(delta, 50) / 1e3;
      this.animTimer += dt;
      this.updateWeather(dt);
      if (this.levelId === 3) {
        this.updateLevel3Waterfall(dt);
      }
      if (this.finished || this.failed) {
        if (import_phaser5.default.Input.Keyboard.JustDown(this.spaceKey)) {
          if (this.finished) this.scene.start("MapScene");
          else this.scene.restart({ levelId: this.levelId });
        }
        return;
      }
      if (this.bridgeCrossing) {
        const targetX = this.worldW - 64;
        this.px += 195 * dt;
        if (this.npcClemente) this.npcClemente.x = Math.min(targetX - 88, this.npcClemente.x + 195 * dt);
        if (this.npcJoaquin) this.npcJoaquin.x = Math.min(targetX - 44, this.npcJoaquin.x + 195 * dt);
        const fr = Math.floor(this.animTimer * 8) % 2;
        this.player.setPosition(this.px, this.groundY).setFlipX(false).setTexture(fr === 0 ? "pedro_walk1" : "pedro_walk2");
        this.syncHeroScale();
        this.playerShadow.setPosition(this.px, this.groundY + 2);
        if (this.px >= targetX) {
          this.completeLevel();
        }
        return;
      }
      if (this.invulnTimer > 0) this.invulnTimer -= dt;
      if (this.actionTimer > 0) this.actionTimer -= dt;
      if (this.levelId === 1) {
        this.timeLeft -= dt;
        if (this.timeLeft <= 0) {
          this.showRetryOverlay("\xA1Se acab\xF3 el tiempo en la monta\xF1a!");
          return;
        }
      }
      const left = !!(this.cursors?.left.isDown || this.wasd?.A.isDown || this.touchLeft);
      const right = !!(this.cursors?.right.isDown || this.wasd?.D.isDown || this.touchRight);
      const jumpKey = import_phaser5.default.Input.Keyboard.JustDown(this.cursors.up) || import_phaser5.default.Input.Keyboard.JustDown(this.wasd.W) || this.levelId !== 2 && import_phaser5.default.Input.Keyboard.JustDown(this.spaceKey) || this.touchJumpJust;
      const actionKey = import_phaser5.default.Input.Keyboard.JustDown(this.spaceKey) || this.touchActionJust;
      this.touchJumpJust = false;
      this.touchActionJust = false;
      const moveSpeed = this.levelId === 1 ? 310 : this.levelId === 3 ? 255 : 270;
      if (left && !right) {
        this.vx = -moveSpeed;
        this.facing = -1;
      } else if (right && !left) {
        this.vx = moveSpeed;
        this.facing = 1;
      } else {
        this.vx *= 0.72;
        if (Math.abs(this.vx) < 8) this.vx = 0;
      }
      if (jumpKey && this.onGround) {
        this.vy = this.levelId === 3 ? -540 : -495;
        this.onGround = false;
        gameAudio.playSfx("jump", { volume: 0.5 });
      }
      if (this.levelId === 2 && actionKey) {
        this.performAxeSwing();
      }
      this.vy += 1280 * dt;
      this.px += this.vx * dt;
      this.py += this.vy * dt;
      if (this.levelId === 3) {
        this.updateLevel3Platforms(dt);
      } else if (this.levelId === 4) {
        const riverLeft = Math.round(this.worldW * 0.54);
        this.px = import_phaser5.default.Math.Clamp(this.px, 44, riverLeft - 8);
        if (this.py >= this.groundY) {
          this.py = this.groundY;
          this.vy = 0;
          this.onGround = true;
        }
        if (this.carriedCount > 0 && this.px >= riverLeft - 68) {
          this.placeBridgePlank();
        }
      } else {
        this.px = import_phaser5.default.Math.Clamp(this.px, 40, this.worldW - 40);
        if (this.py >= this.groundY) {
          this.py = this.groundY;
          this.vy = 0;
          this.onGround = true;
        }
      }
      if (this.levelId === 1) this.updateLevel1(dt);
      else if (this.levelId === 2) this.updateLevel2(dt);
      else if (this.levelId === 4) this.updateLevel4(dt);
      else if (this.levelId === 5) this.updateLevel5(dt);
      this.updateHeroSprite(dt);
      if (this.carryIndicator && this.carryCountText) {
        this.carryIndicator.setVisible(this.carriedCount > 0);
        this.carryIndicator.setPosition(this.px, this.py - 96);
        this.carryCountText.setText(`x${this.carriedCount}`);
      }
      this.hud.setObjective(this.getObjectiveString());
      if (window.game) {
        window.game.state.player = { x: Math.round(this.px), y: Math.round(this.py) };
        window.game.state.score = campaign.score;
        window.game.state.lives = campaign.resources.vida;
      }
    }
    updateHeroSprite(dt) {
      this.player.setPosition(this.px, this.py);
      this.player.setFlipX(this.facing < 0);
      this.playerShadow.setPosition(this.px, this.levelId === 3 ? this.py + 2 : this.groundY + 2);
      this.playerShadow.setAlpha(this.onGround ? 0.36 : 0.16);
      if (this.actionTimer > 0) return;
      const moving = Math.abs(this.vx) > 20;
      const fr = Math.floor(this.animTimer * 8) % 2;
      if (this.levelId === 1 || this.levelId === 5) {
        this.player.setTexture(moving ? fr === 0 ? "mateo_idle" : "mateo_walk2" : "mateo_idle");
      } else if (this.levelId === 2) {
        this.player.setTexture(moving ? fr === 0 ? "pedro_walk1" : "pedro_walk2" : "pedro_idle");
      } else if (this.levelId === 3) {
        this.player.setTexture(moving ? fr === 0 ? "joaquin_walk1" : "joaquin_walk2" : "joaquin_idle");
      } else if (this.levelId === 4) {
        if (this.carriedCount > 0) {
          this.player.setTexture("pedro_log");
        } else {
          this.player.setTexture(moving ? fr === 0 ? "pedro_walk1" : "pedro_walk2" : "pedro_idle");
        }
      }
      this.syncHeroScale();
      if (moving && this.onGround) {
        this.stepTimer -= dt;
        if (this.stepTimer <= 0) {
          this.stepTimer = 0.24;
          gameAudio.playSfx("step", { volume: 0.22, jitter: 0.12 });
        }
      }
    }
    updateLevel1(dt) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.pickups.length < 5) {
        this.spawnTimer = 1.15;
        this.spawnBuenosAiresItem();
      }
      this.hazardTimer -= dt;
      if (this.hazardTimer <= 0) {
        this.hazardTimer = 3.2;
        const fromRight = Math.random() < 0.5;
        const sp = this.add.image(fromRight ? this.worldW + 30 : -30, this.groundY, "boulder_rock").setOrigin(0.5, 1).setDisplaySize(46, 46).setDepth(20);
        this.obstacles.push({
          sprite: sp,
          hp: 1,
          maxHp: 1,
          kind: "rolling",
          vx: fromRight ? -210 : 210,
          baseY: this.groundY,
          phase: 0
        });
      }
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const p = this.pickups[i];
        p.life -= dt;
        p.sprite.y = p.baseY + Math.sin(this.animTimer * 5 + i) * 5;
        p.halo.setPosition(p.sprite.x, p.sprite.y - 18);
        if (Math.hypot(p.sprite.x - this.px, p.sprite.y - 18 - (this.py - 36)) < 54) {
          gameAudio.playSfx("pickup");
          this.spawnBurst(p.sprite.x, p.sprite.y - 20, 16766826, 7);
          if (p.kind === "food") campaign.resources.comida = clampResource(campaign.resources.comida + 4);
          else campaign.resources.herramientas = clampResource(campaign.resources.herramientas + 4);
          campaign.score += 30;
          this.progress += 1;
          this.hud.refreshValues();
          this.spawnFloatingText(p.sprite.x, p.sprite.y - 46, "+1 Provisi\xF3n");
          p.sprite.destroy();
          p.halo.destroy();
          this.pickups.splice(i, 1);
          if (this.progress >= this.targetProgress) {
            this.completeLevel();
            return;
          }
          continue;
        }
        if (p.life <= 0) {
          p.sprite.destroy();
          p.halo.destroy();
          this.pickups.splice(i, 1);
        }
      }
      this.updateRollingHazards(dt);
    }
    updateLevel2(dt) {
      const staticCount = this.obstacles.filter((o) => o.kind === "log" || o.kind === "rock").length;
      if (staticCount < 3 && this.progress + staticCount < this.targetProgress) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          this.spawnTimer = 0.8;
          this.spawnTebaidaObstacle();
        }
      }
      this.hazardTimer -= dt;
      if (this.hazardTimer <= 0) {
        this.hazardTimer = 2.6;
        const sp = this.add.image(this.worldW + 30, this.groundY, "boulder_rock").setOrigin(0.5, 1).setDisplaySize(52, 52).setDepth(21);
        this.obstacles.push({
          sprite: sp,
          hp: 1,
          maxHp: 1,
          kind: "rolling",
          vx: -235,
          baseY: this.groundY,
          phase: 0
        });
      }
      this.updateRollingHazards(dt);
    }
    updateRollingHazards(dt) {
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const ob = this.obstacles[i];
        if (ob.kind !== "rolling") continue;
        ob.sprite.x += ob.vx * dt;
        ob.sprite.rotation += ob.vx / 28 * dt;
        if (Math.hypot(ob.sprite.x - this.px, ob.sprite.y - 24 - (this.py - 32)) < 44) {
          this.damagePlayer(12, "\xA1Cuidado con la roca!");
          ob.sprite.destroy();
          this.obstacles.splice(i, 1);
          continue;
        }
        if (ob.sprite.x < -80 || ob.sprite.x > this.worldW + 80) {
          ob.sprite.destroy();
          this.obstacles.splice(i, 1);
        }
      }
    }
    updateLevel3Platforms(dt) {
      this.px = import_phaser5.default.Math.Clamp(this.px, 34, this.worldW - 40);
      this.onGround = false;
      const bankY = this.groundY - 14;
      if ((this.px <= 198 || this.px >= this.worldW - 198) && this.py >= bankY && this.vy >= 0) {
        this.py = bankY;
        this.vy = 0;
        this.onGround = true;
        this.lastSafeX = this.px;
        this.lastSafeY = bankY;
      }
      for (const pl of this.platforms) {
        if (pl.kind === "floatlog") {
          pl.x += pl.vx * dt;
          if (pl.x < pl.minX) {
            pl.x = pl.minX;
            pl.vx = Math.abs(pl.vx);
          }
          if (pl.x > pl.maxX) {
            pl.x = pl.maxX;
            pl.vx = -Math.abs(pl.vx);
          }
          pl.sprite.x = pl.x;
        }
        const halfW = pl.w / 2 + 10;
        if (this.vy >= 0 && this.px >= pl.x - halfW && this.px <= pl.x + halfW && this.py >= pl.y - 12 && this.py <= pl.y + 22) {
          this.py = pl.y;
          this.vy = 0;
          this.onGround = true;
          if (pl.kind === "floatlog") {
            this.px += (pl.vx - 18) * dt;
          } else {
            this.lastSafeX = pl.x;
            this.lastSafeY = pl.y;
          }
        }
      }
      if (!this.onGround) {
        this.px -= 22 * dt;
      }
      if (this.py > this.groundY + 56) {
        gameAudio.playSfx("splash");
        this.spawnBurst(this.px, this.groundY + 6, 8118527, 10);
        this.damagePlayer(12, "\xA1Al agua!");
        this.px = this.lastSafeX;
        this.py = this.lastSafeY - 12;
        this.vy = 0;
      }
      if (this.px >= this.worldW - 140 && this.onGround) {
        this.completeLevel();
      }
    }
    updateLevel4(dt) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.pickups.length < 3) {
        this.spawnTimer = 1.6;
        this.spawnJosefinaPlank();
      }
      this.hazardTimer -= dt;
      if (this.hazardTimer <= 0) {
        this.hazardTimer = 3.6;
        const riverLeft = Math.round(this.worldW * 0.54);
        const sp = this.add.image(riverLeft + 20, this.groundY, "boulder_rock").setOrigin(0.5, 1).setDisplaySize(44, 44).setDepth(20);
        this.obstacles.push({
          sprite: sp,
          hp: 1,
          maxHp: 1,
          kind: "rolling",
          vx: -190,
          baseY: this.groundY,
          phase: 0
        });
      }
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const p = this.pickups[i];
        p.sprite.y = p.baseY + Math.sin(this.animTimer * 4.5 + i) * 4;
        p.halo.setPosition(p.sprite.x, p.sprite.y - 14);
        if (this.carriedCount < 2 && Math.hypot(p.sprite.x - this.px, p.sprite.y - 14 - (this.py - 32)) < 54) {
          this.carriedCount += 1;
          gameAudio.playSfx("pickup");
          this.spawnBurst(p.sprite.x, p.sprite.y - 16, 16766826, 6);
          this.spawnFloatingText(p.sprite.x, p.sprite.y - 46, "\xA1Tabla! Ll\xE9vala al puente");
          p.sprite.destroy();
          p.halo.destroy();
          this.pickups.splice(i, 1);
        }
      }
      this.updateRollingHazards(dt);
    }
    updateLevel5(dt) {
      for (const ob of this.obstacles) {
        if (ob.kind !== "bat") continue;
        ob.sprite.x += ob.vx * dt;
        ob.sprite.y = ob.baseY + Math.sin(this.animTimer * 3.6 + ob.phase) * 44;
        ob.sprite.setFlipX(ob.vx > 0);
        if (ob.sprite.x < 320) ob.vx = Math.abs(ob.vx);
        if (ob.sprite.x > this.worldW - 80) ob.vx = -Math.abs(ob.vx);
        if (Math.hypot(ob.sprite.x - this.px, ob.sprite.y - (this.py - 40)) < 46) {
          this.damagePlayer(12, "\xA1Murci\xE9lago!");
        }
      }
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const p = this.pickups[i];
        p.sprite.y = p.baseY + Math.sin(this.animTimer * 4 + i) * 3;
        p.halo.setPosition(p.sprite.x, p.sprite.y - 22);
        if (this.carriedCount < 3 && Math.hypot(p.sprite.x - this.px, p.sprite.y - 20 - (this.py - 34)) < 56) {
          this.carriedCount += 1;
          gameAudio.playSfx("pickup");
          this.spawnBurst(p.sprite.x, p.sprite.y - 24, 9305968, 8);
          this.spawnFloatingText(p.sprite.x, p.sprite.y - 52, "\xA1Planta medicinal!", "#a8ffb8");
          p.sprite.destroy();
          p.halo.destroy();
          this.pickups.splice(i, 1);
        }
      }
      if (this.carriedCount > 0 && this.px <= 175) {
        const delivered = this.carriedCount;
        this.carriedCount = 0;
        this.progress += delivered;
        campaign.resources.vida = clampResource(campaign.resources.vida + delivered * 6);
        campaign.score += delivered * 50;
        this.hud.refreshValues();
        gameAudio.playSfx("build");
        this.spawnBurst(110, this.groundY - 40, 9305968, 12);
        this.spawnFloatingText(120, this.groundY - 84, `+${delivered} Curaci\xF3n`, "#8effa4");
        if (this.progress >= this.targetProgress) {
          this.completeLevel();
        }
      }
    }
    updateWeather(dt) {
      this.weatherGfx.clear();
      const w = this.scale.width;
      const h = this.scale.height;
      if (this.levelId === 1) {
        this.weatherGfx.fillStyle(16777215, 0.12);
        for (const d of this.weatherDrops) {
          d.x -= d.speed * dt;
          if (d.x + d.len < 0) {
            d.x = w + 40;
            d.y = 70 + Math.random() * (h - 140);
          }
          this.weatherGfx.fillEllipse(d.x, d.y, d.len, 24);
        }
      } else if (this.levelId === 2 || this.levelId === 3) {
        const alpha = this.levelId === 3 ? 0.45 : 0.22;
        this.weatherGfx.lineStyle(this.levelId === 3 ? 2 : 1.5, 13166847, alpha);
        for (const d of this.weatherDrops) {
          d.x -= (this.levelId === 3 ? 160 : 50) * dt;
          d.y += d.speed * dt;
          if (d.y > h) {
            d.y = -20;
            d.x = Math.random() * (w + 180);
          }
          this.weatherGfx.lineBetween(d.x, d.y, d.x - (this.levelId === 3 ? 8 : 2), d.y + d.len);
        }
        if (this.levelId === 3) {
          if (Math.random() < 4e-3) this.lightningAlpha = 0.28;
          if (this.lightningAlpha > 0) {
            this.weatherGfx.fillStyle(15267071, this.lightningAlpha);
            this.weatherGfx.fillRect(0, 0, w, h);
            this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 1.4);
          }
        }
      }
    }
    layoutLevel3Background(w, h) {
      const parallax = 0.35;
      const spanW = w + parallax * Math.max(0, this.worldW - w);
      const bgScale = Math.max(spanW / 2048, h / 1024);
      this.bgImage.setPosition(spanW / 2, h / 2).setScale(bgScale).setScrollFactor(parallax, 1);
    }
    initLevel3Waterfall() {
      this.waterfallStreaks = [];
      this.waterfallMist = [];
      this.waterfallRipples = [];
      const palette = [16777215, 15006719, 12120314, 9100528];
      for (const side of ["left", "right"]) {
        const count = 22;
        for (let i = 0; i < count; i++) {
          const lane = (i + 0.5) / count;
          this.waterfallStreaks.push({
            side,
            lane,
            t: Math.random(),
            speed: 0.72 + Math.random() * 0.48,
            len: 0.075 + Math.random() * 0.085,
            width: Math.random() < 0.35 ? 5 : 3,
            color: palette[Math.floor(Math.random() * palette.length)],
            alpha: 0.42 + Math.random() * 0.36
          });
        }
      }
      for (let i = 0; i < 34; i++) {
        const isMist = i % 3 === 0;
        const u = 0.325 + Math.random() * 0.345;
        const maxLife = isMist ? 0.9 + Math.random() * 0.7 : 0.45 + Math.random() * 0.4;
        this.waterfallMist.push({
          u,
          v: 0.74 + Math.random() * 0.03,
          vu: (u - 0.5) * (isMist ? 0.045 : 0.075) + (Math.random() - 0.5) * 0.025,
          vv: isMist ? -(0.045 + Math.random() * 0.04) : -(0.095 + Math.random() * 0.075),
          life: Math.random() * maxLife,
          maxLife,
          size: isMist ? 6 + Math.floor(Math.random() * 6) : 3 + Math.floor(Math.random() * 3),
          kind: isMist ? "mist" : "splash"
        });
      }
      for (let i = 0; i < 10; i++) {
        this.waterfallRipples.push({
          u: 0.34 + i / 9 * 0.32 + (Math.random() - 0.5) * 0.02,
          v: 0.768 + Math.random() * 0.04,
          phase: Math.random() * Math.PI * 2,
          speed: 2.2 + Math.random() * 1.4,
          width: 14 + Math.random() * 20
        });
      }
    }
    getWaterfallPlumeU(side, lane, t) {
      const curve = Math.pow(Math.max(0, Math.min(1, t)), 1.15);
      if (side === "left") {
        const outer2 = 0.436 - 0.106 * curve;
        const inner2 = 0.486 - 8e-3 * Math.sin(t * Math.PI) + 4e-3 * t;
        return outer2 + (inner2 - outer2) * lane;
      }
      const inner = 0.518 + 0.012 * Math.sin(t * Math.PI) + 5e-3 * t;
      const outer = 0.562 + 0.1 * curve;
      return inner + (outer - inner) * lane;
    }
    updateLevel3Waterfall(dt) {
      const gfx = this.waterfallGfx;
      if (!gfx || !this.bgImage) return;
      gfx.clear();
      const bgW = this.bgImage.displayWidth;
      const bgH = this.bgImage.displayHeight;
      const bgLeft = this.bgImage.x - bgW / 2;
      const bgTop = this.bgImage.y - bgH / 2;
      const pxScale = Math.max(0.75, bgH / 720);
      const vTop = 0.394;
      const vBot = 0.756;
      const vSpan = vBot - vTop;
      const wx = (u) => Math.round(bgLeft + u * bgW);
      const wy = (v) => Math.round(bgTop + v * bgH);
      const crestPulse = 0.5 + 0.5 * Math.sin(this.animTimer * 7.5);
      gfx.fillStyle(16777215, 0.35 + crestPulse * 0.25);
      for (let i = 0; i < 6; i++) {
        const uL = 0.438 + i / 5 * 0.046;
        const uR = 0.518 + i / 5 * 0.044;
        const bobL = Math.sin(this.animTimer * 9 + i * 1.3) * 4e-3;
        const bobR = Math.cos(this.animTimer * 8.5 + i * 1.1) * 4e-3;
        const sz = Math.round(4 * pxScale);
        gfx.fillRect(wx(uL), wy(vTop + bobL), sz * 2, sz);
        gfx.fillRect(wx(uR), wy(vTop + bobR), sz * 2, sz);
      }
      for (const s of this.waterfallStreaks) {
        s.t += s.speed * (0.72 + 0.58 * s.t) * dt;
        if (s.t >= 1) {
          s.t -= 1;
          s.lane = Math.max(0.04, Math.min(0.96, s.lane + (Math.random() - 0.5) * 0.08));
        }
        const segs = 4;
        const segDt = s.len / segs;
        const wPx = Math.max(2, Math.round(s.width * pxScale));
        for (let k = 0; k < segs; k++) {
          const t0 = s.t - k * segDt;
          const t1 = s.t - (k + 1) * segDt;
          if (t0 <= 0 || t1 >= 1) continue;
          const tc0 = Math.max(0, Math.min(1, t0));
          const tc1 = Math.max(0, Math.min(1, t1));
          const tMid = (tc0 + tc1) * 0.5;
          const u = this.getWaterfallPlumeU(s.side, s.lane, tMid);
          const y0 = wy(vTop + tc1 * vSpan);
          const y1 = wy(vTop + tc0 * vSpan);
          const hPx = Math.max(2, y1 - y0);
          const edgeFade = Math.min(1, tc0 * 4.5) * Math.min(1, (1 - tc1) * 5 + 0.25);
          const tailFade = 1 - k / segs * 0.45;
          const a = Math.min(0.82, s.alpha * edgeFade * tailFade);
          gfx.fillStyle(s.color, a);
          gfx.fillRect(wx(u) - Math.floor(wPx / 2), y0, wPx, hPx);
        }
      }
      for (let i = 0; i < 18; i++) {
        const u = 0.326 + i / 17 * 0.344;
        const wave = Math.sin(this.animTimer * 6.5 + i * 1.15);
        const foamW = Math.round((10 + (wave * 0.5 + 0.5) * 10) * pxScale);
        const foamH = Math.round((5 + (Math.cos(this.animTimer * 5.2 + i) * 0.5 + 0.5) * 5) * pxScale);
        const vOff = 0.746 + Math.sin(this.animTimer * 4.8 + i * 0.9) * 8e-3;
        gfx.fillStyle(i % 2 === 0 ? 16777215 : 14416639, 0.38 + (wave * 0.5 + 0.5) * 0.26);
        gfx.fillRect(wx(u) - Math.floor(foamW / 2), wy(vOff) - Math.floor(foamH / 2), foamW, foamH);
      }
      for (const m of this.waterfallMist) {
        m.life += dt;
        if (m.life >= m.maxLife) {
          m.life = 0;
          m.u = 0.325 + Math.random() * 0.345;
          m.v = 0.742 + Math.random() * 0.024;
          if (m.kind === "mist") {
            m.vu = (m.u - 0.5) * 0.05 + (Math.random() - 0.5) * 0.025;
            m.vv = -(0.042 + Math.random() * 0.042);
          } else {
            m.vu = (m.u - 0.5) * 0.08 + (Math.random() - 0.5) * 0.035;
            m.vv = -(0.105 + Math.random() * 0.075);
          }
        } else {
          m.u += m.vu * dt;
          m.v += m.vv * dt;
          if (m.kind === "splash") {
            m.vv += 0.32 * dt;
          } else {
            m.vv *= Math.max(0, 1 - 1.1 * dt);
          }
        }
        const normLife = m.life / m.maxLife;
        const fade = normLife < 0.2 ? normLife / 0.2 : 1 - (normLife - 0.2) / 0.8;
        const sz = Math.max(2, Math.round(m.size * pxScale * (m.kind === "mist" ? 0.85 + normLife * 0.65 : 1)));
        const alpha = (m.kind === "mist" ? 0.3 : 0.68) * Math.max(0, fade);
        gfx.fillStyle(m.kind === "mist" ? 15268863 : 16777215, alpha);
        gfx.fillRect(wx(m.u) - Math.floor(sz / 2), wy(m.v) - Math.floor(sz / 2), sz, sz);
      }
      for (const r of this.waterfallRipples) {
        const cycle = (this.animTimer * r.speed + r.phase) % (Math.PI * 2) / (Math.PI * 2);
        const rw = Math.round(r.width * (0.65 + cycle * 0.85) * pxScale);
        const rh = Math.max(2, Math.round(2.5 * pxScale));
        const a = Math.sin(cycle * Math.PI) * 0.42;
        gfx.fillStyle(13170431, a);
        gfx.fillRect(wx(r.u) - Math.floor(rw / 2), wy(r.v + cycle * 0.015), rw, rh);
      }
    }
  };

  // src/scenes/SanLuisFinaleScene.ts
  var import_phaser6 = __toESM(require_phaser_global_shim());
  var SanLuisFinaleScene = class extends import_phaser6.default.Scene {
    bg;
    card;
    castSprites = [];
    confetti = [];
    animTimer = 0;
    onResizeBound;
    constructor() {
      super("SanLuisFinaleScene");
    }
    init() {
      this.castSprites = [];
      this.confetti = [];
      this.animTimer = 0;
    }
    create() {
      if (window.game) {
        window.game.state.screen = "victory";
        window.game.state.level = 6;
        window.game.state.score = campaign.score;
        window.game.state.lives = campaign.resources.vida;
      }
      gameAudio.playSfx("victory");
      const w = this.scale.width;
      const h = this.scale.height;
      this.bg = this.add.image(w / 2, h / 2, "bg_san_luis_plaza").setOrigin(0.5);
      const groundY = h * 0.94;
      const castDefs = [
        { key: "joaquin_idle", xOff: -220 },
        { key: "mercedes_idle", xOff: -115 },
        { key: "clemente_wave", xOff: 0 },
        { key: "pedro_idle", xOff: 115 },
        { key: "mateo_idle", xOff: 225 }
      ];
      for (let i = 0; i < castDefs.length; i++) {
        const d = castDefs[i];
        const sp = this.add.image(w / 2 + d.xOff, groundY, d.key).setOrigin(0.5, 1).setDepth(20);
        this.castSprites.push({ sp, baseY: groundY, phase: i * 0.9 });
      }
      const colors = [16766826, 6022013, 16740444, 7391231, 16774614];
      for (let i = 0; i < 48; i++) {
        const rect = this.add.rectangle(
          Math.random() * w,
          Math.random() * h,
          8,
          8,
          colors[i % colors.length]
        ).setDepth(35);
        this.confetti.push({
          rect,
          vx: -25 + Math.random() * 50,
          vy: 55 + Math.random() * 65,
          rot: (Math.random() - 0.5) * 6
        });
      }
      this.card = this.add.container(w - 196, 166).setDepth(40);
      const panel = this.add.graphics();
      panel.fillStyle(2759182, 0.9);
      panel.fillRoundedRect(-176, -148, 352, 296, 14);
      panel.lineStyle(3.5, 16766826, 1);
      panel.strokeRoundedRect(-176, -148, 352, 296, 14);
      const title = this.add.text(0, -108, "\xA1FUNDACI\xD3N DE\nCM. SAN LUIS!", {
        fontFamily: "Spectral, Georgia, serif",
        fontSize: "23px",
        fontStyle: "bold",
        color: "#ffdf8c",
        stroke: "#1a0f06",
        strokeThickness: 4,
        align: "center",
        lineSpacing: 2
      }).setOrigin(0.5);
      const sub = this.add.text(0, -56, "San Luis, Antioquia \xB7 1875-1882", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "10px",
        color: "#a8ffb8"
      }).setOrigin(0.5);
      const msg = this.add.text(
        0,
        -10,
        `\xA1Completaste los 5 hitos hist\xF3ricos!
\xC1nimo: ${campaign.resources.vida}% \xB7 Comida: ${campaign.resources.comida}%
Herramientas: ${campaign.resources.herramientas}% \xB7 Puntos: ${campaign.score}`,
        {
          fontFamily: "VarelaRound, sans-serif",
          fontSize: "13px",
          color: "#f5e8d0",
          align: "center",
          lineSpacing: 5
        }
      ).setOrigin(0.5);
      const credit = this.add.text(0, 50, "Creado por John Charcos", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "12px",
        color: "#ffd27a",
        stroke: "#1a0f06",
        strokeThickness: 3
      }).setOrigin(0.5);
      const mapBtn = this.add.rectangle(-82, 104, 152, 44, 4862236).setStrokeStyle(2.5, 14199640).setInteractive({ useHandCursor: true });
      const mapTxt = this.add.text(-82, 104, "VER EL MAPA", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "11px",
        color: "#fff3d4"
      }).setOrigin(0.5);
      mapBtn.on("pointerdown", () => {
        gameAudio.playSfx("ui");
        this.scene.start("MapScene");
      });
      const replayBtn = this.add.rectangle(82, 104, 152, 44, 2980414).setStrokeStyle(2.5, 11075512).setInteractive({ useHandCursor: true });
      const replayTxt = this.add.text(82, 104, "JUGAR DE NUEVO", {
        fontFamily: "Silkscreen, monospace",
        fontSize: "10px",
        color: "#ffffff"
      }).setOrigin(0.5);
      replayBtn.on("pointerdown", () => {
        gameAudio.playSfx("ui");
        resetCampaign();
        this.scene.start("MapScene");
      });
      this.card.add([panel, title, sub, msg, credit, mapBtn, mapTxt, replayBtn, replayTxt]);
      this.layout(w, h);
      this.onResizeBound = () => this.layout(this.scale.width, this.scale.height);
      this.scale.on("resize", this.onResizeBound);
      this.events.once("shutdown", () => {
        if (this.onResizeBound) this.scale.off("resize", this.onResizeBound);
      });
    }
    layout(w, h) {
      const texW = this.bg.width || 2048;
      const texH = this.bg.height || 1143;
      const scaleCover = Math.max(w / texW, h / texH);
      const scaledH = texH * scaleCover;
      const yShift = scaledH > h ? Math.min(28, (scaledH - h) * 0.36) : 0;
      this.bg.setPosition(w / 2, h / 2 + yShift).setScale(scaleCover);
      const cardW = 352;
      const cardH = 296;
      if (w >= 620) {
        const margin = w < 900 ? 12 : 20;
        const maxW = w * 0.295;
        const cardScale = Math.min(1, maxW / cardW, (h - margin * 2) / cardH);
        this.card.setPosition(w - margin - cardW * cardScale / 2, margin + cardH * cardScale / 2).setScale(cardScale);
      } else {
        const cardScale = Math.min(1, (w - 24) / cardW, h * 0.42 / cardH);
        this.card.setPosition(w / 2, 16 + cardH * cardScale / 2).setScale(cardScale);
      }
      const groundY = h * 0.94;
      const charTargetH = Math.min(92, Math.max(58, h * 0.145));
      const spread = Math.min(1, w / 860);
      const offsets = [-210, -108, 0, 108, 210];
      for (let i = 0; i < this.castSprites.length; i++) {
        const c = this.castSprites[i];
        c.baseY = groundY;
        c.sp.x = w / 2 + offsets[i] * spread;
        c.sp.setScale(charTargetH / Math.max(1, c.sp.height));
      }
    }
    update(_time, delta) {
      const dt = Math.min(delta, 50) / 1e3;
      this.animTimer += dt;
      const w = this.scale.width;
      const h = this.scale.height;
      for (const c of this.castSprites) {
        c.sp.y = c.baseY - Math.abs(Math.sin(this.animTimer * 4.2 + c.phase)) * 12;
      }
      for (const f of this.confetti) {
        f.rect.x += f.vx * dt;
        f.rect.y += f.vy * dt;
        f.rect.rotation += f.rot * dt;
        if (f.rect.y > h + 16) {
          f.rect.y = -12;
          f.rect.x = Math.random() * w;
        }
      }
    }
  };

  // src/main.ts
  function bootGame() {
    const config = {
      type: import_phaser7.default.AUTO,
      parent: "game-container",
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: "#1a130c",
      pixelArt: true,
      roundPixels: true,
      scale: {
        mode: import_phaser7.default.Scale.RESIZE,
        autoCenter: import_phaser7.default.Scale.NO_CENTER
      },
      input: {
        activePointers: 3
      },
      scene: [BootScene, TitleScene, IntroScene, MapScene, LevelScene, SanLuisFinaleScene]
    };
    const game = new import_phaser7.default.Game(config);
    game.events.once("ready", () => {
      const canvas = game.canvas;
      if (canvas) {
        canvas.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
        });
      }
    });
    window.game = {
      state: {
        screen: "title",
        score: campaign.score,
        lives: campaign.resources.vida,
        level: 0,
        completedLevels: [...campaign.completedLevels],
        resources: { ...campaign.resources },
        player: null
      },
      sim(seconds) {
        const steps = Math.max(1, Math.round(seconds * 60));
        const stepMs = 1e3 / 60;
        for (let i = 0; i < steps; i++) {
          game.step(performance.now() + i * stepMs, stepMs);
        }
      },
      pause() {
        game.loop.sleep();
      },
      resume() {
        game.loop.wake();
      },
      enterLevel(levelId) {
        if (levelId === 6) {
          game.scene.scenes.forEach((s) => {
            if (s.scene.isActive()) s.scene.start("SanLuisFinaleScene");
          });
        } else {
          game.scene.scenes.forEach((s) => {
            if (s.scene.isActive()) s.scene.start("LevelScene", { levelId });
          });
        }
      },
      completeCurrentLevel() {
        const lvl = game.scene.getScene("LevelScene");
        if (lvl && lvl.scene.isActive()) {
          lvl.forceComplete();
        }
      },
      unlockAll() {
        campaign.completedLevels = [1, 2, 3, 4, 5];
        campaign.currentNode = 6;
        if (window.game) {
          window.game.state.completedLevels = [1, 2, 3, 4, 5];
        }
      }
    };
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(bootGame).catch(bootGame);
  } else {
    bootGame();
  }
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLWNSZDRqUC9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uL3NyYy9tYWluLnRzIiwgIi4uL3NyYy9zY2VuZXMvQm9vdFNjZW5lLnRzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0udHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvYXVkaW8udHMiLCAiLi4vc3JjL3NjZW5lcy9UaXRsZVNjZW5lLnRzIiwgIi4uL3NyYy90eXBlcy50cyIsICIuLi9zcmMvc2NlbmVzL0ludHJvU2NlbmUudHMiLCAiLi4vc3JjL3NjZW5lcy9NYXBTY2VuZS50cyIsICIuLi9zcmMvZGF0YS9tYXBEYXRhLnRzIiwgIi4uL3NyYy91aS9IdWRPdmVybGF5LnRzIiwgIi4uL3NyYy9zY2VuZXMvTGV2ZWxTY2VuZS50cyIsICIuLi9zcmMvc2NlbmVzL1Nhbkx1aXNGaW5hbGVTY2VuZS50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsibW9kdWxlLmV4cG9ydHMgPSBnbG9iYWxUaGlzLlBoYXNlcjtcbiIsICJpbXBvcnQgUGhhc2VyIGZyb20gJ3BoYXNlcic7XG5pbXBvcnQgeyBCb290U2NlbmUgfSBmcm9tICcuL3NjZW5lcy9Cb290U2NlbmUnO1xuaW1wb3J0IHsgVGl0bGVTY2VuZSB9IGZyb20gJy4vc2NlbmVzL1RpdGxlU2NlbmUnO1xuaW1wb3J0IHsgSW50cm9TY2VuZSB9IGZyb20gJy4vc2NlbmVzL0ludHJvU2NlbmUnO1xuaW1wb3J0IHsgTWFwU2NlbmUgfSBmcm9tICcuL3NjZW5lcy9NYXBTY2VuZSc7XG5pbXBvcnQgeyBMZXZlbFNjZW5lIH0gZnJvbSAnLi9zY2VuZXMvTGV2ZWxTY2VuZSc7XG5pbXBvcnQgeyBTYW5MdWlzRmluYWxlU2NlbmUgfSBmcm9tICcuL3NjZW5lcy9TYW5MdWlzRmluYWxlU2NlbmUnO1xuaW1wb3J0IHsgY2FtcGFpZ24sIHR5cGUgTGV2ZWxJZCB9IGZyb20gJy4vdHlwZXMnO1xuXG5mdW5jdGlvbiBib290R2FtZSgpOiB2b2lkIHtcbiAgY29uc3QgY29uZmlnOiBQaGFzZXIuVHlwZXMuQ29yZS5HYW1lQ29uZmlnID0ge1xuICAgIHR5cGU6IFBoYXNlci5BVVRPLFxuICAgIHBhcmVudDogJ2dhbWUtY29udGFpbmVyJyxcbiAgICB3aWR0aDogd2luZG93LmlubmVyV2lkdGgsXG4gICAgaGVpZ2h0OiB3aW5kb3cuaW5uZXJIZWlnaHQsXG4gICAgYmFja2dyb3VuZENvbG9yOiAnIzFhMTMwYycsXG4gICAgcGl4ZWxBcnQ6IHRydWUsXG4gICAgcm91bmRQaXhlbHM6IHRydWUsXG4gICAgc2NhbGU6IHtcbiAgICAgIG1vZGU6IFBoYXNlci5TY2FsZS5SRVNJWkUsXG4gICAgICBhdXRvQ2VudGVyOiBQaGFzZXIuU2NhbGUuTk9fQ0VOVEVSLFxuICAgIH0sXG4gICAgaW5wdXQ6IHtcbiAgICAgIGFjdGl2ZVBvaW50ZXJzOiAzLFxuICAgIH0sXG4gICAgc2NlbmU6IFtCb290U2NlbmUsIFRpdGxlU2NlbmUsIEludHJvU2NlbmUsIE1hcFNjZW5lLCBMZXZlbFNjZW5lLCBTYW5MdWlzRmluYWxlU2NlbmVdLFxuICB9O1xuXG4gIGNvbnN0IGdhbWUgPSBuZXcgUGhhc2VyLkdhbWUoY29uZmlnKTtcblxuICAvLyBIYW5kbGUgV2ViR0wgY29udGV4dCBsb3NzIGdyYWNlZnVsbHlcbiAgZ2FtZS5ldmVudHMub25jZSgncmVhZHknLCAoKSA9PiB7XG4gICAgY29uc3QgY2FudmFzID0gZ2FtZS5jYW52YXM7XG4gICAgaWYgKGNhbnZhcykge1xuICAgICAgY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3dlYmdsY29udGV4dGxvc3QnLCAoZSkgPT4ge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB9KTtcbiAgICB9XG4gIH0pO1xuXG4gIC8vIEV4cG9zZSBkZXRlcm1pbmlzdGljIGRlYnVnICYgcGxheXRlc3QgaGFuZGxlXG4gIHdpbmRvdy5nYW1lID0ge1xuICAgIHN0YXRlOiB7XG4gICAgICBzY3JlZW46ICd0aXRsZScsXG4gICAgICBzY29yZTogY2FtcGFpZ24uc2NvcmUsXG4gICAgICBsaXZlczogY2FtcGFpZ24ucmVzb3VyY2VzLnZpZGEsXG4gICAgICBsZXZlbDogMCxcbiAgICAgIGNvbXBsZXRlZExldmVsczogWy4uLmNhbXBhaWduLmNvbXBsZXRlZExldmVsc10sXG4gICAgICByZXNvdXJjZXM6IHsgLi4uY2FtcGFpZ24ucmVzb3VyY2VzIH0sXG4gICAgICBwbGF5ZXI6IG51bGwsXG4gICAgfSxcbiAgICBzaW0oc2Vjb25kczogbnVtYmVyKTogdm9pZCB7XG4gICAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGgucm91bmQoc2Vjb25kcyAqIDYwKSk7XG4gICAgICBjb25zdCBzdGVwTXMgPSAxMDAwIC8gNjA7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgICAgZ2FtZS5zdGVwKHBlcmZvcm1hbmNlLm5vdygpICsgaSAqIHN0ZXBNcywgc3RlcE1zKTtcbiAgICAgIH1cbiAgICB9LFxuICAgIHBhdXNlKCk6IHZvaWQge1xuICAgICAgZ2FtZS5sb29wLnNsZWVwKCk7XG4gICAgfSxcbiAgICByZXN1bWUoKTogdm9pZCB7XG4gICAgICBnYW1lLmxvb3Aud2FrZSgpO1xuICAgIH0sXG4gICAgZW50ZXJMZXZlbChsZXZlbElkOiBMZXZlbElkKTogdm9pZCB7XG4gICAgICBpZiAobGV2ZWxJZCA9PT0gNikge1xuICAgICAgICBnYW1lLnNjZW5lLnNjZW5lcy5mb3JFYWNoKChzKSA9PiB7XG4gICAgICAgICAgaWYgKHMuc2NlbmUuaXNBY3RpdmUoKSkgcy5zY2VuZS5zdGFydCgnU2FuTHVpc0ZpbmFsZVNjZW5lJyk7XG4gICAgICAgIH0pO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ2FtZS5zY2VuZS5zY2VuZXMuZm9yRWFjaCgocykgPT4ge1xuICAgICAgICAgIGlmIChzLnNjZW5lLmlzQWN0aXZlKCkpIHMuc2NlbmUuc3RhcnQoJ0xldmVsU2NlbmUnLCB7IGxldmVsSWQgfSk7XG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH0sXG4gICAgY29tcGxldGVDdXJyZW50TGV2ZWwoKTogdm9pZCB7XG4gICAgICBjb25zdCBsdmwgPSBnYW1lLnNjZW5lLmdldFNjZW5lKCdMZXZlbFNjZW5lJykgYXMgTGV2ZWxTY2VuZSB8IG51bGw7XG4gICAgICBpZiAobHZsICYmIGx2bC5zY2VuZS5pc0FjdGl2ZSgpKSB7XG4gICAgICAgIGx2bC5mb3JjZUNvbXBsZXRlKCk7XG4gICAgICB9XG4gICAgfSxcbiAgICB1bmxvY2tBbGwoKTogdm9pZCB7XG4gICAgICBjYW1wYWlnbi5jb21wbGV0ZWRMZXZlbHMgPSBbMSwgMiwgMywgNCwgNV07XG4gICAgICBjYW1wYWlnbi5jdXJyZW50Tm9kZSA9IDY7XG4gICAgICBpZiAod2luZG93LmdhbWUpIHtcbiAgICAgICAgd2luZG93LmdhbWUuc3RhdGUuY29tcGxldGVkTGV2ZWxzID0gWzEsIDIsIDMsIDQsIDVdO1xuICAgICAgfVxuICAgIH0sXG4gIH07XG59XG5cbi8vIFdhaXQgZm9yIGJ1bmRsZWQgT0ZMIGZvbnRzIGJlZm9yZSByZW5kZXJpbmcgY2FudmFzIHRleHRcbmlmIChkb2N1bWVudC5mb250cyAmJiBkb2N1bWVudC5mb250cy5yZWFkeSkge1xuICBkb2N1bWVudC5mb250cy5yZWFkeS50aGVuKGJvb3RHYW1lKS5jYXRjaChib290R2FtZSk7XG59IGVsc2Uge1xuICBib290R2FtZSgpO1xufVxuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB7IGdhbWVBdWRpbyB9IGZyb20gJy4uL2F1ZGlvJztcblxuZXhwb3J0IGNsYXNzIEJvb3RTY2VuZSBleHRlbmRzIFBoYXNlci5TY2VuZSB7XG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHN1cGVyKCdCb290U2NlbmUnKTtcbiAgfVxuXG4gIHByZWxvYWQoKTogdm9pZCB7XG4gICAgY29uc3QgdyA9IHRoaXMuc2NhbGUud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuc2NhbGUuaGVpZ2h0O1xuXG4gICAgY29uc3QgYmcgPSB0aGlzLmFkZC5yZWN0YW5nbGUodyAvIDIsIGggLyAyLCB3LCBoLCAweDFhMTMwYyk7XG4gICAgY29uc3QgYmFyQmcgPSB0aGlzLmFkZC5yZWN0YW5nbGUodyAvIDIsIGggLyAyICsgMjQsIDI4MCwgMTgsIDB4MzYyNDE1KS5zZXRTdHJva2VTdHlsZSgyLCAweGM4OWI1Mik7XG4gICAgY29uc3QgYmFyRmlsbCA9IHRoaXMuYWRkLnJlY3RhbmdsZSh3IC8gMiAtIDEzNiwgaCAvIDIgKyAyNCwgMCwgMTIsIDB4ZThiNTUxKS5zZXRPcmlnaW4oMCwgMC41KTtcbiAgICBjb25zdCB0eHQgPSB0aGlzLmFkZC50ZXh0KHcgLyAyLCBoIC8gMiAtIDE0LCAnQ2FyZ2FuZG8gTGEgUnV0YSBkZWwgUGFkcmUgQ2xlbWVudGUuLi4nLCB7XG4gICAgICBmb250RmFtaWx5OiAnVmFyZWxhUm91bmQsIHNhbnMtc2VyaWYnLFxuICAgICAgZm9udFNpemU6ICcxOHB4JyxcbiAgICAgIGNvbG9yOiAnI2Y1ZTZjOCcsXG4gICAgfSkuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICB0aGlzLmxvYWQub24oJ3Byb2dyZXNzJywgKHZhbDogbnVtYmVyKSA9PiB7XG4gICAgICBiYXJGaWxsLndpZHRoID0gMjcyICogdmFsO1xuICAgIH0pO1xuXG4gICAgdGhpcy5sb2FkLm9uKCdjb21wbGV0ZScsICgpID0+IHtcbiAgICAgIGJnLmRlc3Ryb3koKTtcbiAgICAgIGJhckJnLmRlc3Ryb3koKTtcbiAgICAgIGJhckZpbGwuZGVzdHJveSgpO1xuICAgICAgdHh0LmRlc3Ryb3koKTtcbiAgICB9KTtcblxuICAgIC8vIE1hcFxuICAgIHRoaXMubG9hZC5pbWFnZSgnbWFwYV9zYW5fbHVpcycsICdhc3NldHMvbWFwL21hcGFfc2FuX2x1aXMuanBnJyk7XG5cbiAgICAvLyBMZXZlbCBiYWNrZ3JvdW5kc1xuICAgIHRoaXMubG9hZC5pbWFnZSgnYmdfYnVlbm9zX2FpcmVzJywgJ2Fzc2V0cy9iYWNrZ3JvdW5kcy9iZ19idWVub3NfYWlyZXMucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdiZ19sYV90ZWJhaWRhJywgJ2Fzc2V0cy9iYWNrZ3JvdW5kcy9iZ19sYV90ZWJhaWRhLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnYmdfZWxfY3J1Y2UnLCAnYXNzZXRzL2JhY2tncm91bmRzL2JnX2VsX2NydWNlLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnYmdfbGFfam9zZWZpbmEnLCAnYXNzZXRzL2JhY2tncm91bmRzL2JnX2xhX2pvc2VmaW5hLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnYmdfZWxfcHJvZGlnaW8nLCAnYXNzZXRzL2JhY2tncm91bmRzL2JnX2VsX3Byb2RpZ2lvLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnYmdfc2FuX2x1aXNfcGxhemEnLCAnYXNzZXRzL2JhY2tncm91bmRzL2JnX3Nhbl9sdWlzX3BsYXphLnBuZycpO1xuXG4gICAgLy8gRXh0cmFjdGVkIGNoYXJhY3RlciBzcHJpdGVzICYgcG9ydHJhaXRzXG4gICAgY29uc3QgY2hhcnMgPSBbJ2NsZW1lbnRlJywgJ2pvYXF1aW4nLCAnbWVyY2VkZXMnLCAncGVkcm8nLCAnbWF0ZW8nXTtcbiAgICBmb3IgKGNvbnN0IGMgb2YgY2hhcnMpIHtcbiAgICAgIHRoaXMubG9hZC5pbWFnZShgcG9ydHJhaXRfJHtjfWAsIGBhc3NldHMvc3ByaXRlcy9wb3J0cmFpdF8ke2N9LnBuZ2ApO1xuICAgICAgdGhpcy5sb2FkLmltYWdlKGAke2N9X2lkbGVgLCBgYXNzZXRzL3Nwcml0ZXMvJHtjfV9pZGxlLnBuZ2ApO1xuICAgICAgdGhpcy5sb2FkLmltYWdlKGAke2N9X3dhbGsxYCwgYGFzc2V0cy9zcHJpdGVzLyR7Y31fd2FsazEucG5nYCk7XG4gICAgICB0aGlzLmxvYWQuaW1hZ2UoYCR7Y31fd2FsazJgLCBgYXNzZXRzL3Nwcml0ZXMvJHtjfV93YWxrMi5wbmdgKTtcbiAgICAgIHRoaXMubG9hZC5pbWFnZShgJHtjfV9iYWNrYCwgYGFzc2V0cy9zcHJpdGVzLyR7Y31fYmFjay5wbmdgKTtcbiAgICB9XG5cbiAgICAvLyBBY3Rpb24gcG9zZXNcbiAgICBjb25zdCBhY3Rpb25zID0gW1xuICAgICAgJ2NsZW1lbnRlX3N0YWZmJywgJ2NsZW1lbnRlX3dhdmUnLFxuICAgICAgJ3BlZHJvX2F4ZScsICdwZWRyb19oYW1tZXInLCAncGVkcm9fbG9nJyxcbiAgICAgICdtZXJjZWRlc19icmV3JywgJ21hdGVvX3NweWdsYXNzJyxcbiAgICBdO1xuICAgIGZvciAoY29uc3QgYSBvZiBhY3Rpb25zKSB7XG4gICAgICB0aGlzLmxvYWQuaW1hZ2UoYSwgYGFzc2V0cy9zcHJpdGVzLyR7YX0ucG5nYCk7XG4gICAgfVxuXG4gICAgLy8gSXRlbXMgJiBVSSBpY29ucyBmcm9tIHNoZWV0XG4gICAgY29uc3QgaXRlbXMgPSBbXG4gICAgICAnaXRlbV9zYWNrJywgJ2l0ZW1fcGxhbmtzJywgJ2l0ZW1fdG9vbGJveCcsICdpdGVtX2hlcmJzJyxcbiAgICAgICdpdGVtX21lZGljaW5lJywgJ2l0ZW1fbGFudGVybicsICdpdGVtX3NhdGNoZWwnLFxuICAgICAgJ3VpX2hlYXJ0JywgJ3VpX2NvbXBhc3MnLCAndWlfZm9vZCcsICd1aV9heGUnLCAndWlfY3Jvc3MnLFxuICAgICAgJ3VpX2NhbXBmaXJlJywgJ3VpX211bGUnLCAndWlfY29pbicsICd1aV9waW4nLCAndWlfZmxhZycsXG4gICAgXTtcbiAgICBmb3IgKGNvbnN0IGl0IG9mIGl0ZW1zKSB7XG4gICAgICB0aGlzLmxvYWQuaW1hZ2UoaXQsIGBhc3NldHMvc3ByaXRlcy8ke2l0fS5wbmdgKTtcbiAgICB9XG5cbiAgICAvLyBHZW5lcmF0ZWQgb2JzdGFjbGVzICYgaGF6YXJkc1xuICAgIHRoaXMubG9hZC5pbWFnZSgnYmF0X2NhdmUnLCAnYXNzZXRzL3Nwcml0ZXMvYmF0X2NhdmUucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdib3VsZGVyX3JvY2snLCAnYXNzZXRzL3Nwcml0ZXMvYm91bGRlcl9yb2NrLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnZmFsbGVuX2xvZycsICdhc3NldHMvc3ByaXRlcy9mYWxsZW5fbG9nLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnbWVkaWNpbmFsX3BsYW50JywgJ2Fzc2V0cy9zcHJpdGVzL21lZGljaW5hbF9wbGFudC5wbmcnKTtcbiAgfVxuXG4gIGNyZWF0ZSgpOiB2b2lkIHtcbiAgICAvLyBTdGFydCBwcmVsb2FkaW5nIGF1ZGlvIGluIHRoZSBiYWNrZ3JvdW5kICh1bmxvY2tzIG9uIGZpcnN0IHVzZXIgY2xpY2sva2V5KVxuICAgIGdhbWVBdWRpby5lbnN1cmVMb2FkZWQoKTtcbiAgICB0aGlzLnNjZW5lLnN0YXJ0KCdUaXRsZVNjZW5lJyk7XG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmNvbnN0IFRSQUNLUzogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgYmdtX3J1dGE6ICdhc3NldHMvYXVkaW8vYmdtX3J1dGEubXAzJyxcbiAgc3RlcDogJ2Fzc2V0cy9hdWRpby9zZnhfc3RlcC53YXYnLFxuICBwaWNrdXA6ICdhc3NldHMvYXVkaW8vc2Z4X3BpY2t1cC53YXYnLFxuICBjaG9wOiAnYXNzZXRzL2F1ZGlvL3NmeF9jaG9wLndhdicsXG4gIGp1bXA6ICdhc3NldHMvYXVkaW8vc2Z4X2p1bXAud2F2JyxcbiAgc3BsYXNoOiAnYXNzZXRzL2F1ZGlvL3NmeF9zcGxhc2gud2F2JyxcbiAgYnVpbGQ6ICdhc3NldHMvYXVkaW8vc2Z4X2J1aWxkLndhdicsXG4gIGh1cnQ6ICdhc3NldHMvYXVkaW8vc2Z4X2h1cnQud2F2JyxcbiAgdWk6ICdhc3NldHMvYXVkaW8vc2Z4X3VpLndhdicsXG4gIHZpY3Rvcnk6ICdhc3NldHMvYXVkaW8vc2Z4X3ZpY3Rvcnkud2F2Jyxcbn07XG5cbmNsYXNzIEdhbWVBdWRpbyB7XG4gIHByaXZhdGUgbWdyOiBBdWRpb01hbmFnZXI7XG4gIHByaXZhdGUgbG9hZGVkID0gZmFsc2U7XG4gIHByaXZhdGUgbG9hZGluZ1Byb21pc2U6IFByb21pc2U8dm9pZD4gfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBiZ21TdGFydGVkID0gZmFsc2U7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5tZ3IgPSBjcmVhdGVBdWRpbyh7XG4gICAgICBiZ21Wb2x1bWU6IDAuNDIsXG4gICAgICBzZnhWb2x1bWU6IDAuNzIsXG4gICAgICBtdXRlU3RvcmFnZUtleTogJ3J1dGFfcGFkcmVfY2xlbWVudGVfbXV0ZScsXG4gICAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDU1LFxuICAgIH0pO1xuICB9XG5cbiAgYXN5bmMgZW5zdXJlTG9hZGVkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICh0aGlzLmxvYWRlZCkgcmV0dXJuO1xuICAgIGlmICghdGhpcy5sb2FkaW5nUHJvbWlzZSkge1xuICAgICAgdGhpcy5sb2FkaW5nUHJvbWlzZSA9IHRoaXMubWdyLmxvYWQoVFJBQ0tTKS50aGVuKCgpID0+IHtcbiAgICAgICAgdGhpcy5sb2FkZWQgPSB0cnVlO1xuICAgICAgfSk7XG4gICAgfVxuICAgIHJldHVybiB0aGlzLmxvYWRpbmdQcm9taXNlO1xuICB9XG5cbiAgdW5sb2NrQW5kU3RhcnRCZ20oKTogdm9pZCB7XG4gICAgdGhpcy5tZ3IudW5sb2NrKCk7XG4gICAgdGhpcy5lbnN1cmVMb2FkZWQoKS50aGVuKCgpID0+IHtcbiAgICAgIGlmICghdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICAgIHRoaXMuYmdtU3RhcnRlZCA9IHRydWU7XG4gICAgICAgIHRoaXMubWdyLnBsYXlCZ20oJ2JnbV9ydXRhJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuNDIsIGZhZGVNczogNjAwIH0pO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcGxheVNmeChuYW1lOiBrZXlvZiB0eXBlb2YgVFJBQ0tTLCBvcHRzPzogeyB2b2x1bWU/OiBudW1iZXI7IHJhdGU/OiBudW1iZXI7IGppdHRlcj86IG51bWJlciB9KTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmxvYWRlZCkgcmV0dXJuO1xuICAgIHRoaXMubWdyLnBsYXlTZngobmFtZSwgb3B0cyk7XG4gIH1cblxuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW4ge1xuICAgIGNvbnN0IG11dGVkID0gdGhpcy5tZ3IudG9nZ2xlTXV0ZSgpO1xuICAgIHJldHVybiBtdXRlZDtcbiAgfVxuXG4gIGlzTXV0ZWQoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMubWdyLmlzTXV0ZWQoKTtcbiAgfVxufVxuXG5leHBvcnQgY29uc3QgZ2FtZUF1ZGlvID0gbmV3IEdhbWVBdWRpbygpO1xuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB7IGdhbWVBdWRpbyB9IGZyb20gJy4uL2F1ZGlvJztcbmltcG9ydCB7IGNhbXBhaWduIH0gZnJvbSAnLi4vdHlwZXMnO1xuXG5leHBvcnQgY2xhc3MgVGl0bGVTY2VuZSBleHRlbmRzIFBoYXNlci5TY2VuZSB7XG4gIHByaXZhdGUgX3N0YXJ0aW5nID0gZmFsc2U7XG4gIHByaXZhdGUgbWFwQmchOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHByaXZhdGUgdmVpbCE6IFBoYXNlci5HYW1lT2JqZWN0cy5SZWN0YW5nbGU7XG4gIHByaXZhdGUgY2FyZENvbnRhaW5lciE6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG4gIHByaXZhdGUgcGFyYWRlQ29udGFpbmVyITogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcbiAgcHJpdmF0ZSB3YWxrZXJzOiBBcnJheTx7IHNwcml0ZTogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlOyBrZXlzOiBzdHJpbmdbXTsgYmFzZU9mZnNldDogbnVtYmVyIH0+ID0gW107XG4gIHByaXZhdGUgYW5pbVRpbWVyID0gMDtcbiAgcHJpdmF0ZSBvblJlc2l6ZUJvdW5kPzogKCkgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICBzdXBlcignVGl0bGVTY2VuZScpO1xuICB9XG5cbiAgaW5pdCgpOiB2b2lkIHtcbiAgICB0aGlzLl9zdGFydGluZyA9IGZhbHNlO1xuICAgIHRoaXMud2Fsa2VycyA9IFtdO1xuICAgIHRoaXMuYW5pbVRpbWVyID0gMDtcbiAgfVxuXG4gIGNyZWF0ZSgpOiB2b2lkIHtcbiAgICBpZiAod2luZG93LmdhbWUpIHtcbiAgICAgIHdpbmRvdy5nYW1lLnN0YXRlLnNjcmVlbiA9ICd0aXRsZSc7XG4gICAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5sZXZlbCA9IDA7XG4gICAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5wbGF5ZXIgPSBudWxsO1xuICAgIH1cblxuICAgIGNvbnN0IHcgPSB0aGlzLnNjYWxlLndpZHRoO1xuICAgIGNvbnN0IGggPSB0aGlzLnNjYWxlLmhlaWdodDtcblxuICAgIC8vIExpdmUgaWxsdXN0cmF0ZWQgbWFwIGJhY2tkcm9wXG4gICAgdGhpcy5tYXBCZyA9IHRoaXMuYWRkLmltYWdlKHcgLyAyLCBoIC8gMiwgJ21hcGFfc2FuX2x1aXMnKS5zZXRPcmlnaW4oMC41KTtcbiAgICB0aGlzLnZlaWwgPSB0aGlzLmFkZC5yZWN0YW5nbGUodyAvIDIsIGggLyAyLCB3LCBoLCAweDFhMTEwOCwgMC41Nik7XG5cbiAgICAvLyBDZW50ZXIgcGFyY2htZW50IHRpdGxlIGJhbm5lclxuICAgIHRoaXMuY2FyZENvbnRhaW5lciA9IHRoaXMuYWRkLmNvbnRhaW5lcih3IC8gMiwgaCAqIDAuNDMpO1xuXG4gICAgY29uc3QgcGFuZWxCZyA9IHRoaXMuYWRkLmdyYXBoaWNzKCk7XG4gICAgcGFuZWxCZy5maWxsU3R5bGUoMHgyYzFjMGYsIDAuOTIpO1xuICAgIHBhbmVsQmcuZmlsbFJvdW5kZWRSZWN0KC0zMDAsIC0xNDUsIDYwMCwgMjkwLCAxNCk7XG4gICAgcGFuZWxCZy5saW5lU3R5bGUoNCwgMHhkOGFiNTgsIDEpO1xuICAgIHBhbmVsQmcuc3Ryb2tlUm91bmRlZFJlY3QoLTMwMCwgLTE0NSwgNjAwLCAyOTAsIDE0KTtcbiAgICBwYW5lbEJnLmxpbmVTdHlsZSgyLCAweDdhNTEyOCwgMC45KTtcbiAgICBwYW5lbEJnLnN0cm9rZVJvdW5kZWRSZWN0KC0yOTAsIC0xMzUsIDU4MCwgMjcwLCAxMCk7XG5cbiAgICBjb25zdCBjb21wYXNzTCA9IHRoaXMuYWRkLmltYWdlKC0yNDUsIC05MiwgJ3VpX2NvbXBhc3MnKS5zZXREaXNwbGF5U2l6ZSg0MCwgNDApO1xuICAgIGNvbnN0IGNyb3NzUiA9IHRoaXMuYWRkLmltYWdlKDI0NSwgLTkyLCAndWlfY3Jvc3MnKS5zZXREaXNwbGF5U2l6ZSgzNCwgNDApO1xuXG4gICAgY29uc3QgdGl0bGUgPSB0aGlzLmFkZC50ZXh0KDAsIC05MCwgJ0xBIFJVVEEgREVMXFxuUEFEUkUgQ0xFTUVOVEUnLCB7XG4gICAgICBmb250RmFtaWx5OiAnU3BlY3RyYWwsIEdlb3JnaWEsIHNlcmlmJyxcbiAgICAgIGZvbnRTaXplOiAnMzZweCcsXG4gICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgIGNvbG9yOiAnI2ZmZGY4YycsXG4gICAgICBhbGlnbjogJ2NlbnRlcicsXG4gICAgICBzdHJva2U6ICcjMWEwZjA2JyxcbiAgICAgIHN0cm9rZVRoaWNrbmVzczogNixcbiAgICAgIGxpbmVTcGFjaW5nOiAyLFxuICAgIH0pLnNldE9yaWdpbigwLjUpO1xuXG4gICAgY29uc3Qgc3VidGl0bGUgPSB0aGlzLmFkZC50ZXh0KDAsIC0yNCwgJ1NhbiBMdWlzLCBBbnRpb3F1aWEgIFx1MDBCNyAgMTg3NSAtIDE4ODInLCB7XG4gICAgICBmb250RmFtaWx5OiAnU2lsa3NjcmVlbiwgbW9ub3NwYWNlJyxcbiAgICAgIGZvbnRTaXplOiAnMTRweCcsXG4gICAgICBjb2xvcjogJyNmM2RlYzAnLFxuICAgICAgc3Ryb2tlOiAnIzFhMGYwNicsXG4gICAgICBzdHJva2VUaGlja25lc3M6IDMsXG4gICAgfSkuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICBjb25zdCBkZXNjID0gdGhpcy5hZGQudGV4dCgwLCAxMiwgJ1JlY29ycmUgZWwgbWFwYSBoaXN0XHUwMEYzcmljbywgc3VwZXJhIGxvcyA1IGRlc2FmXHUwMEVEb3NcXG55IGZ1bmRhIGxhIHBsYXphIGRlIFNhbiBMdWlzLicsIHtcbiAgICAgIGZvbnRGYW1pbHk6ICdWYXJlbGFSb3VuZCwgc2Fucy1zZXJpZicsXG4gICAgICBmb250U2l6ZTogJzE1cHgnLFxuICAgICAgY29sb3I6ICcjZThkNWI3JyxcbiAgICAgIGFsaWduOiAnY2VudGVyJyxcbiAgICB9KS5zZXRPcmlnaW4oMC41KTtcblxuICAgIC8vIFN0YXJ0IEJ1dHRvblxuICAgIGNvbnN0IGJ0bkJnID0gdGhpcy5hZGQucmVjdGFuZ2xlKDAsIDc0LCAyNjAsIDUyLCAweDliNGQxZiwgMSlcbiAgICAgIC5zZXRTdHJva2VTdHlsZSgzLCAweGZmZDc3OClcbiAgICAgIC5zZXRJbnRlcmFjdGl2ZSh7IHVzZUhhbmRDdXJzb3I6IHRydWUgfSk7XG4gICAgY29uc3QgYnRuVGV4dCA9IHRoaXMuYWRkLnRleHQoMCwgNzQsICdcdTAwQTFDT01FTlpBUiBBVkVOVFVSQSEnLCB7XG4gICAgICBmb250RmFtaWx5OiAnU2lsa3NjcmVlbiwgbW9ub3NwYWNlJyxcbiAgICAgIGZvbnRTaXplOiAnMTVweCcsXG4gICAgICBjb2xvcjogJyNmZmY5ZTYnLFxuICAgICAgc3Ryb2tlOiAnIzJhMTIwNScsXG4gICAgICBzdHJva2VUaGlja25lc3M6IDMsXG4gICAgfSkuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICBidG5CZy5vbigncG9pbnRlcm92ZXInLCAoKSA9PiB7XG4gICAgICBidG5CZy5zZXRGaWxsU3R5bGUoMHhiYTVmMjYpO1xuICAgICAgYnRuQmcuc2V0U2NhbGUoMS4wNCk7XG4gICAgICBidG5UZXh0LnNldFNjYWxlKDEuMDQpO1xuICAgIH0pO1xuICAgIGJ0bkJnLm9uKCdwb2ludGVyb3V0JywgKCkgPT4ge1xuICAgICAgYnRuQmcuc2V0RmlsbFN0eWxlKDB4OWI0ZDFmKTtcbiAgICAgIGJ0bkJnLnNldFNjYWxlKDEpO1xuICAgICAgYnRuVGV4dC5zZXRTY2FsZSgxKTtcbiAgICB9KTtcbiAgICBidG5CZy5vbigncG9pbnRlcmRvd24nLCAoKSA9PiB0aGlzLnN0YXJ0R2FtZSgpKTtcblxuICAgIGNvbnN0IGNyZWRpdCA9IHRoaXMuYWRkLnRleHQoMCwgMTIyLCAnQ3JlYWRvIHBvciBKb2huIENoYXJjb3MnLCB7XG4gICAgICBmb250RmFtaWx5OiAnU2lsa3NjcmVlbiwgbW9ub3NwYWNlJyxcbiAgICAgIGZvbnRTaXplOiAnMTNweCcsXG4gICAgICBjb2xvcjogJyNmZmQyN2EnLFxuICAgICAgc3Ryb2tlOiAnIzFhMGYwNicsXG4gICAgICBzdHJva2VUaGlja25lc3M6IDMsXG4gICAgfSkuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICB0aGlzLmNhcmRDb250YWluZXIuYWRkKFtwYW5lbEJnLCBjb21wYXNzTCwgY3Jvc3NSLCB0aXRsZSwgc3VidGl0bGUsIGRlc2MsIGJ0bkJnLCBidG5UZXh0LCBjcmVkaXRdKTtcblxuICAgIC8vIEFuaW1hdGVkIGV4cGVkaXRpb24gcGFyYWRlIGFsb25nIHRoZSBib3R0b21cbiAgICB0aGlzLnBhcmFkZUNvbnRhaW5lciA9IHRoaXMuYWRkLmNvbnRhaW5lcih3IC8gMiwgaCAtIDU0KTtcbiAgICBjb25zdCBzdHJpcCA9IHRoaXMuYWRkLnJlY3RhbmdsZSgwLCAxNiwgMTYwMCwgNjQsIDB4MjIxNTBiLCAwLjg1KS5zZXRTdHJva2VTdHlsZSgyLCAweDhmNjYzNSk7XG4gICAgdGhpcy5wYXJhZGVDb250YWluZXIuYWRkKHN0cmlwKTtcblxuICAgIGNvbnN0IGNhc3QgPSBbXG4gICAgICB7IGtleXM6IFsnY2xlbWVudGVfd2FsazEnLCAnY2xlbWVudGVfd2FsazInXSwgb2Zmc2V0OiAtMTgwIH0sXG4gICAgICB7IGtleXM6IFsnam9hcXVpbl93YWxrMScsICdqb2FxdWluX3dhbGsyJ10sIG9mZnNldDogLTkwIH0sXG4gICAgICB7IGtleXM6IFsnbWVyY2VkZXNfd2FsazEnLCAnbWVyY2VkZXNfd2FsazInXSwgb2Zmc2V0OiAwIH0sXG4gICAgICB7IGtleXM6IFsncGVkcm9fd2FsazEnLCAncGVkcm9fd2FsazInXSwgb2Zmc2V0OiA5MCB9LFxuICAgICAgeyBrZXlzOiBbJ21hdGVvX2lkbGUnLCAnbWF0ZW9fd2FsazInXSwgb2Zmc2V0OiAxODUgfSxcbiAgICBdO1xuICAgIGZvciAoY29uc3QgYyBvZiBjYXN0KSB7XG4gICAgICBjb25zdCBzcCA9IHRoaXMuYWRkLmltYWdlKGMub2Zmc2V0LCAyOCwgYy5rZXlzWzBdKS5zZXRPcmlnaW4oMC41LCAxKTtcbiAgICAgIGNvbnN0IHNjYWxlID0gNjggLyBNYXRoLm1heCgxLCBzcC5oZWlnaHQpO1xuICAgICAgc3Auc2V0U2NhbGUoc2NhbGUpO1xuICAgICAgdGhpcy5wYXJhZGVDb250YWluZXIuYWRkKHNwKTtcbiAgICAgIHRoaXMud2Fsa2Vycy5wdXNoKHsgc3ByaXRlOiBzcCwga2V5czogYy5rZXlzLCBiYXNlT2Zmc2V0OiBjLm9mZnNldCB9KTtcbiAgICB9XG5cbiAgICAvLyBLZXlib2FyZCBzdGFydFxuICAgIHRoaXMuaW5wdXQua2V5Ym9hcmQ/Lm9uKCdrZXlkb3duLVNQQUNFJywgKCkgPT4gdGhpcy5zdGFydEdhbWUoKSk7XG4gICAgdGhpcy5pbnB1dC5rZXlib2FyZD8ub24oJ2tleWRvd24tRU5URVInLCAoKSA9PiB0aGlzLnN0YXJ0R2FtZSgpKTtcblxuICAgIHRoaXMubGF5b3V0KHcsIGgpO1xuICAgIHRoaXMub25SZXNpemVCb3VuZCA9ICgpID0+IHRoaXMubGF5b3V0KHRoaXMuc2NhbGUud2lkdGgsIHRoaXMuc2NhbGUuaGVpZ2h0KTtcbiAgICB0aGlzLnNjYWxlLm9uKCdyZXNpemUnLCB0aGlzLm9uUmVzaXplQm91bmQpO1xuICAgIHRoaXMuZXZlbnRzLm9uY2UoJ3NodXRkb3duJywgKCkgPT4ge1xuICAgICAgaWYgKHRoaXMub25SZXNpemVCb3VuZCkgdGhpcy5zY2FsZS5vZmYoJ3Jlc2l6ZScsIHRoaXMub25SZXNpemVCb3VuZCk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGxheW91dCh3OiBudW1iZXIsIGg6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHNjYWxlQ292ZXIgPSBNYXRoLm1heCh3IC8gMTkyMCwgaCAvIDEyNTIpICogMS4wNjtcbiAgICB0aGlzLm1hcEJnLnNldFBvc2l0aW9uKHcgLyAyLCBoIC8gMikuc2V0U2NhbGUoc2NhbGVDb3Zlcik7XG4gICAgdGhpcy52ZWlsLnNldFBvc2l0aW9uKHcgLyAyLCBoIC8gMikuc2V0U2l6ZSh3LCBoKTtcblxuICAgIC8vIFNjYWxlIGNhcmQgZ3JhY2VmdWxseSBvbiBjb21wYWN0IG1vYmlsZSBsYW5kc2NhcGUgKDg0NHgzOTApXG4gICAgY29uc3QgY2FyZFNjYWxlID0gTWF0aC5taW4oMSwgKHcgLSAzMikgLyA2MjAsIChoIC0gOTApIC8gMzEwKTtcbiAgICB0aGlzLmNhcmRDb250YWluZXIuc2V0UG9zaXRpb24odyAvIDIsIGggKiAoaCA8IDQ1MCA/IDAuNDIgOiAwLjQzKSkuc2V0U2NhbGUoY2FyZFNjYWxlKTtcblxuICAgIGNvbnN0IHBhcmFkZVNjYWxlID0gTWF0aC5taW4oMSwgaCA8IDQ1MCA/IDAuNzIgOiAxKTtcbiAgICB0aGlzLnBhcmFkZUNvbnRhaW5lci5zZXRQb3NpdGlvbih3IC8gMiwgaCAtIChoIDwgNDUwID8gMzQgOiA0OCkpLnNldFNjYWxlKHBhcmFkZVNjYWxlKTtcbiAgfVxuXG4gIHByaXZhdGUgc3RhcnRHYW1lKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLl9zdGFydGluZykgcmV0dXJuO1xuICAgIHRoaXMuX3N0YXJ0aW5nID0gdHJ1ZTtcbiAgICBnYW1lQXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICBnYW1lQXVkaW8ucGxheVNmeCgndWknKTtcbiAgICBpZiAod2luZG93LmdhbWUpIHtcbiAgICAgIHdpbmRvdy5nYW1lLnN0YXRlLnNjb3JlID0gY2FtcGFpZ24uc2NvcmU7XG4gICAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5saXZlcyA9IGNhbXBhaWduLnJlc291cmNlcy52aWRhO1xuICAgIH1cbiAgICB0aGlzLnNjZW5lLnN0YXJ0KCdJbnRyb1NjZW5lJyk7XG4gIH1cblxuICB1cGRhdGUoX3RpbWU6IG51bWJlciwgZGVsdGE6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGR0ID0gTWF0aC5taW4oZGVsdGEsIDUwKSAvIDEwMDA7XG4gICAgdGhpcy5hbmltVGltZXIgKz0gZHQ7XG5cbiAgICAvLyBHZW50bGUgcGFyYWxsYXggZHJpZnQgb2YgbWFwXG4gICAgdGhpcy5tYXBCZy54ID0gdGhpcy5zY2FsZS53aWR0aCAvIDIgKyBNYXRoLnNpbih0aGlzLmFuaW1UaW1lciAqIDAuMzUpICogMTg7XG4gICAgdGhpcy5tYXBCZy55ID0gdGhpcy5zY2FsZS5oZWlnaHQgLyAyICsgTWF0aC5jb3ModGhpcy5hbmltVGltZXIgKiAwLjI1KSAqIDEwO1xuXG4gICAgLy8gQW5pbWF0ZSBtYXJjaGluZyBwYXJ0eVxuICAgIGNvbnN0IGZyYW1lSWR4ID0gTWF0aC5mbG9vcih0aGlzLmFuaW1UaW1lciAqIDQuNSkgJSAyO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdGhpcy53YWxrZXJzLmxlbmd0aDsgaSsrKSB7XG4gICAgICBjb25zdCB3ID0gdGhpcy53YWxrZXJzW2ldO1xuICAgICAgdy5zcHJpdGUuc2V0VGV4dHVyZSh3LmtleXNbZnJhbWVJZHhdKTtcbiAgICAgIHcuc3ByaXRlLnkgPSAyOCAtIE1hdGguYWJzKE1hdGguc2luKHRoaXMuYW5pbVRpbWVyICogNyArIGkgKiAwLjkpKSAqIDQ7XG4gICAgfVxuICB9XG59XG4iLCAiZXhwb3J0IHR5cGUgR2FtZVNjcmVlbiA9ICd0aXRsZScgfCAnaW50cm8nIHwgJ21hcCcgfCAncGxheWluZycgfCAnZ2FtZW92ZXInIHwgJ3ZpY3RvcnknO1xuXG5leHBvcnQgdHlwZSBMZXZlbElkID0gMSB8IDIgfCAzIHwgNCB8IDUgfCA2O1xuXG5leHBvcnQgaW50ZXJmYWNlIFJlc291cmNlcyB7XG4gIHZpZGE6IG51bWJlcjsgICAgICAgICAvLyAwLi4xMDAgKFZpZGEgLyBcdTAwQzFuaW1vKVxuICBjb21pZGE6IG51bWJlcjsgICAgICAgLy8gMC4uMTAwIChDb21pZGEpXG4gIGhlcnJhbWllbnRhczogbnVtYmVyOyAvLyAwLi4xMDAgKEhlcnJhbWllbnRhcylcbn1cblxuZXhwb3J0IGludGVyZmFjZSBDYW1wYWlnblN0YXRlIHtcbiAgY29tcGxldGVkTGV2ZWxzOiBudW1iZXJbXTtcbiAgY3VycmVudE5vZGU6IG51bWJlcjtcbiAgc2NvcmU6IG51bWJlcjtcbiAgcmVzb3VyY2VzOiBSZXNvdXJjZXM7XG4gIHBhcnR5Tm9ybVg6IG51bWJlcjtcbiAgcGFydHlOb3JtWTogbnVtYmVyO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFdpbmRvd0dhbWVTdGF0ZSB7XG4gIHNjcmVlbjogR2FtZVNjcmVlbjtcbiAgc2NvcmU6IG51bWJlcjtcbiAgbGl2ZXM6IG51bWJlcjtcbiAgbGV2ZWw6IG51bWJlcjtcbiAgY29tcGxldGVkTGV2ZWxzOiBudW1iZXJbXTtcbiAgcmVzb3VyY2VzOiBSZXNvdXJjZXM7XG4gIHBsYXllcjogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHwgbnVsbDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBHYW1lSGFuZGxlIHtcbiAgc3RhdGU6IFdpbmRvd0dhbWVTdGF0ZTtcbiAgc2ltKHNlY29uZHM6IG51bWJlcik6IHZvaWQ7XG4gIHBhdXNlKCk6IHZvaWQ7XG4gIHJlc3VtZSgpOiB2b2lkO1xuICBlbnRlckxldmVsKGxldmVsSWQ6IExldmVsSWQpOiB2b2lkO1xuICBjb21wbGV0ZUN1cnJlbnRMZXZlbCgpOiB2b2lkO1xuICB1bmxvY2tBbGwoKTogdm9pZDtcbn1cblxuZGVjbGFyZSBnbG9iYWwge1xuICBpbnRlcmZhY2UgV2luZG93IHtcbiAgICBnYW1lPzogR2FtZUhhbmRsZTtcbiAgfVxufVxuXG5leHBvcnQgY29uc3QgSU5JVElBTF9DQU1QQUlHTjogQ2FtcGFpZ25TdGF0ZSA9IHtcbiAgY29tcGxldGVkTGV2ZWxzOiBbXSxcbiAgY3VycmVudE5vZGU6IDEsXG4gIHNjb3JlOiAwLFxuICByZXNvdXJjZXM6IHtcbiAgICB2aWRhOiA5MCxcbiAgICBjb21pZGE6IDgwLFxuICAgIGhlcnJhbWllbnRhczogNzUsXG4gIH0sXG4gIHBhcnR5Tm9ybVg6IDAuMTY1LFxuICBwYXJ0eU5vcm1ZOiAwLjIwNSxcbn07XG5cbmV4cG9ydCBjb25zdCBjYW1wYWlnbjogQ2FtcGFpZ25TdGF0ZSA9IHtcbiAgY29tcGxldGVkTGV2ZWxzOiBbXSxcbiAgY3VycmVudE5vZGU6IDEsXG4gIHNjb3JlOiAwLFxuICByZXNvdXJjZXM6IHsgLi4uSU5JVElBTF9DQU1QQUlHTi5yZXNvdXJjZXMgfSxcbiAgcGFydHlOb3JtWDogSU5JVElBTF9DQU1QQUlHTi5wYXJ0eU5vcm1YLFxuICBwYXJ0eU5vcm1ZOiBJTklUSUFMX0NBTVBBSUdOLnBhcnR5Tm9ybVksXG59O1xuXG5leHBvcnQgZnVuY3Rpb24gcmVzZXRDYW1wYWlnbigpOiB2b2lkIHtcbiAgY2FtcGFpZ24uY29tcGxldGVkTGV2ZWxzID0gW107XG4gIGNhbXBhaWduLmN1cnJlbnROb2RlID0gMTtcbiAgY2FtcGFpZ24uc2NvcmUgPSAwO1xuICBjYW1wYWlnbi5yZXNvdXJjZXMgPSB7IC4uLklOSVRJQUxfQ0FNUEFJR04ucmVzb3VyY2VzIH07XG4gIGNhbXBhaWduLnBhcnR5Tm9ybVggPSBJTklUSUFMX0NBTVBBSUdOLnBhcnR5Tm9ybVg7XG4gIGNhbXBhaWduLnBhcnR5Tm9ybVkgPSBJTklUSUFMX0NBTVBBSUdOLnBhcnR5Tm9ybVk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjbGFtcFJlc291cmNlKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBNYXRoLm1heCgwLCBNYXRoLm1pbigxMDAsIE1hdGgucm91bmQodikpKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGlzTGV2ZWxVbmxvY2tlZChpZDogTGV2ZWxJZCk6IGJvb2xlYW4ge1xuICBpZiAoaWQgPT09IDEpIHJldHVybiB0cnVlO1xuICBpZiAoaWQgPD0gNSkgcmV0dXJuIGNhbXBhaWduLmNvbXBsZXRlZExldmVscy5pbmNsdWRlcyhpZCAtIDEpO1xuICAvLyBNZXRhIENNLiBTQU4gTFVJUyB1bmxvY2tzIG9uY2UgYWxsIDUgbGV2ZWxzIGFyZSBjb21wbGV0ZWRcbiAgcmV0dXJuIFsxLCAyLCAzLCA0LCA1XS5ldmVyeSgobikgPT4gY2FtcGFpZ24uY29tcGxldGVkTGV2ZWxzLmluY2x1ZGVzKG4pKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIG1hcmtMZXZlbENvbXBsZXRlKGlkOiBudW1iZXIsIGJvbnVzU2NvcmU6IG51bWJlcik6IHZvaWQge1xuICBpZiAoIWNhbXBhaWduLmNvbXBsZXRlZExldmVscy5pbmNsdWRlcyhpZCkpIHtcbiAgICBjYW1wYWlnbi5jb21wbGV0ZWRMZXZlbHMucHVzaChpZCk7XG4gICAgY2FtcGFpZ24uY29tcGxldGVkTGV2ZWxzLnNvcnQoKGEsIGIpID0+IGEgLSBiKTtcbiAgfVxuICBjYW1wYWlnbi5zY29yZSArPSBib251c1Njb3JlO1xuICBpZiAoaWQgPCA1KSB7XG4gICAgY2FtcGFpZ24uY3VycmVudE5vZGUgPSBNYXRoLm1heChjYW1wYWlnbi5jdXJyZW50Tm9kZSwgaWQgKyAxKTtcbiAgfSBlbHNlIGlmIChpZCA9PT0gNSkge1xuICAgIGNhbXBhaWduLmN1cnJlbnROb2RlID0gNjtcbiAgfVxufVxuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB7IGdhbWVBdWRpbyB9IGZyb20gJy4uL2F1ZGlvJztcbmltcG9ydCB7IGNhbXBhaWduIH0gZnJvbSAnLi4vdHlwZXMnO1xuXG5pbnRlcmZhY2UgSW50cm9QYWdlQ29uZmlnIHtcbiAgYmFkZ2U6IHN0cmluZztcbiAgdGl0bGU6IHN0cmluZztcbiAgYm9keTogc3RyaW5nO1xuICBwb3NlS2V5OiBzdHJpbmc7XG59XG5cbmNvbnN0IElOVFJPX1BBR0VTOiBJbnRyb1BhZ2VDb25maWdbXSA9IFtcbiAge1xuICAgIGJhZGdlOiAnQ1JcdTAwRDNOSUNBIERFIExBIEVYUEVESUNJXHUwMEQzTiBcdTAwQjcgMTg3NSAtIDE4ODInLFxuICAgIHRpdGxlOiAnRWwgaW5pY2lvIGRlIFNhbiBMdWlzICgxODc1IC0gMTg4MiknLFxuICAgIGJvZHk6XG4gICAgICAnXHUwMEFCXHUwMEExQmllbnZlbmlkb3MsIHZpYWplcm9zISBFbiAxODc1IHBhcnRpbW9zIHBvciBsYXMgbW9udGFcdTAwRjFhcyB5IHJcdTAwRURvcyBkZSBBbnRpb3F1aWEgY29uIGVsIHN1ZVx1MDBGMW8gZGUgZnVuZGFyIHVuIG51ZXZvIGhvZ2FyOiBlbCBwdWVibG8gZGUgU2FuIEx1aXMuXFxuXFxuTm8gY2FtaW5vIHNvbG86IGp1bnRvIGEgbVx1MDBFRCBtYXJjaGFuIHZhbGllbnRlcyBwaW9uZXJvcyBsaXN0b3MgcGFyYSBhYnJpciB0cm9jaGEgZW50cmUgbGEgc2VsdmEsIGxvcyByXHUwMEVEb3MgeSBsYSBuZWJsaW5hLlx1MDBCQicsXG4gICAgcG9zZUtleTogJ2NsZW1lbnRlX3N0YWZmJyxcbiAgfSxcbiAge1xuICAgIGJhZGdlOiAnQ1x1MDBEM01PIEpVR0FSIFx1MDBCNyBFTCBNQVBBIFkgTE9TIFJFQ1VSU09TJyxcbiAgICB0aXRsZTogJ1JlY29ycmUgbGEgcnV0YSB5IGN1aWRhIGEgbGEgZXhwZWRpY2lcdTAwRjNuJyxcbiAgICBib2R5OlxuICAgICAgJ1x1MDBBQlNpZ3VlIGVsIGNhbWlubyBwdW50ZWFkbyBlbiBlbCBtYXBhIHBhcmEgdmlzaXRhciBsb3MgNSBoaXRvcyBoaXN0XHUwMEYzcmljb3MsIGRlc2RlIEJ1ZW5vcyBBaXJlcyBoYXN0YSBFbCBQcm9kaWdpby4gQWwgY29tcGxldGFybG9zIHRvZG9zLCBkZXNibG9xdWVhclx1MDBFMXMgbGEgZnVuZGFjaVx1MDBGM24gZGUgQ00uIFNhbiBMdWlzLlx1MDBCQicsXG4gICAgcG9zZUtleTogJ2NsZW1lbnRlX2lkbGUnLFxuICB9LFxuICB7XG4gICAgYmFkZ2U6ICdDXHUwMEQzTU8gSlVHQVIgXHUwMEI3IExPUyBNSU5JSlVFR09TJyxcbiAgICB0aXRsZTogJ1N1cGVyYSBjYWRhIGRlc2FmXHUwMEVEbyBoaXN0XHUwMEYzcmljbycsXG4gICAgYm9keTpcbiAgICAgICdcdTAwQUJFbiBjYWRhIGx1Z2FyIHZpdmlyXHUwMEUxcyB1bmEgYXZlbnR1cmEgZGlzdGludGE6IHJldW5pciBwcm92aXNpb25lcywgZGVzcGVqYXIgZGVycnVtYmVzIGNvbiBlbCBoYWNoYSBkZWwgTWFlc3RybyBQZWRybywgY3J1emFyIHJcdTAwRURvcywgY29uc3RydWlyIHVuIHB1ZW50ZSB5IGJ1c2NhciBwbGFudGFzIG1lZGljaW5hbGVzLlx1MDBCQicsXG4gICAgcG9zZUtleTogJ2NsZW1lbnRlX3dhdmUnLFxuICB9LFxuXTtcblxuZXhwb3J0IGNsYXNzIEludHJvU2NlbmUgZXh0ZW5kcyBQaGFzZXIuU2NlbmUge1xuICBwcml2YXRlIHBhZ2VJbmRleCA9IDA7XG4gIHByaXZhdGUgX2ZpbmlzaGluZyA9IGZhbHNlO1xuICBwcml2YXRlIGFuaW1UaW1lciA9IDA7XG5cbiAgcHJpdmF0ZSBtYXBCZyE6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgcHJpdmF0ZSB2ZWlsITogUGhhc2VyLkdhbWVPYmplY3RzLlJlY3RhbmdsZTtcbiAgcHJpdmF0ZSBjYXJkQ29udGFpbmVyITogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcblxuICBwcml2YXRlIGJhZGdlVGV4dCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIHRpdGxlVGV4dCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIGJvZHlUZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgY2xlbWVudGVQb3NlITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuXG4gIHByaXZhdGUgcGFnZVZpc3VhbHM6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXJbXSA9IFtdO1xuICBwcml2YXRlIHBhZ2VEb3RzOiBQaGFzZXIuR2FtZU9iamVjdHMuQXJjW10gPSBbXTtcbiAgcHJpdmF0ZSBwYWdlQ291bnRlclRleHQhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcblxuICBwcml2YXRlIGJhY2tCdG5CZyE6IFBoYXNlci5HYW1lT2JqZWN0cy5SZWN0YW5nbGU7XG4gIHByaXZhdGUgYmFja0J0blRleHQhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcHJpdmF0ZSBuZXh0QnRuQmchOiBQaGFzZXIuR2FtZU9iamVjdHMuUmVjdGFuZ2xlO1xuICBwcml2YXRlIG5leHRCdG5UZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG5cbiAgcHJpdmF0ZSBvblJlc2l6ZUJvdW5kPzogKCkgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICBzdXBlcignSW50cm9TY2VuZScpO1xuICB9XG5cbiAgaW5pdCgpOiB2b2lkIHtcbiAgICB0aGlzLnBhZ2VJbmRleCA9IDA7XG4gICAgdGhpcy5fZmluaXNoaW5nID0gZmFsc2U7XG4gICAgdGhpcy5hbmltVGltZXIgPSAwO1xuICAgIHRoaXMucGFnZVZpc3VhbHMgPSBbXTtcbiAgICB0aGlzLnBhZ2VEb3RzID0gW107XG4gIH1cblxuICBjcmVhdGUoKTogdm9pZCB7XG4gICAgaWYgKHdpbmRvdy5nYW1lKSB7XG4gICAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5zY3JlZW4gPSAnaW50cm8nO1xuICAgICAgd2luZG93LmdhbWUuc3RhdGUubGV2ZWwgPSAwO1xuICAgICAgd2luZG93LmdhbWUuc3RhdGUuc2NvcmUgPSBjYW1wYWlnbi5zY29yZTtcbiAgICAgIHdpbmRvdy5nYW1lLnN0YXRlLmxpdmVzID0gY2FtcGFpZ24ucmVzb3VyY2VzLnZpZGE7XG4gICAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5wbGF5ZXIgPSBudWxsO1xuICAgIH1cblxuICAgIGNvbnN0IHcgPSB0aGlzLnNjYWxlLndpZHRoO1xuICAgIGNvbnN0IGggPSB0aGlzLnNjYWxlLmhlaWdodDtcblxuICAgIC8vIExpdmUgaWxsdXN0cmF0ZWQgbWFwIGJhY2tkcm9wIHdpdGggd2FybSBkYXJrIHZlaWxcbiAgICB0aGlzLm1hcEJnID0gdGhpcy5hZGQuaW1hZ2UodyAvIDIsIGggLyAyLCAnbWFwYV9zYW5fbHVpcycpLnNldE9yaWdpbigwLjUpO1xuICAgIHRoaXMudmVpbCA9IHRoaXMuYWRkLnJlY3RhbmdsZSh3IC8gMiwgaCAvIDIsIHcsIGgsIDB4MTgxMDA4LCAwLjY4KTtcblxuICAgIC8vIE1haW4gcGFyY2htZW50L3dvb2QgY2FyZCBjb250YWluZXIgKGRlc2lnbiBzaXplOiA3NjAgeCA0MTYpXG4gICAgdGhpcy5jYXJkQ29udGFpbmVyID0gdGhpcy5hZGQuY29udGFpbmVyKHcgLyAyLCBoIC8gMik7XG5cbiAgICBjb25zdCBwYW5lbEJnID0gdGhpcy5hZGQuZ3JhcGhpY3MoKTtcbiAgICBwYW5lbEJnLmZpbGxTdHlsZSgweDJjMWMwZiwgMC45Nik7XG4gICAgcGFuZWxCZy5maWxsUm91bmRlZFJlY3QoLTM4MCwgLTIwOCwgNzYwLCA0MTYsIDE0KTtcbiAgICBwYW5lbEJnLmxpbmVTdHlsZSg0LCAweGQ4YWI1OCwgMSk7XG4gICAgcGFuZWxCZy5zdHJva2VSb3VuZGVkUmVjdCgtMzgwLCAtMjA4LCA3NjAsIDQxNiwgMTQpO1xuICAgIHBhbmVsQmcubGluZVN0eWxlKDIsIDB4N2E1MTI4LCAwLjkpO1xuICAgIHBhbmVsQmcuc3Ryb2tlUm91bmRlZFJlY3QoLTM3MCwgLTE5OCwgNzQwLCAzOTYsIDEwKTtcblxuICAgIC8vIFRvcCAmIGJvdHRvbSBkaXZpZGVyIHJ1bGVzXG4gICAgcGFuZWxCZy5saW5lU3R5bGUoMS41LCAweDhhNjEzMywgMC44NSk7XG4gICAgcGFuZWxCZy5saW5lQmV0d2VlbigtMzUyLCAtMTQ4LCAzNTIsIC0xNDgpO1xuICAgIHBhbmVsQmcubGluZUJldHdlZW4oLTM1MiwgMTM0LCAzNTIsIDEzNCk7XG5cbiAgICAvLyBIZWFkZXIgaWNvbnMgJiBiYWRnZVxuICAgIGNvbnN0IGNyb3NzTCA9IHRoaXMuYWRkLmltYWdlKC0zMzgsIC0xNzQsICd1aV9jcm9zcycpLnNldERpc3BsYXlTaXplKDI2LCAzMCk7XG4gICAgY29uc3QgY29tcGFzc1IgPSB0aGlzLmFkZC5pbWFnZSgzMzgsIC0xNzQsICd1aV9jb21wYXNzJykuc2V0RGlzcGxheVNpemUoMzAsIDMwKTtcbiAgICB0aGlzLmJhZGdlVGV4dCA9IHRoaXMuYWRkLnRleHQoMCwgLTE3NCwgJycsIHtcbiAgICAgIGZvbnRGYW1pbHk6ICdTaWxrc2NyZWVuLCBtb25vc3BhY2UnLFxuICAgICAgZm9udFNpemU6ICcxM3B4JyxcbiAgICAgIGNvbG9yOiAnI2ZmZDI3YScsXG4gICAgICBzdHJva2U6ICcjMWEwZjA2JyxcbiAgICAgIHN0cm9rZVRoaWNrbmVzczogMyxcbiAgICB9KS5zZXRPcmlnaW4oMC41KTtcblxuICAgIC8vIExlZnQgY29sdW1uOiBQYWRyZSBDbGVtZW50ZSBwb3J0cmFpdCArIGFuaW1hdGVkIGZ1bGwtYm9keSBzcHJpdGVcbiAgICBjb25zdCBsZWZ0RnJhbWUgPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIGxlZnRGcmFtZS5maWxsU3R5bGUoMHgyMDEzMGEsIDAuOTIpO1xuICAgIGxlZnRGcmFtZS5maWxsUm91bmRlZFJlY3QoLTM1NCwgLTEzNCwgMTU4LCAyNTQsIDEwKTtcbiAgICBsZWZ0RnJhbWUubGluZVN0eWxlKDIsIDB4YTg3YzNlLCAwLjk1KTtcbiAgICBsZWZ0RnJhbWUuc3Ryb2tlUm91bmRlZFJlY3QoLTM1NCwgLTEzNCwgMTU4LCAyNTQsIDEwKTtcblxuICAgIGNvbnN0IHBvcnRyYWl0RnJhbWUgPSB0aGlzLmFkZC5yZWN0YW5nbGUoLTI3NSwgLTc2LCA5NCwgOTQsIDB4M2IyNjE1KVxuICAgICAgLnNldFN0cm9rZVN0eWxlKDIuNSwgMHhlOGJjNjYpO1xuICAgIGNvbnN0IHBvcnRyYWl0SW1nID0gdGhpcy5hZGQuaW1hZ2UoLTI3NSwgLTc2LCAncG9ydHJhaXRfY2xlbWVudGUnKS5zZXREaXNwbGF5U2l6ZSg4NiwgODYpO1xuXG4gICAgY29uc3Qgc3BlYWtlck5hbWVCZyA9IHRoaXMuYWRkLnJlY3RhbmdsZSgtMjc1LCAtMTgsIDE0MiwgMjIsIDB4M2IyNDEzKVxuICAgICAgLnNldFN0cm9rZVN0eWxlKDEuNSwgMHhjODliNTIpO1xuICAgIGNvbnN0IHNwZWFrZXJOYW1lID0gdGhpcy5hZGQudGV4dCgtMjc1LCAtMTgsICdQQURSRSBDTEVNRU5URScsIHtcbiAgICAgIGZvbnRGYW1pbHk6ICdTaWxrc2NyZWVuLCBtb25vc3BhY2UnLFxuICAgICAgZm9udFNpemU6ICcxMHB4JyxcbiAgICAgIGNvbG9yOiAnI2ZmZGY4YycsXG4gICAgfSkuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICBjb25zdCBwb3NlU2hhZG93ID0gdGhpcy5hZGQuZWxsaXBzZSgtMjc1LCAxMDIsIDU0LCAxNCwgMHgwMDAwMDAsIDAuNDIpO1xuICAgIHRoaXMuY2xlbWVudGVQb3NlID0gdGhpcy5hZGQuaW1hZ2UoLTI3NSwgMTAyLCAnY2xlbWVudGVfc3RhZmYnKS5zZXRPcmlnaW4oMC41LCAxKTtcbiAgICB0aGlzLnNjYWxlUG9zZVNwcml0ZSgpO1xuXG4gICAgLy8gUmlnaHQgY29sdW1uOiBUaXRsZSArIGRpYWxvZ3VlIHRleHRcbiAgICB0aGlzLnRpdGxlVGV4dCA9IHRoaXMuYWRkLnRleHQoLTE3OCwgLTEzMCwgJycsIHtcbiAgICAgIGZvbnRGYW1pbHk6ICdTcGVjdHJhbCwgR2VvcmdpYSwgc2VyaWYnLFxuICAgICAgZm9udFNpemU6ICcyM3B4JyxcbiAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgY29sb3I6ICcjZmZkZjhjJyxcbiAgICAgIHN0cm9rZTogJyMxYTBmMDYnLFxuICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA0LFxuICAgIH0pLnNldE9yaWdpbigwLCAwKTtcblxuICAgIHRoaXMuYm9keVRleHQgPSB0aGlzLmFkZC50ZXh0KC0xNzgsIC05NiwgJycsIHtcbiAgICAgIGZvbnRGYW1pbHk6ICdWYXJlbGFSb3VuZCwgc2Fucy1zZXJpZicsXG4gICAgICBmb250U2l6ZTogJzE1cHgnLFxuICAgICAgY29sb3I6ICcjZjVlOGQwJyxcbiAgICAgIHdvcmRXcmFwOiB7IHdpZHRoOiA1MjYgfSxcbiAgICAgIGxpbmVTcGFjaW5nOiA0LFxuICAgIH0pLnNldE9yaWdpbigwLCAwKTtcblxuICAgIHRoaXMuY2FyZENvbnRhaW5lci5hZGQoW1xuICAgICAgcGFuZWxCZywgY3Jvc3NMLCBjb21wYXNzUiwgdGhpcy5iYWRnZVRleHQsXG4gICAgICBsZWZ0RnJhbWUsIHBvcnRyYWl0RnJhbWUsIHBvcnRyYWl0SW1nLCBzcGVha2VyTmFtZUJnLCBzcGVha2VyTmFtZSwgcG9zZVNoYWRvdywgdGhpcy5jbGVtZW50ZVBvc2UsXG4gICAgICB0aGlzLnRpdGxlVGV4dCwgdGhpcy5ib2R5VGV4dCxcbiAgICBdKTtcblxuICAgIC8vIEJ1aWxkIHBlci1wYWdlIGlsbHVzdHJhdGVkIGxvd2VyIHBhbmVsc1xuICAgIHRoaXMuYnVpbGRQYWdlMVZpc3VhbHMoKTtcbiAgICB0aGlzLmJ1aWxkUGFnZTJWaXN1YWxzKCk7XG4gICAgdGhpcy5idWlsZFBhZ2UzVmlzdWFscygpO1xuXG4gICAgLy8gQm90dG9tIG5hdmlnYXRpb24gY29udHJvbHNcbiAgICB0aGlzLmJ1aWxkTmF2QmFyKCk7XG5cbiAgICAvLyBLZXlib2FyZCBuYXZpZ2F0aW9uXG4gICAgdGhpcy5pbnB1dC5rZXlib2FyZD8ub24oJ2tleWRvd24tU1BBQ0UnLCAoKSA9PiB0aGlzLm5leHRQYWdlKCkpO1xuICAgIHRoaXMuaW5wdXQua2V5Ym9hcmQ/Lm9uKCdrZXlkb3duLUVOVEVSJywgKCkgPT4gdGhpcy5uZXh0UGFnZSgpKTtcbiAgICB0aGlzLmlucHV0LmtleWJvYXJkPy5vbigna2V5ZG93bi1SSUdIVCcsICgpID0+IHRoaXMubmV4dFBhZ2UoKSk7XG4gICAgdGhpcy5pbnB1dC5rZXlib2FyZD8ub24oJ2tleWRvd24tTEVGVCcsICgpID0+IHRoaXMucHJldlBhZ2UoKSk7XG4gICAgdGhpcy5pbnB1dC5rZXlib2FyZD8ub24oJ2tleWRvd24tRVNDJywgKCkgPT4gdGhpcy5nb1RvTWFwKCkpO1xuXG4gICAgdGhpcy5yZW5kZXJQYWdlKCk7XG4gICAgdGhpcy5sYXlvdXQodywgaCk7XG5cbiAgICB0aGlzLm9uUmVzaXplQm91bmQgPSAoKSA9PiB0aGlzLmxheW91dCh0aGlzLnNjYWxlLndpZHRoLCB0aGlzLnNjYWxlLmhlaWdodCk7XG4gICAgdGhpcy5zY2FsZS5vbigncmVzaXplJywgdGhpcy5vblJlc2l6ZUJvdW5kKTtcbiAgICB0aGlzLmV2ZW50cy5vbmNlKCdzaHV0ZG93bicsICgpID0+IHtcbiAgICAgIGlmICh0aGlzLm9uUmVzaXplQm91bmQpIHRoaXMuc2NhbGUub2ZmKCdyZXNpemUnLCB0aGlzLm9uUmVzaXplQm91bmQpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBzY2FsZVBvc2VTcHJpdGUoKTogdm9pZCB7XG4gICAgY29uc3QgdGFyZ2V0SCA9IDk2O1xuICAgIGNvbnN0IGggPSBNYXRoLm1heCgxLCB0aGlzLmNsZW1lbnRlUG9zZS5oZWlnaHQpO1xuICAgIHRoaXMuY2xlbWVudGVQb3NlLnNldFNjYWxlKHRhcmdldEggLyBoKTtcbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRQYWdlMVZpc3VhbHMoKTogdm9pZCB7XG4gICAgY29uc3QgYyA9IHRoaXMuYWRkLmNvbnRhaW5lcigwLCAwKTtcbiAgICBjb25zdCBjb21wYW5pb25zID0gW1xuICAgICAgeyBrZXk6ICdwb3J0cmFpdF9qb2FxdWluJywgbmFtZTogJ0RvbiBKb2FxdVx1MDBFRG4nLCByb2xlOiAnR3VcdTAwRURhIHkgYXJyaWVybycgfSxcbiAgICAgIHsga2V5OiAncG9ydHJhaXRfbWVyY2VkZXMnLCBuYW1lOiAnRG9cdTAwRjFhIE1lcmNlZGVzJywgcm9sZTogJ0N1cmFuZGVyYScgfSxcbiAgICAgIHsga2V5OiAncG9ydHJhaXRfcGVkcm8nLCBuYW1lOiAnTWFlc3RybyBQZWRybycsIHJvbGU6ICdDYXJwaW50ZXJvJyB9LFxuICAgICAgeyBrZXk6ICdwb3J0cmFpdF9tYXRlbycsIG5hbWU6ICdNYXRlbyB5IHBlcnJvJywgcm9sZTogJ0V4cGxvcmFkb3InIH0sXG4gICAgXTtcblxuICAgIGNvbnN0IHN0YXJ0WCA9IC0xMTQ7XG4gICAgY29uc3Qgc3RlcFggPSAxMzM7XG4gICAgY29uc3QgeSA9IDY2O1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb21wYW5pb25zLmxlbmd0aDsgaSsrKSB7XG4gICAgICBjb25zdCBjb21wID0gY29tcGFuaW9uc1tpXTtcbiAgICAgIGNvbnN0IGN4ID0gc3RhcnRYICsgaSAqIHN0ZXBYO1xuICAgICAgY29uc3QgYm94ID0gdGhpcy5hZGQucmVjdGFuZ2xlKGN4LCB5LCAxMjQsIDEwMCwgMHgyMDEzMGEsIDAuOTIpXG4gICAgICAgIC5zZXRTdHJva2VTdHlsZSgxLjUsIDB4OWM3MjNiKTtcbiAgICAgIGNvbnN0IHBpYyA9IHRoaXMuYWRkLmltYWdlKGN4LCB5IC0gMTgsIGNvbXAua2V5KS5zZXREaXNwbGF5U2l6ZSg1MCwgNTApO1xuICAgICAgY29uc3Qgbm0gPSB0aGlzLmFkZC50ZXh0KGN4LCB5ICsgMjAsIGNvbXAubmFtZSwge1xuICAgICAgICBmb250RmFtaWx5OiAnU2lsa3NjcmVlbiwgbW9ub3NwYWNlJyxcbiAgICAgICAgZm9udFNpemU6ICc5cHgnLFxuICAgICAgICBjb2xvcjogJyNmZmUwOTknLFxuICAgICAgfSkuc2V0T3JpZ2luKDAuNSk7XG4gICAgICBjb25zdCBybCA9IHRoaXMuYWRkLnRleHQoY3gsIHkgKyAzNiwgY29tcC5yb2xlLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdWYXJlbGFSb3VuZCwgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMTFweCcsXG4gICAgICAgIGNvbG9yOiAnI2Q4YzVhOCcsXG4gICAgICB9KS5zZXRPcmlnaW4oMC41KTtcbiAgICAgIGMuYWRkKFtib3gsIHBpYywgbm0sIHJsXSk7XG4gICAgfVxuXG4gICAgdGhpcy5jYXJkQ29udGFpbmVyLmFkZChjKTtcbiAgICB0aGlzLnBhZ2VWaXN1YWxzLnB1c2goYyk7XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkUGFnZTJWaXN1YWxzKCk6IHZvaWQge1xuICAgIGNvbnN0IGMgPSB0aGlzLmFkZC5jb250YWluZXIoMCwgMCk7XG4gICAgY29uc3QgY2FyZHMgPSBbXG4gICAgICB7XG4gICAgICAgIGljb25zOiBbJ3VpX2NvbXBhc3MnXSxcbiAgICAgICAgaGVhZGluZzogJ01PVkVSU0UgRU4gTUFQQScsXG4gICAgICAgIGRlc2M6ICdVc2EgRmxlY2hhcywgV0FTRCBvIHRvY2EgLyBoYXogY2xpYyBlbiBsYSBydXRhIG8gdW4gaGl0by4nLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWNvbnM6IFsndWlfcGluJ10sXG4gICAgICAgIGhlYWRpbmc6ICdFTlRSQVIgQUwgSElUTycsXG4gICAgICAgIGRlc2M6ICdBY1x1MDBFOXJjYXRlIGEgdW4gbHVnYXIgbGlicmUgeSBwdWxzYSBFc3BhY2lvLCBFbnRlciBvIFx1MDBBQlx1MDBBMUVOVFJBUiFcdTAwQkIuJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGljb25zOiBbJ3VpX2hlYXJ0JywgJ3VpX2Zvb2QnLCAndWlfYXhlJ10sXG4gICAgICAgIGhlYWRpbmc6ICczIFJFQ1VSU09TJyxcbiAgICAgICAgZGVzYzogJ0N1aWRhIHR1IFZpZGEvXHUwMEMxbmltbywgbGEgQ29taWRhIHkgbGFzIEhlcnJhbWllbnRhcy4nLFxuICAgICAgfSxcbiAgICBdO1xuXG4gICAgY29uc3Qgc3RhcnRYID0gLTkwO1xuICAgIGNvbnN0IHN0ZXBYID0gMTc2O1xuICAgIGNvbnN0IHkgPSA1NjtcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY2FyZHMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IGl0ZW0gPSBjYXJkc1tpXTtcbiAgICAgIGNvbnN0IGN4ID0gc3RhcnRYICsgaSAqIHN0ZXBYO1xuICAgICAgY29uc3QgYm94ID0gdGhpcy5hZGQucmVjdGFuZ2xlKGN4LCB5LCAxNjYsIDExOCwgMHgyMDEzMGEsIDAuOTIpXG4gICAgICAgIC5zZXRTdHJva2VTdHlsZSgxLjUsIDB4OWM3MjNiKTtcbiAgICAgIGMuYWRkKGJveCk7XG5cbiAgICAgIGlmIChpdGVtLmljb25zLmxlbmd0aCA9PT0gMSkge1xuICAgICAgICBjLmFkZCh0aGlzLmFkZC5pbWFnZShjeCwgeSAtIDM0LCBpdGVtLmljb25zWzBdKS5zZXREaXNwbGF5U2l6ZSgzMiwgMzIpKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGZvciAobGV0IGsgPSAwOyBrIDwgaXRlbS5pY29ucy5sZW5ndGg7IGsrKykge1xuICAgICAgICAgIGNvbnN0IGl4ID0gY3ggKyAoayAtIDEpICogMzI7XG4gICAgICAgICAgYy5hZGQodGhpcy5hZGQuaW1hZ2UoaXgsIHkgLSAzNCwgaXRlbS5pY29uc1trXSkuc2V0RGlzcGxheVNpemUoMjYsIDI2KSk7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgY29uc3QgaGQgPSB0aGlzLmFkZC50ZXh0KGN4LCB5IC0gNiwgaXRlbS5oZWFkaW5nLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdTaWxrc2NyZWVuLCBtb25vc3BhY2UnLFxuICAgICAgICBmb250U2l6ZTogJzEwcHgnLFxuICAgICAgICBjb2xvcjogJyNmZmQyN2EnLFxuICAgICAgfSkuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICAgIGNvbnN0IGRzID0gdGhpcy5hZGQudGV4dChjeCwgeSArIDI4LCBpdGVtLmRlc2MsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1ZhcmVsYVJvdW5kLCBzYW5zLXNlcmlmJyxcbiAgICAgICAgZm9udFNpemU6ICcxMnB4JyxcbiAgICAgICAgY29sb3I6ICcjZWZlMGM2JyxcbiAgICAgICAgYWxpZ246ICdjZW50ZXInLFxuICAgICAgICB3b3JkV3JhcDogeyB3aWR0aDogMTUyIH0sXG4gICAgICAgIGxpbmVTcGFjaW5nOiAyLFxuICAgICAgfSkuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICAgIGMuYWRkKFtoZCwgZHNdKTtcbiAgICB9XG5cbiAgICB0aGlzLmNhcmRDb250YWluZXIuYWRkKGMpO1xuICAgIHRoaXMucGFnZVZpc3VhbHMucHVzaChjKTtcbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRQYWdlM1Zpc3VhbHMoKTogdm9pZCB7XG4gICAgY29uc3QgYyA9IHRoaXMuYWRkLmNvbnRhaW5lcigwLCAwKTtcbiAgICBjb25zdCBjYXJkcyA9IFtcbiAgICAgIHtcbiAgICAgICAgaWNvbjogJ3BlZHJvX2F4ZScsXG4gICAgICAgIGhlYWRpbmc6ICdURUNMQURPJyxcbiAgICAgICAgZGVzYzogJ1x1MjE5MCBcdTIxOTIgLyBBIEQgY2FtaW5hciBcdTAwQjcgXHUyMTkxIC8gVyBzYWx0YXIgXHUwMEI3IEVzcGFjaW8gc2FsdGFyLCBoYWNoYSBvIGNvbnN0cnVpci4nLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWNvbjogJ3VpX2F4ZScsXG4gICAgICAgIGhlYWRpbmc6ICdQQU5UQUxMQSBUXHUwMEMxQ1RJTCcsXG4gICAgICAgIGRlc2M6ICdVc2EgbG9zIGJvdG9uZXMgZW4gcGFudGFsbGE6IFx1MjVDMCBcdTI1QjYgY2FtaW5hciwgXHUyQjA2IHNhbHRhciB5IFx1RDgzRVx1REU5MyBoYWNoYS4nLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWNvbjogJ3VpX2ZsYWcnLFxuICAgICAgICBoZWFkaW5nOiAnTUVUQTogU0FOIExVSVMnLFxuICAgICAgICBkZXNjOiAnU3VwZXJhIGxvcyA1IGhpdG9zIHBhcmEgY2VsZWJyYXIgbGEgZnVuZGFjaVx1MDBGM24gZGUgQ00uIFNhbiBMdWlzLicsXG4gICAgICB9LFxuICAgIF07XG5cbiAgICBjb25zdCBzdGFydFggPSAtOTA7XG4gICAgY29uc3Qgc3RlcFggPSAxNzY7XG4gICAgY29uc3QgeSA9IDU2O1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjYXJkcy5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3QgaXRlbSA9IGNhcmRzW2ldO1xuICAgICAgY29uc3QgY3ggPSBzdGFydFggKyBpICogc3RlcFg7XG4gICAgICBjb25zdCBib3ggPSB0aGlzLmFkZC5yZWN0YW5nbGUoY3gsIHksIDE2NiwgMTE4LCAweDIwMTMwYSwgMC45MilcbiAgICAgICAgLnNldFN0cm9rZVN0eWxlKDEuNSwgMHg5YzcyM2IpO1xuICAgICAgY29uc3QgaWNvbkltZyA9IHRoaXMuYWRkLmltYWdlKGN4LCB5IC0gMzQsIGl0ZW0uaWNvbik7XG4gICAgICBjb25zdCBzY2FsZSA9IDM0IC8gTWF0aC5tYXgoMSwgaWNvbkltZy5oZWlnaHQsIGljb25JbWcud2lkdGgpO1xuICAgICAgaWNvbkltZy5zZXRTY2FsZShzY2FsZSk7XG5cbiAgICAgIGNvbnN0IGhkID0gdGhpcy5hZGQudGV4dChjeCwgeSAtIDYsIGl0ZW0uaGVhZGluZywge1xuICAgICAgICBmb250RmFtaWx5OiAnU2lsa3NjcmVlbiwgbW9ub3NwYWNlJyxcbiAgICAgICAgZm9udFNpemU6ICcxMHB4JyxcbiAgICAgICAgY29sb3I6ICcjZmZkMjdhJyxcbiAgICAgIH0pLnNldE9yaWdpbigwLjUpO1xuXG4gICAgICBjb25zdCBkcyA9IHRoaXMuYWRkLnRleHQoY3gsIHkgKyAyOCwgaXRlbS5kZXNjLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdWYXJlbGFSb3VuZCwgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMTJweCcsXG4gICAgICAgIGNvbG9yOiAnI2VmZTBjNicsXG4gICAgICAgIGFsaWduOiAnY2VudGVyJyxcbiAgICAgICAgd29yZFdyYXA6IHsgd2lkdGg6IDE1MiB9LFxuICAgICAgICBsaW5lU3BhY2luZzogMixcbiAgICAgIH0pLnNldE9yaWdpbigwLjUpO1xuXG4gICAgICBjLmFkZChbYm94LCBpY29uSW1nLCBoZCwgZHNdKTtcbiAgICB9XG5cbiAgICB0aGlzLmNhcmRDb250YWluZXIuYWRkKGMpO1xuICAgIHRoaXMucGFnZVZpc3VhbHMucHVzaChjKTtcbiAgfVxuXG4gIHByaXZhdGUgYnVpbGROYXZCYXIoKTogdm9pZCB7XG4gICAgY29uc3QgbmF2WSA9IDE2NjtcblxuICAgIC8vIFNraXAgYnV0dG9uIChsZWZ0KVxuICAgIGNvbnN0IHNraXBCdG5CZyA9IHRoaXMuYWRkLnJlY3RhbmdsZSgtMjk2LCBuYXZZLCAxMTYsIDQyLCAweDQzMmIxOCwgMC45NilcbiAgICAgIC5zZXRTdHJva2VTdHlsZSgyLCAweDljNzIzYilcbiAgICAgIC5zZXRJbnRlcmFjdGl2ZSh7IHVzZUhhbmRDdXJzb3I6IHRydWUgfSk7XG4gICAgY29uc3Qgc2tpcEJ0blRleHQgPSB0aGlzLmFkZC50ZXh0KC0yOTYsIG5hdlksICdTQUxUQVInLCB7XG4gICAgICBmb250RmFtaWx5OiAnU2lsa3NjcmVlbiwgbW9ub3NwYWNlJyxcbiAgICAgIGZvbnRTaXplOiAnMTJweCcsXG4gICAgICBjb2xvcjogJyNlNWQxYjAnLFxuICAgIH0pLnNldE9yaWdpbigwLjUpO1xuXG4gICAgc2tpcEJ0bkJnLm9uKCdwb2ludGVyb3ZlcicsICgpID0+IHNraXBCdG5CZy5zZXRGaWxsU3R5bGUoMHg1NzM4MjApKTtcbiAgICBza2lwQnRuQmcub24oJ3BvaW50ZXJvdXQnLCAoKSA9PiBza2lwQnRuQmcuc2V0RmlsbFN0eWxlKDB4NDMyYjE4KSk7XG4gICAgc2tpcEJ0bkJnLm9uKCdwb2ludGVyZG93bicsICgpID0+IHRoaXMuZ29Ub01hcCgpKTtcblxuICAgIC8vIEJhY2sgYnV0dG9uIChtaWQtbGVmdCwgc2hvd24gb24gcGFnZXMgMi0zKVxuICAgIHRoaXMuYmFja0J0bkJnID0gdGhpcy5hZGQucmVjdGFuZ2xlKC0xNjYsIG5hdlksIDExMiwgNDIsIDB4NGEzMTFjLCAwLjk2KVxuICAgICAgLnNldFN0cm9rZVN0eWxlKDIsIDB4Yzg5YjUyKVxuICAgICAgLnNldEludGVyYWN0aXZlKHsgdXNlSGFuZEN1cnNvcjogdHJ1ZSB9KTtcbiAgICB0aGlzLmJhY2tCdG5UZXh0ID0gdGhpcy5hZGQudGV4dCgtMTY2LCBuYXZZLCAnXHUyNUMwIEFUUlx1MDBDMVMnLCB7XG4gICAgICBmb250RmFtaWx5OiAnU2lsa3NjcmVlbiwgbW9ub3NwYWNlJyxcbiAgICAgIGZvbnRTaXplOiAnMTJweCcsXG4gICAgICBjb2xvcjogJyNmZmYzZDQnLFxuICAgIH0pLnNldE9yaWdpbigwLjUpO1xuXG4gICAgdGhpcy5iYWNrQnRuQmcub24oJ3BvaW50ZXJvdmVyJywgKCkgPT4gdGhpcy5iYWNrQnRuQmcuc2V0RmlsbFN0eWxlKDB4NjM0MjI2KSk7XG4gICAgdGhpcy5iYWNrQnRuQmcub24oJ3BvaW50ZXJvdXQnLCAoKSA9PiB0aGlzLmJhY2tCdG5CZy5zZXRGaWxsU3R5bGUoMHg0YTMxMWMpKTtcbiAgICB0aGlzLmJhY2tCdG5CZy5vbigncG9pbnRlcmRvd24nLCAoKSA9PiB0aGlzLnByZXZQYWdlKCkpO1xuXG4gICAgLy8gUGFnZSBpbmRpY2F0b3IgZG90cyArIGNvdW50ZXIgKGNlbnRlcilcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IElOVFJPX1BBR0VTLmxlbmd0aDsgaSsrKSB7XG4gICAgICBjb25zdCBkb3QgPSB0aGlzLmFkZC5jaXJjbGUoLTE2ICsgaSAqIDI0LCBuYXZZIC0gOCwgNiwgMHg2YjRlMmUpXG4gICAgICAgIC5zZXRTdHJva2VTdHlsZSgxLjUsIDB4ZDhhYjU4KTtcbiAgICAgIHRoaXMucGFnZURvdHMucHVzaChkb3QpO1xuICAgICAgdGhpcy5jYXJkQ29udGFpbmVyLmFkZChkb3QpO1xuICAgIH1cblxuICAgIHRoaXMucGFnZUNvdW50ZXJUZXh0ID0gdGhpcy5hZGQudGV4dCg4LCBuYXZZICsgMTEsICcxIC8gMycsIHtcbiAgICAgIGZvbnRGYW1pbHk6ICdTaWxrc2NyZWVuLCBtb25vc3BhY2UnLFxuICAgICAgZm9udFNpemU6ICcxMXB4JyxcbiAgICAgIGNvbG9yOiAnI2Q5YzE5YycsXG4gICAgfSkuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICAvLyBQcmltYXJ5IE5leHQgLyBHbyB0byBNYXAgYnV0dG9uIChyaWdodClcbiAgICB0aGlzLm5leHRCdG5CZyA9IHRoaXMuYWRkLnJlY3RhbmdsZSgyNjIsIG5hdlksIDE4MCwgNDYsIDB4OWI0ZDFmLCAxKVxuICAgICAgLnNldFN0cm9rZVN0eWxlKDMsIDB4ZmZkNzc4KVxuICAgICAgLnNldEludGVyYWN0aXZlKHsgdXNlSGFuZEN1cnNvcjogdHJ1ZSB9KTtcbiAgICB0aGlzLm5leHRCdG5UZXh0ID0gdGhpcy5hZGQudGV4dCgyNjIsIG5hdlksICdTSUdVSUVOVEUgXHUyNUI2Jywge1xuICAgICAgZm9udEZhbWlseTogJ1NpbGtzY3JlZW4sIG1vbm9zcGFjZScsXG4gICAgICBmb250U2l6ZTogJzE0cHgnLFxuICAgICAgY29sb3I6ICcjZmZmOWU2JyxcbiAgICAgIHN0cm9rZTogJyMyNjExMDUnLFxuICAgICAgc3Ryb2tlVGhpY2tuZXNzOiAzLFxuICAgIH0pLnNldE9yaWdpbigwLjUpO1xuXG4gICAgdGhpcy5uZXh0QnRuQmcub24oJ3BvaW50ZXJvdmVyJywgKCkgPT4ge1xuICAgICAgY29uc3QgaXNMYXN0ID0gdGhpcy5wYWdlSW5kZXggPj0gSU5UUk9fUEFHRVMubGVuZ3RoIC0gMTtcbiAgICAgIHRoaXMubmV4dEJ0bkJnLnNldEZpbGxTdHlsZShpc0xhc3QgPyAweDM3OTQ0YiA6IDB4YmE1ZjI2KTtcbiAgICAgIHRoaXMubmV4dEJ0bkJnLnNldFNjYWxlKDEuMDMpO1xuICAgICAgdGhpcy5uZXh0QnRuVGV4dC5zZXRTY2FsZSgxLjAzKTtcbiAgICB9KTtcbiAgICB0aGlzLm5leHRCdG5CZy5vbigncG9pbnRlcm91dCcsICgpID0+IHtcbiAgICAgIGNvbnN0IGlzTGFzdCA9IHRoaXMucGFnZUluZGV4ID49IElOVFJPX1BBR0VTLmxlbmd0aCAtIDE7XG4gICAgICB0aGlzLm5leHRCdG5CZy5zZXRGaWxsU3R5bGUoaXNMYXN0ID8gMHgyZDdhM2UgOiAweDliNGQxZik7XG4gICAgICB0aGlzLm5leHRCdG5CZy5zZXRTY2FsZSgxKTtcbiAgICAgIHRoaXMubmV4dEJ0blRleHQuc2V0U2NhbGUoMSk7XG4gICAgfSk7XG4gICAgdGhpcy5uZXh0QnRuQmcub24oJ3BvaW50ZXJkb3duJywgKCkgPT4gdGhpcy5uZXh0UGFnZSgpKTtcblxuICAgIHRoaXMuY2FyZENvbnRhaW5lci5hZGQoW1xuICAgICAgc2tpcEJ0bkJnLCBza2lwQnRuVGV4dCxcbiAgICAgIHRoaXMuYmFja0J0bkJnLCB0aGlzLmJhY2tCdG5UZXh0LFxuICAgICAgdGhpcy5wYWdlQ291bnRlclRleHQsXG4gICAgICB0aGlzLm5leHRCdG5CZywgdGhpcy5uZXh0QnRuVGV4dCxcbiAgICBdKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyUGFnZSgpOiB2b2lkIHtcbiAgICBjb25zdCBwYWdlID0gSU5UUk9fUEFHRVNbdGhpcy5wYWdlSW5kZXhdO1xuICAgIGNvbnN0IGlzRmlyc3QgPSB0aGlzLnBhZ2VJbmRleCA9PT0gMDtcbiAgICBjb25zdCBpc0xhc3QgPSB0aGlzLnBhZ2VJbmRleCA9PT0gSU5UUk9fUEFHRVMubGVuZ3RoIC0gMTtcblxuICAgIHRoaXMuYmFkZ2VUZXh0LnNldFRleHQocGFnZS5iYWRnZSk7XG4gICAgdGhpcy50aXRsZVRleHQuc2V0VGV4dChwYWdlLnRpdGxlKTtcbiAgICB0aGlzLmJvZHlUZXh0LnNldFRleHQocGFnZS5ib2R5KTtcblxuICAgIHRoaXMuY2xlbWVudGVQb3NlLnNldFRleHR1cmUocGFnZS5wb3NlS2V5KTtcbiAgICB0aGlzLnNjYWxlUG9zZVNwcml0ZSgpO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCB0aGlzLnBhZ2VWaXN1YWxzLmxlbmd0aDsgaSsrKSB7XG4gICAgICB0aGlzLnBhZ2VWaXN1YWxzW2ldLnNldFZpc2libGUoaSA9PT0gdGhpcy5wYWdlSW5kZXgpO1xuICAgIH1cblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdGhpcy5wYWdlRG90cy5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3QgYWN0aXZlID0gaSA9PT0gdGhpcy5wYWdlSW5kZXg7XG4gICAgICB0aGlzLnBhZ2VEb3RzW2ldLnNldEZpbGxTdHlsZShhY3RpdmUgPyAweGZmZDc2YSA6IDB4NWM0MjI4KTtcbiAgICAgIHRoaXMucGFnZURvdHNbaV0uc2V0U2NhbGUoYWN0aXZlID8gMS4yIDogMSk7XG4gICAgfVxuXG4gICAgdGhpcy5wYWdlQ291bnRlclRleHQuc2V0VGV4dChgJHt0aGlzLnBhZ2VJbmRleCArIDF9IC8gJHtJTlRST19QQUdFUy5sZW5ndGh9YCk7XG5cbiAgICB0aGlzLmJhY2tCdG5CZy5zZXRWaXNpYmxlKCFpc0ZpcnN0KTtcbiAgICB0aGlzLmJhY2tCdG5UZXh0LnNldFZpc2libGUoIWlzRmlyc3QpO1xuXG4gICAgdGhpcy5uZXh0QnRuQmcuc2V0RmlsbFN0eWxlKGlzTGFzdCA/IDB4MmQ3YTNlIDogMHg5YjRkMWYpO1xuICAgIHRoaXMubmV4dEJ0bkJnLnNldFN0cm9rZVN0eWxlKDMsIGlzTGFzdCA/IDB4YThmZmI4IDogMHhmZmQ3NzgpO1xuICAgIHRoaXMubmV4dEJ0blRleHQuc2V0VGV4dChpc0xhc3QgPyAnXHUwMEExSVIgQUwgTUFQQSEnIDogJ1NJR1VJRU5URSBcdTI1QjYnKTtcbiAgfVxuXG4gIHByaXZhdGUgbmV4dFBhZ2UoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuX2ZpbmlzaGluZykgcmV0dXJuO1xuICAgIGdhbWVBdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIGdhbWVBdWRpby5wbGF5U2Z4KCd1aScpO1xuICAgIGlmICh0aGlzLnBhZ2VJbmRleCA8IElOVFJPX1BBR0VTLmxlbmd0aCAtIDEpIHtcbiAgICAgIHRoaXMucGFnZUluZGV4ICs9IDE7XG4gICAgICB0aGlzLnJlbmRlclBhZ2UoKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5nb1RvTWFwKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBwcmV2UGFnZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5fZmluaXNoaW5nKSByZXR1cm47XG4gICAgaWYgKHRoaXMucGFnZUluZGV4ID4gMCkge1xuICAgICAgZ2FtZUF1ZGlvLnBsYXlTZngoJ3VpJyk7XG4gICAgICB0aGlzLnBhZ2VJbmRleCAtPSAxO1xuICAgICAgdGhpcy5yZW5kZXJQYWdlKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBnb1RvTWFwKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLl9maW5pc2hpbmcpIHJldHVybjtcbiAgICB0aGlzLl9maW5pc2hpbmcgPSB0cnVlO1xuICAgIGdhbWVBdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIGdhbWVBdWRpby5wbGF5U2Z4KCd1aScpO1xuICAgIHRoaXMuc2NlbmUuc3RhcnQoJ01hcFNjZW5lJyk7XG4gIH1cblxuICBwcml2YXRlIGxheW91dCh3OiBudW1iZXIsIGg6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHNjYWxlQ292ZXIgPSBNYXRoLm1heCh3IC8gMTkyMCwgaCAvIDEyNTIpICogMS4wNjtcbiAgICB0aGlzLm1hcEJnLnNldFBvc2l0aW9uKHcgLyAyLCBoIC8gMikuc2V0U2NhbGUoc2NhbGVDb3Zlcik7XG4gICAgdGhpcy52ZWlsLnNldFBvc2l0aW9uKHcgLyAyLCBoIC8gMikuc2V0U2l6ZSh3LCBoKTtcblxuICAgIC8vIEtlZXAgZnVsbCBjYXJkIGNvbWZvcnRhYmx5IGluc2lkZSBkZXNrdG9wLCBlZGl0b3IgcGFuZSwgYW5kIG1vYmlsZSBsYW5kc2NhcGUgKDg0NHgzOTApXG4gICAgY29uc3QgcGFkWCA9IHcgPCA5MDAgPyAyMCA6IDM2O1xuICAgIGNvbnN0IHBhZFkgPSBoIDwgNDUwID8gMTYgOiAzMjtcbiAgICBjb25zdCBjYXJkU2NhbGUgPSBNYXRoLm1pbigxLCAodyAtIHBhZFgpIC8gNzYwLCAoaCAtIHBhZFkpIC8gNDE2KTtcbiAgICB0aGlzLmNhcmRDb250YWluZXIuc2V0UG9zaXRpb24odyAvIDIsIGggLyAyKS5zZXRTY2FsZShjYXJkU2NhbGUpO1xuICB9XG5cbiAgdXBkYXRlKF90aW1lOiBudW1iZXIsIGRlbHRhOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBkdCA9IE1hdGgubWluKGRlbHRhLCA1MCkgLyAxMDAwO1xuICAgIHRoaXMuYW5pbVRpbWVyICs9IGR0O1xuXG4gICAgLy8gR2VudGxlIHBhcmFsbGF4IGRyaWZ0IG9mIG1hcCBiYWNrZHJvcFxuICAgIHRoaXMubWFwQmcueCA9IHRoaXMuc2NhbGUud2lkdGggLyAyICsgTWF0aC5zaW4odGhpcy5hbmltVGltZXIgKiAwLjMpICogMTQ7XG4gICAgdGhpcy5tYXBCZy55ID0gdGhpcy5zY2FsZS5oZWlnaHQgLyAyICsgTWF0aC5jb3ModGhpcy5hbmltVGltZXIgKiAwLjIyKSAqIDg7XG5cbiAgICAvLyBTdWJ0bGUgaWRsZSBib2Igb24gUGFkcmUgQ2xlbWVudGUncyBmdWxsLWJvZHkgc3ByaXRlXG4gICAgdGhpcy5jbGVtZW50ZVBvc2UueSA9IDEwMiAtIE1hdGguYWJzKE1hdGguc2luKHRoaXMuYW5pbVRpbWVyICogMy4yKSkgKiAzLjU7XG4gIH1cbn1cbiIsICJpbXBvcnQgUGhhc2VyIGZyb20gJ3BoYXNlcic7XG5pbXBvcnQgeyBjYW1wYWlnbiwgaXNMZXZlbFVubG9ja2VkLCB0eXBlIExldmVsSWQgfSBmcm9tICcuLi90eXBlcyc7XG5pbXBvcnQgeyBNQVBfTk9ERVMsIFJPVVRFX1NFR01FTlRTLCBnZXROb2RlQnlJZCwgdHlwZSBNYXBOb2RlSW5mbyB9IGZyb20gJy4uL2RhdGEvbWFwRGF0YSc7XG5pbXBvcnQgeyBIdWRPdmVybGF5IH0gZnJvbSAnLi4vdWkvSHVkT3ZlcmxheSc7XG5pbXBvcnQgeyBnYW1lQXVkaW8gfSBmcm9tICcuLi9hdWRpbyc7XG5cbmludGVyZmFjZSBOb2RlVmlzdWFsIHtcbiAgaW5mbzogTWFwTm9kZUluZm87XG4gIHJpbmc6IFBoYXNlci5HYW1lT2JqZWN0cy5BcmM7XG4gIGJhZGdlOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIGxhYmVsQmc6IFBoYXNlci5HYW1lT2JqZWN0cy5SZWN0YW5nbGU7XG4gIGxhYmVsOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgc3RhdHVzSWNvbjogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIGhpdFpvbmU6IFBoYXNlci5HYW1lT2JqZWN0cy5BcmM7XG59XG5cbmV4cG9ydCBjbGFzcyBNYXBTY2VuZSBleHRlbmRzIFBoYXNlci5TY2VuZSB7XG4gIHByaXZhdGUgbWFwSW1nITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIHJvdXRlR2Z4ITogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBwcml2YXRlIGh1ZCE6IEh1ZE92ZXJsYXk7XG5cbiAgcHJpdmF0ZSBtYXBMZWZ0ID0gMDtcbiAgcHJpdmF0ZSBtYXBUb3AgPSAwO1xuICBwcml2YXRlIG1hcFcgPSAxMjgwO1xuICBwcml2YXRlIG1hcEggPSA3MjA7XG5cbiAgcHJpdmF0ZSBub2RlVmlzdWFsczogTm9kZVZpc3VhbFtdID0gW107XG5cbiAgLy8gUGFydHkgbGVhZGVyICsgZm9sbG93ZXJzXG4gIHByaXZhdGUgbGVhZGVyITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIGZvbGxvd2VyMSE6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgcHJpdmF0ZSBmb2xsb3dlcjIhOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHByaXZhdGUgcGFydHlTaGFkb3chOiBQaGFzZXIuR2FtZU9iamVjdHMuRWxsaXBzZTtcbiAgcHJpdmF0ZSB0cmFpbEhpc3Rvcnk6IEFycmF5PHsgbng6IG51bWJlcjsgbnk6IG51bWJlciB9PiA9IFtdO1xuXG4gIC8vIFdheXBvaW50IGF1dG8td2FsayBxdWV1ZVxuICBwcml2YXRlIHRhcmdldFF1ZXVlOiBBcnJheTx7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0+ID0gW107XG4gIHByaXZhdGUgcGVuZGluZ0VudGVyTm9kZTogTGV2ZWxJZCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGFjdGl2ZU5lYXJOb2RlOiBNYXBOb2RlSW5mbyB8IG51bGwgPSBudWxsO1xuXG4gIC8vIEJvdHRvbSBhY3Rpb24gYmFubmVyIChubyB0cml2aWEsIHB1cmUgbGV2ZWwgZW50cnkhKVxuICBwcml2YXRlIGJhbm5lckNvbnRhaW5lciE6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG4gIHByaXZhdGUgYmFubmVyUG9ydHJhaXQhOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHByaXZhdGUgYmFubmVyVGl0bGUhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcHJpdmF0ZSBiYW5uZXJHb2FsITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgYmFubmVyQnRuQmchOiBQaGFzZXIuR2FtZU9iamVjdHMuUmVjdGFuZ2xlO1xuICBwcml2YXRlIGJhbm5lckJ0blRleHQhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcHJpdmF0ZSBjcmVkaXRGb290ZXIhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcblxuICAvLyBJbnB1dFxuICBwcml2YXRlIGN1cnNvcnMhOiBQaGFzZXIuVHlwZXMuSW5wdXQuS2V5Ym9hcmQuQ3Vyc29yS2V5cztcbiAgcHJpdmF0ZSB3YXNkITogeyBXOiBQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5OyBBOiBQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5OyBTOiBQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5OyBEOiBQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5IH07XG4gIHByaXZhdGUgc3BhY2VLZXkhOiBQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5O1xuICBwcml2YXRlIGVudGVyS2V5ITogUGhhc2VyLklucHV0LktleWJvYXJkLktleTtcblxuICBwcml2YXRlIGFuaW1UaW1lID0gMDtcbiAgcHJpdmF0ZSBzdGVwU291bmRUaW1lciA9IDA7XG4gIHByaXZhdGUgX2VudGVyaW5nID0gZmFsc2U7XG4gIHByaXZhdGUgb25SZXNpemVCb3VuZD86ICgpID0+IHZvaWQ7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgc3VwZXIoJ01hcFNjZW5lJyk7XG4gIH1cblxuICBpbml0KCk6IHZvaWQge1xuICAgIHRoaXMuX2VudGVyaW5nID0gZmFsc2U7XG4gICAgdGhpcy5ub2RlVmlzdWFscyA9IFtdO1xuICAgIHRoaXMudGFyZ2V0UXVldWUgPSBbXTtcbiAgICB0aGlzLnBlbmRpbmdFbnRlck5vZGUgPSBudWxsO1xuICAgIHRoaXMuYWN0aXZlTmVhck5vZGUgPSBudWxsO1xuICAgIHRoaXMudHJhaWxIaXN0b3J5ID0gW107XG4gICAgdGhpcy5hbmltVGltZSA9IDA7XG4gIH1cblxuICBjcmVhdGUoKTogdm9pZCB7XG4gICAgaWYgKHdpbmRvdy5nYW1lKSB7XG4gICAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5zY3JlZW4gPSAnbWFwJztcbiAgICAgIHdpbmRvdy5nYW1lLnN0YXRlLmxldmVsID0gMDtcbiAgICAgIHdpbmRvdy5nYW1lLnN0YXRlLnNjb3JlID0gY2FtcGFpZ24uc2NvcmU7XG4gICAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5saXZlcyA9IGNhbXBhaWduLnJlc291cmNlcy52aWRhO1xuICAgICAgd2luZG93LmdhbWUuc3RhdGUuY29tcGxldGVkTGV2ZWxzID0gWy4uLmNhbXBhaWduLmNvbXBsZXRlZExldmVsc107XG4gICAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5yZXNvdXJjZXMgPSB7IC4uLmNhbXBhaWduLnJlc291cmNlcyB9O1xuICAgIH1cblxuICAgIGNvbnN0IHcgPSB0aGlzLnNjYWxlLndpZHRoO1xuICAgIGNvbnN0IGggPSB0aGlzLnNjYWxlLmhlaWdodDtcblxuICAgIHRoaXMuY2FtZXJhcy5tYWluLnNldEJhY2tncm91bmRDb2xvcigweDJhMWQxMik7XG5cbiAgICB0aGlzLm1hcEltZyA9IHRoaXMuYWRkLmltYWdlKHcgLyAyLCBoIC8gMiwgJ21hcGFfc2FuX2x1aXMnKS5zZXRPcmlnaW4oMC41KTtcbiAgICB0aGlzLnJvdXRlR2Z4ID0gdGhpcy5hZGQuZ3JhcGhpY3MoKS5zZXREZXB0aCg1KTtcblxuICAgIC8vIEludGVyYWN0aXZlIG1hcCBjbGljay10by13YWxrXG4gICAgdGhpcy5tYXBJbWcuc2V0SW50ZXJhY3RpdmUoKTtcbiAgICB0aGlzLm1hcEltZy5vbigncG9pbnRlcmRvd24nLCAocG9pbnRlcjogUGhhc2VyLklucHV0LlBvaW50ZXIpID0+IHtcbiAgICAgIGlmIChwb2ludGVyLnkgPCA1NCkgcmV0dXJuOyAvLyBIVUQgYXJlYVxuICAgICAgZ2FtZUF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICBjb25zdCBueCA9IFBoYXNlci5NYXRoLkNsYW1wKChwb2ludGVyLnggLSB0aGlzLm1hcExlZnQpIC8gTWF0aC5tYXgoMSwgdGhpcy5tYXBXKSwgMC4wNSwgMC45NSk7XG4gICAgICBjb25zdCBueSA9IFBoYXNlci5NYXRoLkNsYW1wKChwb2ludGVyLnkgLSB0aGlzLm1hcFRvcCkgLyBNYXRoLm1heCgxLCB0aGlzLm1hcEgpLCAwLjA4LCAwLjkyKTtcbiAgICAgIHRoaXMudGFyZ2V0UXVldWUgPSBbeyB4OiBueCwgeTogbnkgfV07XG4gICAgICB0aGlzLnBlbmRpbmdFbnRlck5vZGUgPSBudWxsO1xuICAgICAgZ2FtZUF1ZGlvLnBsYXlTZngoJ3N0ZXAnLCB7IHZvbHVtZTogMC4zNSB9KTtcbiAgICB9KTtcblxuICAgIC8vIEJ1aWxkIG1pbGVzdG9uZSBtYXJrZXJzXG4gICAgZm9yIChjb25zdCBpbmZvIG9mIE1BUF9OT0RFUykge1xuICAgICAgY29uc3QgdW5sb2NrZWQgPSBpc0xldmVsVW5sb2NrZWQoaW5mby5pZCk7XG4gICAgICBjb25zdCBjb21wbGV0ZWQgPSBjYW1wYWlnbi5jb21wbGV0ZWRMZXZlbHMuaW5jbHVkZXMoaW5mby5pZCk7XG5cbiAgICAgIGNvbnN0IHJpbmcgPSB0aGlzLmFkZC5jaXJjbGUoMCwgMCwgaW5mby5pZCA9PT0gNiA/IDI2IDogMjAsIHVubG9ja2VkID8gMHhmZmQ3NmEgOiAweDVjNGEzYSwgdW5sb2NrZWQgPyAwLjMyIDogMC4yNSlcbiAgICAgICAgLnNldFN0cm9rZVN0eWxlKDMsIGNvbXBsZXRlZCA/IDB4NWJlMzdkIDogdW5sb2NrZWQgPyAweGZmZDc2YSA6IDB4OGY3YTY0KVxuICAgICAgICAuc2V0RGVwdGgoMTIpO1xuXG4gICAgICBjb25zdCBpY29uS2V5ID0gY29tcGxldGVkID8gJ3VpX2ZsYWcnIDogaW5mby5pZCA9PT0gNiA/ICd1aV9jcm9zcycgOiAndWlfcGluJztcbiAgICAgIGNvbnN0IGJhZGdlID0gdGhpcy5hZGQuaW1hZ2UoMCwgMCwgaWNvbktleSkuc2V0RGVwdGgoMTUpLnNldERpc3BsYXlTaXplKDI2LCAyNik7XG4gICAgICBpZiAoIXVubG9ja2VkKSBiYWRnZS5zZXRBbHBoYSgwLjQ1KTtcblxuICAgICAgY29uc3QgbGFiZWxCZyA9IHRoaXMuYWRkLnJlY3RhbmdsZSgwLCAwLCAxMjAsIDIyLCAweDI0MTYwYiwgMC44OClcbiAgICAgICAgLnNldFN0cm9rZVN0eWxlKDEuNSwgY29tcGxldGVkID8gMHg1YmUzN2QgOiB1bmxvY2tlZCA/IDB4ZTBiMjVjIDogMHg2ZTViNDkpXG4gICAgICAgIC5zZXREZXB0aCgxNik7XG5cbiAgICAgIGNvbnN0IGxhYmVsID0gdGhpcy5hZGQudGV4dCgwLCAwLCBpbmZvLnNob3J0TmFtZSwge1xuICAgICAgICBmb250RmFtaWx5OiAnU2lsa3NjcmVlbiwgbW9ub3NwYWNlJyxcbiAgICAgICAgZm9udFNpemU6ICcxMHB4JyxcbiAgICAgICAgY29sb3I6IGNvbXBsZXRlZCA/ICcjYThmZmI4JyA6IHVubG9ja2VkID8gJyNmZmU3YTYnIDogJyNhODk4ODYnLFxuICAgICAgfSkuc2V0T3JpZ2luKDAuNSkuc2V0RGVwdGgoMTcpO1xuXG4gICAgICBjb25zdCBzdGF0dXNJY29uID0gdGhpcy5hZGQudGV4dCgwLCAwLCBjb21wbGV0ZWQgPyAnXHUyNzEzJyA6IHVubG9ja2VkID8gJ1x1MjYwNScgOiAnXHVEODNEXHVERDEyJywge1xuICAgICAgICBmb250RmFtaWx5OiAnVmFyZWxhUm91bmQsIHNhbnMtc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzEycHgnLFxuICAgICAgICBjb2xvcjogY29tcGxldGVkID8gJyM2YmZmOGEnIDogJyNmZmRmNmInLFxuICAgICAgICBzdHJva2U6ICcjMWEwZjA2JyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiAzLFxuICAgICAgfSkuc2V0T3JpZ2luKDAuNSkuc2V0RGVwdGgoMTgpO1xuXG4gICAgICBjb25zdCBoaXRab25lID0gdGhpcy5hZGQuY2lyY2xlKDAsIDAsIDMyLCAweGZmZmZmZiwgMC4wMDEpXG4gICAgICAgIC5zZXREZXB0aCgyNSlcbiAgICAgICAgLnNldEludGVyYWN0aXZlKHsgdXNlSGFuZEN1cnNvcjogdHJ1ZSB9KTtcblxuICAgICAgaGl0Wm9uZS5vbigncG9pbnRlcmRvd24nLCAocDogUGhhc2VyLklucHV0LlBvaW50ZXIpID0+IHtcbiAgICAgICAgcC5ldmVudD8uc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgICAgIGdhbWVBdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgICB0aGlzLndhbGtUb05vZGUoaW5mby5pZCk7XG4gICAgICB9KTtcblxuICAgICAgdGhpcy5ub2RlVmlzdWFscy5wdXNoKHsgaW5mbywgcmluZywgYmFkZ2UsIGxhYmVsQmcsIGxhYmVsLCBzdGF0dXNJY29uLCBoaXRab25lIH0pO1xuICAgIH1cblxuICAgIC8vIFBhcnR5IHNwcml0ZXMgKFBhZHJlIENsZW1lbnRlICsgRG9uIEpvYXF1XHUwMEVEbiArIE1hdGVvIHkgc3UgcGVycm8pXG4gICAgdGhpcy5wYXJ0eVNoYWRvdyA9IHRoaXMuYWRkLmVsbGlwc2UoMCwgMCwgMzYsIDEyLCAweDAwMDAwMCwgMC4zNSkuc2V0RGVwdGgoMjgpO1xuICAgIHRoaXMuZm9sbG93ZXIyID0gdGhpcy5hZGQuaW1hZ2UoMCwgMCwgJ21hdGVvX2lkbGUnKS5zZXRPcmlnaW4oMC41LCAxKS5zZXREZXB0aCgyOSk7XG4gICAgdGhpcy5mb2xsb3dlcjEgPSB0aGlzLmFkZC5pbWFnZSgwLCAwLCAnam9hcXVpbl9pZGxlJykuc2V0T3JpZ2luKDAuNSwgMSkuc2V0RGVwdGgoMzApO1xuICAgIHRoaXMubGVhZGVyID0gdGhpcy5hZGQuaW1hZ2UoMCwgMCwgJ2NsZW1lbnRlX2lkbGUnKS5zZXRPcmlnaW4oMC41LCAxKS5zZXREZXB0aCgzMik7XG5cbiAgICAvLyBQcmUtc2VlZCB0cmFpbCBoaXN0b3J5IGF0IGN1cnJlbnQgcGFydHkgcG9zaXRpb25cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDI0OyBpKyspIHtcbiAgICAgIHRoaXMudHJhaWxIaXN0b3J5LnB1c2goeyBueDogY2FtcGFpZ24ucGFydHlOb3JtWCwgbnk6IGNhbXBhaWduLnBhcnR5Tm9ybVkgfSk7XG4gICAgfVxuXG4gICAgLy8gQm90dG9tIGFjdGlvbiBiYW5uZXIgZm9yIGVudGVyaW5nIHRoZSBuZWFyZXN0L3NlbGVjdGVkIG1pbGVzdG9uZVxuICAgIHRoaXMuY3JlYXRlQWN0aW9uQmFubmVyKCk7XG5cbiAgICAvLyBTdWJ0bGUgY3JlYXRvciBjcmVkaXQgYmFkZ2UgaW4gYm90dG9tLXJpZ2h0XG4gICAgdGhpcy5jcmVkaXRGb290ZXIgPSB0aGlzLmFkZC50ZXh0KDAsIDAsICdDcmVhZG8gcG9yIEpvaG4gQ2hhcmNvcycsIHtcbiAgICAgIGZvbnRGYW1pbHk6ICdTaWxrc2NyZWVuLCBtb25vc3BhY2UnLFxuICAgICAgZm9udFNpemU6ICcxMXB4JyxcbiAgICAgIGNvbG9yOiAnI2ZmZGY4YycsXG4gICAgICBiYWNrZ3JvdW5kQ29sb3I6ICcjMjQxNjBiY2MnLFxuICAgICAgcGFkZGluZzogeyB4OiA4LCB5OiA0IH0sXG4gICAgfSkuc2V0T3JpZ2luKDEsIDEpLnNldERlcHRoKDQ1KTtcblxuICAgIC8vIFRvcCBIVURcbiAgICBjb25zdCBkb25lQ291bnQgPSBjYW1wYWlnbi5jb21wbGV0ZWRMZXZlbHMubGVuZ3RoO1xuICAgIGNvbnN0IG9ialN0ciA9IGRvbmVDb3VudCA+PSA1XG4gICAgICA/ICdcdTAwQTFNRVRBIERFU0JMT1FVRUFEQTogQ00uIFNBTiBMVUlTISdcbiAgICAgIDogYEhpdG9zOiAke2RvbmVDb3VudH0vNSBcdTAwQjcgQ2FtaW5hIGFsIHNpZ3VpZW50ZSBoaXRvYDtcbiAgICB0aGlzLmh1ZCA9IG5ldyBIdWRPdmVybGF5KHRoaXMsIHsgb2JqZWN0aXZlTGFiZWw6IG9ialN0ciB9KTtcblxuICAgIC8vIEtleWJvYXJkIGNvbnRyb2xzXG4gICAgaWYgKHRoaXMuaW5wdXQua2V5Ym9hcmQpIHtcbiAgICAgIHRoaXMuY3Vyc29ycyA9IHRoaXMuaW5wdXQua2V5Ym9hcmQuY3JlYXRlQ3Vyc29yS2V5cygpO1xuICAgICAgdGhpcy53YXNkID0ge1xuICAgICAgICBXOiB0aGlzLmlucHV0LmtleWJvYXJkLmFkZEtleShQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5Q29kZXMuVyksXG4gICAgICAgIEE6IHRoaXMuaW5wdXQua2V5Ym9hcmQuYWRkS2V5KFBoYXNlci5JbnB1dC5LZXlib2FyZC5LZXlDb2Rlcy5BKSxcbiAgICAgICAgUzogdGhpcy5pbnB1dC5rZXlib2FyZC5hZGRLZXkoUGhhc2VyLklucHV0LktleWJvYXJkLktleUNvZGVzLlMpLFxuICAgICAgICBEOiB0aGlzLmlucHV0LmtleWJvYXJkLmFkZEtleShQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5Q29kZXMuRCksXG4gICAgICB9O1xuICAgICAgdGhpcy5zcGFjZUtleSA9IHRoaXMuaW5wdXQua2V5Ym9hcmQuYWRkS2V5KFBoYXNlci5JbnB1dC5LZXlib2FyZC5LZXlDb2Rlcy5TUEFDRSk7XG4gICAgICB0aGlzLmVudGVyS2V5ID0gdGhpcy5pbnB1dC5rZXlib2FyZC5hZGRLZXkoUGhhc2VyLklucHV0LktleWJvYXJkLktleUNvZGVzLkVOVEVSKTtcbiAgICB9XG5cbiAgICB0aGlzLmxheW91dCh3LCBoKTtcbiAgICB0aGlzLnVwZGF0ZVBhcnR5VmlzdWFscyhmYWxzZSwgMSk7XG4gICAgdGhpcy5jaGVja05lYXJNaWxlc3RvbmUoKTtcblxuICAgIHRoaXMub25SZXNpemVCb3VuZCA9ICgpID0+IHRoaXMubGF5b3V0KHRoaXMuc2NhbGUud2lkdGgsIHRoaXMuc2NhbGUuaGVpZ2h0KTtcbiAgICB0aGlzLnNjYWxlLm9uKCdyZXNpemUnLCB0aGlzLm9uUmVzaXplQm91bmQpO1xuICAgIHRoaXMuZXZlbnRzLm9uY2UoJ3NodXRkb3duJywgKCkgPT4ge1xuICAgICAgaWYgKHRoaXMub25SZXNpemVCb3VuZCkgdGhpcy5zY2FsZS5vZmYoJ3Jlc2l6ZScsIHRoaXMub25SZXNpemVCb3VuZCk7XG4gICAgICB0aGlzLmh1ZC5kZXN0cm95KCk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGNyZWF0ZUFjdGlvbkJhbm5lcigpOiB2b2lkIHtcbiAgICB0aGlzLmJhbm5lckNvbnRhaW5lciA9IHRoaXMuYWRkLmNvbnRhaW5lcigwLCAwKS5zZXREZXB0aCg2MCk7XG5cbiAgICBjb25zdCBiZyA9IHRoaXMuYWRkLnJlY3RhbmdsZSgwLCAwLCA1NjAsIDc0LCAweDJhMWEwZSwgMC45NCkuc2V0U3Ryb2tlU3R5bGUoMywgMHhkOGFiNTgpO1xuICAgIHRoaXMuYmFubmVyUG9ydHJhaXQgPSB0aGlzLmFkZC5pbWFnZSgtMjM4LCAwLCAncG9ydHJhaXRfbWF0ZW8nKS5zZXREaXNwbGF5U2l6ZSg1NiwgNTYpO1xuICAgIHRoaXMuYmFubmVyVGl0bGUgPSB0aGlzLmFkZC50ZXh0KC0xOTYsIC0xNiwgJzEuIEJVRU5PUyBBSVJFUycsIHtcbiAgICAgIGZvbnRGYW1pbHk6ICdTaWxrc2NyZWVuLCBtb25vc3BhY2UnLFxuICAgICAgZm9udFNpemU6ICcxNHB4JyxcbiAgICAgIGNvbG9yOiAnI2ZmZGY4YycsXG4gICAgfSkuc2V0T3JpZ2luKDAsIDAuNSk7XG5cbiAgICB0aGlzLmJhbm5lckdvYWwgPSB0aGlzLmFkZC50ZXh0KC0xOTYsIDEyLCAnJywge1xuICAgICAgZm9udEZhbWlseTogJ1ZhcmVsYVJvdW5kLCBzYW5zLXNlcmlmJyxcbiAgICAgIGZvbnRTaXplOiAnMTNweCcsXG4gICAgICBjb2xvcjogJyNmMmU0Y2MnLFxuICAgICAgd29yZFdyYXA6IHsgd2lkdGg6IDMyMCB9LFxuICAgIH0pLnNldE9yaWdpbigwLCAwLjUpO1xuXG4gICAgdGhpcy5iYW5uZXJCdG5CZyA9IHRoaXMuYWRkLnJlY3RhbmdsZSgyMDYsIDAsIDEyNCwgNDYsIDB4OWI0ZDFmKVxuICAgICAgLnNldFN0cm9rZVN0eWxlKDIuNSwgMHhmZmQ3NzgpXG4gICAgICAuc2V0SW50ZXJhY3RpdmUoeyB1c2VIYW5kQ3Vyc29yOiB0cnVlIH0pO1xuICAgIHRoaXMuYmFubmVyQnRuVGV4dCA9IHRoaXMuYWRkLnRleHQoMjA2LCAwLCAnXHUwMEExRU5UUkFSIScsIHtcbiAgICAgIGZvbnRGYW1pbHk6ICdTaWxrc2NyZWVuLCBtb25vc3BhY2UnLFxuICAgICAgZm9udFNpemU6ICcxNHB4JyxcbiAgICAgIGNvbG9yOiAnI2ZmZjhlNicsXG4gICAgfSkuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICB0aGlzLmJhbm5lckJ0bkJnLm9uKCdwb2ludGVyZG93bicsIChwOiBQaGFzZXIuSW5wdXQuUG9pbnRlcikgPT4ge1xuICAgICAgcC5ldmVudD8uc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgICBpZiAodGhpcy5hY3RpdmVOZWFyTm9kZSAmJiBpc0xldmVsVW5sb2NrZWQodGhpcy5hY3RpdmVOZWFyTm9kZS5pZCkpIHtcbiAgICAgICAgdGhpcy5lbnRlck1pbGVzdG9uZSh0aGlzLmFjdGl2ZU5lYXJOb2RlLmlkKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHRoaXMuYmFubmVyQ29udGFpbmVyLmFkZChbXG4gICAgICBiZywgdGhpcy5iYW5uZXJQb3J0cmFpdCwgdGhpcy5iYW5uZXJUaXRsZSwgdGhpcy5iYW5uZXJHb2FsLFxuICAgICAgdGhpcy5iYW5uZXJCdG5CZywgdGhpcy5iYW5uZXJCdG5UZXh0LFxuICAgIF0pO1xuICAgIHRoaXMuYmFubmVyQ29udGFpbmVyLnNldFZpc2libGUoZmFsc2UpO1xuICB9XG5cbiAgcHJpdmF0ZSBub3JtVG9TY3JlZW4obng6IG51bWJlciwgbnk6IG51bWJlcik6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIHg6IHRoaXMubWFwTGVmdCArIG54ICogdGhpcy5tYXBXLFxuICAgICAgeTogdGhpcy5tYXBUb3AgKyBueSAqIHRoaXMubWFwSCxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSBsYXlvdXQodzogbnVtYmVyLCBoOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCB0b3BQYWQgPSB3IDwgOTAwID8gNDYgOiA1MjtcbiAgICBjb25zdCBhdmFpbEggPSBNYXRoLm1heCgyMDAsIGggLSB0b3BQYWQpO1xuICAgIGNvbnN0IG1hcEFzcGVjdCA9IDE5MjAgLyAxMjUyO1xuICAgIGNvbnN0IHZpZXdBc3BlY3QgPSB3IC8gYXZhaWxIO1xuXG4gICAgaWYgKHZpZXdBc3BlY3QgPiBtYXBBc3BlY3QpIHtcbiAgICAgIHRoaXMubWFwSCA9IGF2YWlsSDtcbiAgICAgIHRoaXMubWFwVyA9IGF2YWlsSCAqIG1hcEFzcGVjdDtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5tYXBXID0gdztcbiAgICAgIHRoaXMubWFwSCA9IHcgLyBtYXBBc3BlY3Q7XG4gICAgfVxuXG4gICAgY29uc3QgY3ggPSB3IC8gMjtcbiAgICBjb25zdCBjeSA9IHRvcFBhZCArIGF2YWlsSCAvIDI7XG4gICAgdGhpcy5tYXBMZWZ0ID0gY3ggLSB0aGlzLm1hcFcgLyAyO1xuICAgIHRoaXMubWFwVG9wID0gY3kgLSB0aGlzLm1hcEggLyAyO1xuXG4gICAgdGhpcy5tYXBJbWcuc2V0UG9zaXRpb24oY3gsIGN5KS5zZXREaXNwbGF5U2l6ZSh0aGlzLm1hcFcsIHRoaXMubWFwSCk7XG5cbiAgICAvLyBSZWRyYXcgZ2xvd2luZyBwcm9ncmVzcyB0cmFpbCBvdmVyIGRvdHRlZCBtYXAgcm91dGVcbiAgICB0aGlzLnJvdXRlR2Z4LmNsZWFyKCk7XG4gICAgY29uc3Qgc2VnS2V5cyA9IFsnMS0yJywgJzItMycsICczLTQnLCAnNC01JywgJzUtNiddO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc2VnS2V5cy5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3QgcHRzID0gUk9VVEVfU0VHTUVOVFNbc2VnS2V5c1tpXV07XG4gICAgICBjb25zdCBkb25lID0gY2FtcGFpZ24uY29tcGxldGVkTGV2ZWxzLmluY2x1ZGVzKGkgKyAxKTtcbiAgICAgIHRoaXMucm91dGVHZngubGluZVN0eWxlKGRvbmUgPyA0IDogMi41LCBkb25lID8gMHg2MmUzN2QgOiAweGZmZDc2YSwgZG9uZSA/IDAuODUgOiAwLjQ1KTtcbiAgICAgIGZvciAobGV0IGogPSAwOyBqIDwgcHRzLmxlbmd0aCAtIDE7IGorKykge1xuICAgICAgICBjb25zdCBhID0gdGhpcy5ub3JtVG9TY3JlZW4ocHRzW2pdLngsIHB0c1tqXS55KTtcbiAgICAgICAgY29uc3QgYiA9IHRoaXMubm9ybVRvU2NyZWVuKHB0c1tqICsgMV0ueCwgcHRzW2ogKyAxXS55KTtcbiAgICAgICAgdGhpcy5yb3V0ZUdmeC5saW5lQmV0d2VlbihhLngsIGEueSwgYi54LCBiLnkpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFBvc2l0aW9uIG1pbGVzdG9uZSBtYXJrZXJzXG4gICAgY29uc3QgY29tcGFjdCA9IHcgPCA5MDA7XG4gICAgZm9yIChjb25zdCBudiBvZiB0aGlzLm5vZGVWaXN1YWxzKSB7XG4gICAgICBjb25zdCBwb3MgPSB0aGlzLm5vcm1Ub1NjcmVlbihudi5pbmZvLm5vcm1YLCBudi5pbmZvLm5vcm1ZKTtcbiAgICAgIG52LnJpbmcuc2V0UG9zaXRpb24ocG9zLngsIHBvcy55KTtcbiAgICAgIG52LmJhZGdlLnNldFBvc2l0aW9uKHBvcy54LCBwb3MueSAtIDYpLnNldERpc3BsYXlTaXplKGNvbXBhY3QgPyAyMiA6IDI4LCBjb21wYWN0ID8gMjIgOiAyOCk7XG4gICAgICBudi5zdGF0dXNJY29uLnNldFBvc2l0aW9uKHBvcy54ICsgMTQsIHBvcy55IC0gMTYpO1xuICAgICAgbnYuaGl0Wm9uZS5zZXRQb3NpdGlvbihwb3MueCwgcG9zLnkpO1xuXG4gICAgICBjb25zdCBsYmxXID0gTWF0aC5tYXgoNzgsIG52LmxhYmVsLndpZHRoICsgMTQpO1xuICAgICAgbnYubGFiZWxCZy5zZXRQb3NpdGlvbihwb3MueCwgcG9zLnkgKyAyMikuc2V0U2l6ZShsYmxXLCAyMCk7XG4gICAgICBudi5sYWJlbC5zZXRQb3NpdGlvbihwb3MueCwgcG9zLnkgKyAyMik7XG4gICAgfVxuXG4gICAgLy8gU2NhbGUgcGFydHkgc3ByaXRlcyByZWxhdGl2ZSB0byBtYXAgaGVpZ2h0XG4gICAgY29uc3QgY2hhckggPSBQaGFzZXIuTWF0aC5DbGFtcCh0aGlzLm1hcEggKiAwLjA4OCwgMzQsIDU0KTtcbiAgICB0aGlzLmxlYWRlci5zZXRTY2FsZShjaGFySCAvIE1hdGgubWF4KDEsIHRoaXMubGVhZGVyLmhlaWdodCkpO1xuICAgIHRoaXMuZm9sbG93ZXIxLnNldFNjYWxlKChjaGFySCAqIDAuODgpIC8gTWF0aC5tYXgoMSwgdGhpcy5mb2xsb3dlcjEuaGVpZ2h0KSk7XG4gICAgdGhpcy5mb2xsb3dlcjIuc2V0U2NhbGUoKGNoYXJIICogMC44MikgLyBNYXRoLm1heCgxLCB0aGlzLmZvbGxvd2VyMi5oZWlnaHQpKTtcblxuICAgIC8vIEFjdGlvbiBiYW5uZXIgYXQgYm90dG9tIGNlbnRlclxuICAgIGNvbnN0IGJhbm5lclNjYWxlID0gTWF0aC5taW4oMSwgKHcgLSAyNCkgLyA1ODAsIGggPCA0NDAgPyAwLjc4IDogMSk7XG4gICAgdGhpcy5iYW5uZXJDb250YWluZXIuc2V0UG9zaXRpb24odyAvIDIsIGggLSAoaCA8IDQ0MCA/IDM0IDogNDYpKS5zZXRTY2FsZShiYW5uZXJTY2FsZSk7XG5cbiAgICB0aGlzLmNyZWRpdEZvb3Rlci5zZXRQb3NpdGlvbih3IC0gMTAsIGggLSA4KTtcbiAgICB0aGlzLmh1ZC5sYXlvdXQodywgaCk7XG4gICAgdGhpcy51cGRhdGVQYXJ0eVZpc3VhbHMoZmFsc2UsIDEpO1xuICB9XG5cbiAgcHJpdmF0ZSB3YWxrVG9Ob2RlKHRhcmdldElkOiBMZXZlbElkKTogdm9pZCB7XG4gICAgY29uc3QgZGVzdCA9IGdldE5vZGVCeUlkKHRhcmdldElkKTtcbiAgICAvLyBGaW5kIG5lYXJlc3Qgbm9kZSB0byBjdXJyZW50IHBhcnR5IHBvc2l0aW9uIHRvIGZvbGxvdyBkb3R0ZWQgcm91dGUgc2VnbWVudHMgaWYgc2VxdWVudGlhbFxuICAgIGxldCBuZWFyZXN0SWQ6IExldmVsSWQgPSAxO1xuICAgIGxldCBiZXN0RCA9IEluZmluaXR5O1xuICAgIGZvciAoY29uc3QgbiBvZiBNQVBfTk9ERVMpIHtcbiAgICAgIGNvbnN0IGQgPSBNYXRoLmh5cG90KG4ubm9ybVggLSBjYW1wYWlnbi5wYXJ0eU5vcm1YLCBuLm5vcm1ZIC0gY2FtcGFpZ24ucGFydHlOb3JtWSk7XG4gICAgICBpZiAoZCA8IGJlc3REKSB7XG4gICAgICAgIGJlc3REID0gZDtcbiAgICAgICAgbmVhcmVzdElkID0gbi5pZDtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCBxdWV1ZTogQXJyYXk8eyB4OiBudW1iZXI7IHk6IG51bWJlciB9PiA9IFtdO1xuICAgIGlmIChuZWFyZXN0SWQgPT09IHRhcmdldElkICYmIGJlc3REIDwgMC4wNikge1xuICAgICAgaWYgKGlzTGV2ZWxVbmxvY2tlZCh0YXJnZXRJZCkpIHtcbiAgICAgICAgdGhpcy5lbnRlck1pbGVzdG9uZSh0YXJnZXRJZCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBpZiAobmVhcmVzdElkIDwgdGFyZ2V0SWQpIHtcbiAgICAgIGZvciAobGV0IGlkID0gbmVhcmVzdElkOyBpZCA8IHRhcmdldElkOyBpZCsrKSB7XG4gICAgICAgIGNvbnN0IHNlZyA9IFJPVVRFX1NFR01FTlRTW2Ake2lkfS0ke2lkICsgMX1gXTtcbiAgICAgICAgaWYgKHNlZykge1xuICAgICAgICAgIGZvciAobGV0IGkgPSAxOyBpIDwgc2VnLmxlbmd0aDsgaSsrKSBxdWV1ZS5wdXNoKHsgLi4uc2VnW2ldIH0pO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfSBlbHNlIGlmIChuZWFyZXN0SWQgPiB0YXJnZXRJZCkge1xuICAgICAgZm9yIChsZXQgaWQgPSBuZWFyZXN0SWQ7IGlkID4gdGFyZ2V0SWQ7IGlkLS0pIHtcbiAgICAgICAgY29uc3Qgc2VnID0gUk9VVEVfU0VHTUVOVFNbYCR7aWQgLSAxfS0ke2lkfWBdO1xuICAgICAgICBpZiAoc2VnKSB7XG4gICAgICAgICAgZm9yIChsZXQgaSA9IHNlZy5sZW5ndGggLSAyOyBpID49IDA7IGktLSkgcXVldWUucHVzaCh7IC4uLnNlZ1tpXSB9KTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICBxdWV1ZS5wdXNoKHsgeDogZGVzdC5ub3JtWCwgeTogZGVzdC5ub3JtWSB9KTtcbiAgICB9XG5cbiAgICB0aGlzLnRhcmdldFF1ZXVlID0gcXVldWU7XG4gICAgdGhpcy5wZW5kaW5nRW50ZXJOb2RlID0gaXNMZXZlbFVubG9ja2VkKHRhcmdldElkKSA/IHRhcmdldElkIDogbnVsbDtcbiAgICBnYW1lQXVkaW8ucGxheVNmeCgndWknKTtcbiAgfVxuXG4gIHB1YmxpYyBlbnRlck1pbGVzdG9uZShpZDogTGV2ZWxJZCk6IHZvaWQge1xuICAgIGlmICh0aGlzLl9lbnRlcmluZykgcmV0dXJuO1xuICAgIGlmICghaXNMZXZlbFVubG9ja2VkKGlkKSkgcmV0dXJuO1xuICAgIHRoaXMuX2VudGVyaW5nID0gdHJ1ZTtcbiAgICBnYW1lQXVkaW8ucGxheVNmeCgndWknKTtcblxuICAgIGNvbnN0IG5vZGUgPSBnZXROb2RlQnlJZChpZCk7XG4gICAgY2FtcGFpZ24ucGFydHlOb3JtWCA9IG5vZGUubm9ybVg7XG4gICAgY2FtcGFpZ24ucGFydHlOb3JtWSA9IG5vZGUubm9ybVk7XG4gICAgY2FtcGFpZ24uY3VycmVudE5vZGUgPSBpZDtcblxuICAgIGlmIChpZCA9PT0gNikge1xuICAgICAgdGhpcy5zY2VuZS5zdGFydCgnU2FuTHVpc0ZpbmFsZVNjZW5lJyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc2NlbmUuc3RhcnQoJ0xldmVsU2NlbmUnLCB7IGxldmVsSWQ6IGlkIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgY2hlY2tOZWFyTWlsZXN0b25lKCk6IHZvaWQge1xuICAgIGxldCBmb3VuZDogTWFwTm9kZUluZm8gfCBudWxsID0gbnVsbDtcbiAgICBsZXQgYmVzdEQgPSAwLjA2NTtcbiAgICBmb3IgKGNvbnN0IG4gb2YgTUFQX05PREVTKSB7XG4gICAgICBjb25zdCBkID0gTWF0aC5oeXBvdChuLm5vcm1YIC0gY2FtcGFpZ24ucGFydHlOb3JtWCwgbi5ub3JtWSAtIGNhbXBhaWduLnBhcnR5Tm9ybVkpO1xuICAgICAgaWYgKGQgPCBiZXN0RCkge1xuICAgICAgICBiZXN0RCA9IGQ7XG4gICAgICAgIGZvdW5kID0gbjtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLmFjdGl2ZU5lYXJOb2RlID0gZm91bmQ7XG4gICAgaWYgKGZvdW5kKSB7XG4gICAgICBjb25zdCB1bmxvY2tlZCA9IGlzTGV2ZWxVbmxvY2tlZChmb3VuZC5pZCk7XG4gICAgICBjb25zdCBjb21wbGV0ZWQgPSBjYW1wYWlnbi5jb21wbGV0ZWRMZXZlbHMuaW5jbHVkZXMoZm91bmQuaWQpO1xuICAgICAgdGhpcy5iYW5uZXJDb250YWluZXIuc2V0VmlzaWJsZSh0cnVlKTtcbiAgICAgIHRoaXMuYmFubmVyUG9ydHJhaXQuc2V0VGV4dHVyZShmb3VuZC5wb3J0cmFpdEtleSk7XG4gICAgICB0aGlzLmJhbm5lclRpdGxlLnNldFRleHQoZm91bmQubmFtZSk7XG5cbiAgICAgIGlmICh1bmxvY2tlZCkge1xuICAgICAgICB0aGlzLmJhbm5lckdvYWwuc2V0VGV4dChmb3VuZC5nb2FsVGV4dCk7XG4gICAgICAgIHRoaXMuYmFubmVyQnRuQmcuc2V0RmlsbFN0eWxlKGZvdW5kLmlkID09PSA2ID8gMHgyZDdhM2UgOiAweDliNGQxZik7XG4gICAgICAgIHRoaXMuYmFubmVyQnRuVGV4dC5zZXRUZXh0KGZvdW5kLmlkID09PSA2ID8gJ1x1MDBBMUNFTEVCUkFSIScgOiBjb21wbGV0ZWQgPyAnUkVKVUdBUicgOiAnXHUwMEExRU5UUkFSIScpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgY29uc3QgcHJldiA9IGZvdW5kLmlkID09PSA2ID8gJ2xvcyA1IGhpdG9zJyA6IGdldE5vZGVCeUlkKChmb3VuZC5pZCAtIDEpIGFzIExldmVsSWQpLnNob3J0TmFtZTtcbiAgICAgICAgdGhpcy5iYW5uZXJHb2FsLnNldFRleHQoYENvbXBsZXRhIHByaW1lcm8gJHtwcmV2fSBwYXJhIGRlc2Jsb3F1ZWFyIGVzdGUgbHVnYXIuYCk7XG4gICAgICAgIHRoaXMuYmFubmVyQnRuQmcuc2V0RmlsbFN0eWxlKDB4NGEzZDMzKTtcbiAgICAgICAgdGhpcy5iYW5uZXJCdG5UZXh0LnNldFRleHQoJ0JMT1FVRUFETycpO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmJhbm5lckNvbnRhaW5lci5zZXRWaXNpYmxlKGZhbHNlKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZVBhcnR5VmlzdWFscyhtb3Zpbmc6IGJvb2xlYW4sIGRpclg6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHBvcyA9IHRoaXMubm9ybVRvU2NyZWVuKGNhbXBhaWduLnBhcnR5Tm9ybVgsIGNhbXBhaWduLnBhcnR5Tm9ybVkpO1xuICAgIGNvbnN0IGZyYW1lID0gbW92aW5nID8gKE1hdGguZmxvb3IodGhpcy5hbmltVGltZSAqIDcpICUgMikgOiAtMTtcblxuICAgIHRoaXMucGFydHlTaGFkb3cuc2V0UG9zaXRpb24ocG9zLngsIHBvcy55ICsgMik7XG4gICAgdGhpcy5sZWFkZXIuc2V0UG9zaXRpb24ocG9zLngsIHBvcy55ICsgNCk7XG4gICAgdGhpcy5sZWFkZXIuc2V0VGV4dHVyZShmcmFtZSA9PT0gLTEgPyAnY2xlbWVudGVfaWRsZScgOiBmcmFtZSA9PT0gMCA/ICdjbGVtZW50ZV93YWxrMScgOiAnY2xlbWVudGVfd2FsazInKTtcbiAgICBpZiAoZGlyWCAhPT0gMCkgdGhpcy5sZWFkZXIuc2V0RmxpcFgoZGlyWCA8IDApO1xuXG4gICAgLy8gRm9sbG93ZXJzIGxhZyBzbW9vdGhseSBhbG9uZyB0cmFpbEhpc3RvcnlcbiAgICBjb25zdCBmMVB0ID0gdGhpcy50cmFpbEhpc3RvcnlbTWF0aC5taW4oMTAsIHRoaXMudHJhaWxIaXN0b3J5Lmxlbmd0aCAtIDEpXSB8fCB7IG54OiBjYW1wYWlnbi5wYXJ0eU5vcm1YLCBueTogY2FtcGFpZ24ucGFydHlOb3JtWSB9O1xuICAgIGNvbnN0IGYyUHQgPSB0aGlzLnRyYWlsSGlzdG9yeVtNYXRoLm1pbigyMCwgdGhpcy50cmFpbEhpc3RvcnkubGVuZ3RoIC0gMSldIHx8IHsgbng6IGNhbXBhaWduLnBhcnR5Tm9ybVgsIG55OiBjYW1wYWlnbi5wYXJ0eU5vcm1ZIH07XG4gICAgY29uc3QgcDEgPSB0aGlzLm5vcm1Ub1NjcmVlbihmMVB0Lm54LCBmMVB0Lm55KTtcbiAgICBjb25zdCBwMiA9IHRoaXMubm9ybVRvU2NyZWVuKGYyUHQubngsIGYyUHQubnkpO1xuXG4gICAgdGhpcy5mb2xsb3dlcjEuc2V0UG9zaXRpb24ocDEueCAtIDE0LCBwMS55ICsgMik7XG4gICAgdGhpcy5mb2xsb3dlcjEuc2V0VGV4dHVyZShmcmFtZSA9PT0gLTEgPyAnam9hcXVpbl9pZGxlJyA6IGZyYW1lID09PSAwID8gJ2pvYXF1aW5fd2FsazEnIDogJ2pvYXF1aW5fd2FsazInKTtcbiAgICBpZiAoZGlyWCAhPT0gMCkgdGhpcy5mb2xsb3dlcjEuc2V0RmxpcFgoZGlyWCA8IDApO1xuXG4gICAgdGhpcy5mb2xsb3dlcjIuc2V0UG9zaXRpb24ocDIueCAtIDI4LCBwMi55ICsgNCk7XG4gICAgdGhpcy5mb2xsb3dlcjIuc2V0VGV4dHVyZShmcmFtZSA9PT0gLTEgPyAnbWF0ZW9faWRsZScgOiBmcmFtZSA9PT0gMCA/ICdtYXRlb19pZGxlJyA6ICdtYXRlb193YWxrMicpO1xuICAgIGlmIChkaXJYICE9PSAwKSB0aGlzLmZvbGxvd2VyMi5zZXRGbGlwWChkaXJYIDwgMCk7XG5cbiAgICBpZiAod2luZG93LmdhbWUpIHtcbiAgICAgIHdpbmRvdy5nYW1lLnN0YXRlLnBsYXllciA9IHsgeDogTWF0aC5yb3VuZChwb3MueCksIHk6IE1hdGgucm91bmQocG9zLnkpIH07XG4gICAgfVxuICB9XG5cbiAgdXBkYXRlKF90aW1lOiBudW1iZXIsIGRlbHRhOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBkdCA9IE1hdGgubWluKGRlbHRhLCA1MCkgLyAxMDAwO1xuICAgIHRoaXMuYW5pbVRpbWUgKz0gZHQ7XG5cbiAgICAvLyBQdWxzZSB1bmxvY2tlZCBuZXh0IG1pbGVzdG9uZSByaW5nXG4gICAgZm9yIChjb25zdCBudiBvZiB0aGlzLm5vZGVWaXN1YWxzKSB7XG4gICAgICBjb25zdCB1bmxvY2tlZCA9IGlzTGV2ZWxVbmxvY2tlZChudi5pbmZvLmlkKTtcbiAgICAgIGNvbnN0IGNvbXBsZXRlZCA9IGNhbXBhaWduLmNvbXBsZXRlZExldmVscy5pbmNsdWRlcyhudi5pbmZvLmlkKTtcbiAgICAgIGlmICh1bmxvY2tlZCAmJiAhY29tcGxldGVkKSB7XG4gICAgICAgIGNvbnN0IHB1bHNlID0gMSArIE1hdGguc2luKHRoaXMuYW5pbVRpbWUgKiA0LjUpICogMC4xNjtcbiAgICAgICAgbnYucmluZy5zZXRTY2FsZShwdWxzZSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBudi5yaW5nLnNldFNjYWxlKDEpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIEtleWJvYXJkIG1vdmVtZW50XG4gICAgbGV0IGt4ID0gMDtcbiAgICBsZXQga3kgPSAwO1xuICAgIGlmICh0aGlzLmN1cnNvcnM/LmxlZnQuaXNEb3duIHx8IHRoaXMud2FzZD8uQS5pc0Rvd24pIGt4IC09IDE7XG4gICAgaWYgKHRoaXMuY3Vyc29ycz8ucmlnaHQuaXNEb3duIHx8IHRoaXMud2FzZD8uRC5pc0Rvd24pIGt4ICs9IDE7XG4gICAgaWYgKHRoaXMuY3Vyc29ycz8udXAuaXNEb3duIHx8IHRoaXMud2FzZD8uVy5pc0Rvd24pIGt5IC09IDE7XG4gICAgaWYgKHRoaXMuY3Vyc29ycz8uZG93bi5pc0Rvd24gfHwgdGhpcy53YXNkPy5TLmlzRG93bikga3kgKz0gMTtcblxuICAgIGxldCBtb3ZpbmcgPSBmYWxzZTtcbiAgICBsZXQgZGlyWCA9IDA7XG4gICAgY29uc3Qgc3BlZWQgPSAwLjIyOyAvLyBub3JtYWxpemVkIG1hcCB1bml0cyBwZXIgc2Vjb25kXG5cbiAgICBpZiAoa3ggIT09IDAgfHwga3kgIT09IDApIHtcbiAgICAgIHRoaXMudGFyZ2V0UXVldWUgPSBbXTtcbiAgICAgIHRoaXMucGVuZGluZ0VudGVyTm9kZSA9IG51bGw7XG4gICAgICBjb25zdCBsZW4gPSBNYXRoLmh5cG90KGt4LCBreSk7XG4gICAgICBjYW1wYWlnbi5wYXJ0eU5vcm1YID0gUGhhc2VyLk1hdGguQ2xhbXAoY2FtcGFpZ24ucGFydHlOb3JtWCArIChreCAvIGxlbikgKiBzcGVlZCAqIGR0LCAwLjA1LCAwLjk1KTtcbiAgICAgIGNhbXBhaWduLnBhcnR5Tm9ybVkgPSBQaGFzZXIuTWF0aC5DbGFtcChjYW1wYWlnbi5wYXJ0eU5vcm1ZICsgKGt5IC8gbGVuKSAqIHNwZWVkICogZHQsIDAuMDgsIDAuOTIpO1xuICAgICAgbW92aW5nID0gdHJ1ZTtcbiAgICAgIGRpclggPSBreDtcbiAgICB9IGVsc2UgaWYgKHRoaXMudGFyZ2V0UXVldWUubGVuZ3RoID4gMCkge1xuICAgICAgY29uc3QgbmV4dCA9IHRoaXMudGFyZ2V0UXVldWVbMF07XG4gICAgICBjb25zdCBkeCA9IG5leHQueCAtIGNhbXBhaWduLnBhcnR5Tm9ybVg7XG4gICAgICBjb25zdCBkeSA9IG5leHQueSAtIGNhbXBhaWduLnBhcnR5Tm9ybVk7XG4gICAgICBjb25zdCBkaXN0ID0gTWF0aC5oeXBvdChkeCwgZHkpO1xuICAgICAgaWYgKGRpc3QgPD0gc3BlZWQgKiBkdCAqIDEuMTUpIHtcbiAgICAgICAgY2FtcGFpZ24ucGFydHlOb3JtWCA9IG5leHQueDtcbiAgICAgICAgY2FtcGFpZ24ucGFydHlOb3JtWSA9IG5leHQueTtcbiAgICAgICAgdGhpcy50YXJnZXRRdWV1ZS5zaGlmdCgpO1xuICAgICAgICBpZiAodGhpcy50YXJnZXRRdWV1ZS5sZW5ndGggPT09IDAgJiYgdGhpcy5wZW5kaW5nRW50ZXJOb2RlKSB7XG4gICAgICAgICAgY29uc3QgaWQgPSB0aGlzLnBlbmRpbmdFbnRlck5vZGU7XG4gICAgICAgICAgdGhpcy5wZW5kaW5nRW50ZXJOb2RlID0gbnVsbDtcbiAgICAgICAgICB0aGlzLmNoZWNrTmVhck1pbGVzdG9uZSgpO1xuICAgICAgICAgIC8vIEtlZXAgYmFubmVyIG9wZW4gcmVhZHkgdG8gZW50ZXIsIG9yIGlmIGFscmVhZHkgYXQgZGVzdGluYXRpb24gZW50ZXIgc21vb3RobHlcbiAgICAgICAgICBpZiAoaXNMZXZlbFVubG9ja2VkKGlkKSkge1xuICAgICAgICAgICAgdGhpcy5lbnRlck1pbGVzdG9uZShpZCk7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjYW1wYWlnbi5wYXJ0eU5vcm1YICs9IChkeCAvIGRpc3QpICogc3BlZWQgKiBkdDtcbiAgICAgICAgY2FtcGFpZ24ucGFydHlOb3JtWSArPSAoZHkgLyBkaXN0KSAqIHNwZWVkICogZHQ7XG4gICAgICAgIG1vdmluZyA9IHRydWU7XG4gICAgICAgIGRpclggPSBkeDtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBpZiAobW92aW5nKSB7XG4gICAgICB0aGlzLnRyYWlsSGlzdG9yeS51bnNoaWZ0KHsgbng6IGNhbXBhaWduLnBhcnR5Tm9ybVgsIG55OiBjYW1wYWlnbi5wYXJ0eU5vcm1ZIH0pO1xuICAgICAgaWYgKHRoaXMudHJhaWxIaXN0b3J5Lmxlbmd0aCA+IDI2KSB0aGlzLnRyYWlsSGlzdG9yeS5wb3AoKTtcbiAgICAgIHRoaXMuc3RlcFNvdW5kVGltZXIgLT0gZHQ7XG4gICAgICBpZiAodGhpcy5zdGVwU291bmRUaW1lciA8PSAwKSB7XG4gICAgICAgIHRoaXMuc3RlcFNvdW5kVGltZXIgPSAwLjI4O1xuICAgICAgICBnYW1lQXVkaW8ucGxheVNmeCgnc3RlcCcsIHsgdm9sdW1lOiAwLjI4LCBqaXR0ZXI6IDAuMTIgfSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgdGhpcy51cGRhdGVQYXJ0eVZpc3VhbHMobW92aW5nLCBkaXJYKTtcbiAgICB0aGlzLmNoZWNrTmVhck1pbGVzdG9uZSgpO1xuXG4gICAgLy8gRW50ZXIgbWlsZXN0b25lIHZpYSBTcGFjZSAvIEVudGVyXG4gICAgaWYgKFxuICAgICAgKFBoYXNlci5JbnB1dC5LZXlib2FyZC5KdXN0RG93bih0aGlzLnNwYWNlS2V5KSB8fCBQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuSnVzdERvd24odGhpcy5lbnRlcktleSkpICYmXG4gICAgICB0aGlzLmFjdGl2ZU5lYXJOb2RlICYmXG4gICAgICBpc0xldmVsVW5sb2NrZWQodGhpcy5hY3RpdmVOZWFyTm9kZS5pZClcbiAgICApIHtcbiAgICAgIHRoaXMuZW50ZXJNaWxlc3RvbmUodGhpcy5hY3RpdmVOZWFyTm9kZS5pZCk7XG4gICAgfVxuICB9XG59XG4iLCAiaW1wb3J0IHR5cGUgeyBMZXZlbElkIH0gZnJvbSAnLi4vdHlwZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIE1hcE5vZGVJbmZvIHtcbiAgaWQ6IExldmVsSWQ7XG4gIG5hbWU6IHN0cmluZztcbiAgc2hvcnROYW1lOiBzdHJpbmc7XG4gIHJlZ2lvbjogc3RyaW5nO1xuICBoZXJvTmFtZTogc3RyaW5nO1xuICBwb3J0cmFpdEtleTogc3RyaW5nO1xuICBnb2FsVGV4dDogc3RyaW5nO1xuICBjb250cm9sc0hpbnREZXNrdG9wOiBzdHJpbmc7XG4gIGNvbnRyb2xzSGludFRvdWNoOiBzdHJpbmc7XG4gIG5vcm1YOiBudW1iZXI7XG4gIG5vcm1ZOiBudW1iZXI7XG59XG5cbmV4cG9ydCBjb25zdCBNQVBfTk9ERVM6IE1hcE5vZGVJbmZvW10gPSBbXG4gIHtcbiAgICBpZDogMSxcbiAgICBuYW1lOiAnMS4gQlVFTk9TIEFJUkVTJyxcbiAgICBzaG9ydE5hbWU6ICdCdWVub3MgQWlyZXMnLFxuICAgIHJlZ2lvbjogJ0FsdGEgbW9udGFcdTAwRjFhIGNvbiBuZWJsaW5hIHkgcG9zYWRhJyxcbiAgICBoZXJvTmFtZTogJ01hdGVvIHkgc3UgcGVycm8nLFxuICAgIHBvcnRyYWl0S2V5OiAncG9ydHJhaXRfbWF0ZW8nLFxuICAgIGdvYWxUZXh0OiAnUmVjb2dlIDEyIHByb3Zpc2lvbmVzLCBzYWNvcyB5IGhlcnJhbWllbnRhcyBhbnRlcyBkZSBxdWUgc2UgYWNhYmUgZWwgdGllbXBvLicsXG4gICAgY29udHJvbHNIaW50RGVza3RvcDogJ1x1MjE5MCBcdTIxOTIgLyBBIEQgbW92ZXJzZSBcdTAwQjcgRXNwYWNpbyBzYWx0YXInLFxuICAgIGNvbnRyb2xzSGludFRvdWNoOiAnVXNhIGxvcyBib3RvbmVzIFx1MjVDMCBcdTI1QjYgeSBcdTJCMDYgcGFyYSBzYWx0YXInLFxuICAgIG5vcm1YOiAwLjE2NSxcbiAgICBub3JtWTogMC4yMDUsXG4gIH0sXG4gIHtcbiAgICBpZDogMixcbiAgICBuYW1lOiAnMi4gTEEgVEVCQUlEQScsXG4gICAgc2hvcnROYW1lOiAnTGEgVGViYWlkYScsXG4gICAgcmVnaW9uOiAnQm9zcXVlIGhcdTAwRkFtZWRvIHkgZGVycnVtYmUgXHUwMEI3IFF1ZWJyYWRhIExhIFRlYmFpZGEnLFxuICAgIGhlcm9OYW1lOiAnTWFlc3RybyBQZWRybycsXG4gICAgcG9ydHJhaXRLZXk6ICdwb3J0cmFpdF9wZWRybycsXG4gICAgZ29hbFRleHQ6ICdDb3J0YSA4IHRyb25jb3MgeSByb2NhcyBkZWwgZGVycnVtYmUgY29uIHR1IGhhY2hhIGVzcXVpdmFuZG8gcGllZHJhcyBxdWUgcnVlZGFuLicsXG4gICAgY29udHJvbHNIaW50RGVza3RvcDogJ1x1MjE5MCBcdTIxOTIgbW92ZXJzZSBcdTAwQjcgRXNwYWNpbyBoYWNoYSBcdTAwQjcgXHUyMTkxIHNhbHRhcicsXG4gICAgY29udHJvbHNIaW50VG91Y2g6ICdVc2EgXHUyNUMwIFx1MjVCNiwgXHUyQjA2IHNhbHRhciB5IFx1RDgzRVx1REU5MyBoYWNoYScsXG4gICAgbm9ybVg6IDAuMjU1LFxuICAgIG5vcm1ZOiAwLjU3NSxcbiAgfSxcbiAge1xuICAgIGlkOiAzLFxuICAgIG5hbWU6ICczLiBFTCBDUlVDRScsXG4gICAgc2hvcnROYW1lOiAnRWwgQ3J1Y2UnLFxuICAgIHJlZ2lvbjogJ1JcdTAwRURvIERvcm1pbFx1MDBGM24gYmFqbyBsbHV2aWEgdG9ycmVuY2lhbCcsXG4gICAgaGVyb05hbWU6ICdEb24gSm9hcXVcdTAwRURuJyxcbiAgICBwb3J0cmFpdEtleTogJ3BvcnRyYWl0X2pvYXF1aW4nLFxuICAgIGdvYWxUZXh0OiAnQ3J1emEgZWwgUlx1MDBFRG8gRG9ybWlsXHUwMEYzbiBzYWx0YW5kbyBlbnRyZSBwaWVkcmFzIHkgdHJvbmNvcyBmbG90YW50ZXMgYmFqbyBsYSB0b3JtZW50YS4nLFxuICAgIGNvbnRyb2xzSGludERlc2t0b3A6ICdcdTIxOTAgXHUyMTkyIC8gQSBEIG1vdmVyc2UgXHUwMEI3IEVzcGFjaW8gLyBcdTIxOTEgc2FsdGFyJyxcbiAgICBjb250cm9sc0hpbnRUb3VjaDogJ1VzYSBcdTI1QzAgXHUyNUI2IHkgXHUyQjA2IHBhcmEgc2FsdGFyIGVudHJlIHBpZWRyYXMnLFxuICAgIG5vcm1YOiAwLjQzMixcbiAgICBub3JtWTogMC41NTUsXG4gIH0sXG4gIHtcbiAgICBpZDogNCxcbiAgICBuYW1lOiAnNC4gTEEgSk9TRUZJTkEnLFxuICAgIHNob3J0TmFtZTogJ0xhIEpvc2VmaW5hJyxcbiAgICByZWdpb246ICdSXHUwMEVEbyBTYW1hblx1MDBFMSBjYXVkYWxvc28nLFxuICAgIGhlcm9OYW1lOiAnTWFlc3RybyBQZWRybywgUGFkcmUgQ2xlbWVudGUgeSBEb24gSm9hcXVcdTAwRURuJyxcbiAgICBwb3J0cmFpdEtleTogJ3BvcnRyYWl0X2NsZW1lbnRlJyxcbiAgICBnb2FsVGV4dDogJ1JlY29nZSA2IHRhYmxhcyBmbG90YW50ZXMgeSBsbFx1MDBFOXZhbGFzIGFsIGJvcmRlIGRlbCByXHUwMEVEbyBwYXJhIGFybWFyIGVsIHB1ZW50ZSB5IGNydXphci4nLFxuICAgIGNvbnRyb2xzSGludERlc2t0b3A6ICdcdTIxOTAgXHUyMTkyIG1vdmVyc2UgXHUwMEI3IEVzcGFjaW8gLyBcdTIxOTEgc2FsdGFyIHkgY29uc3RydWlyJyxcbiAgICBjb250cm9sc0hpbnRUb3VjaDogJ1JlY29nZSB0YWJsYXMgeSBsbFx1MDBFOXZhbGFzIGFsIGJvcmRlIGRlbCBwdWVudGUnLFxuICAgIG5vcm1YOiAwLjU3NSxcbiAgICBub3JtWTogMC43MjUsXG4gIH0sXG4gIHtcbiAgICBpZDogNSxcbiAgICBuYW1lOiAnNS4gRUwgUFJPRElHSU8nLFxuICAgIHNob3J0TmFtZTogJ0VsIFByb2RpZ2lvJyxcbiAgICByZWdpb246ICdDYXZlcm5hIHkgc2VsdmEgcHJvZnVuZGEnLFxuICAgIGhlcm9OYW1lOiAnTWF0ZW8sIHN1IHBlcnJvIHkgRG9cdTAwRjFhIE1lcmNlZGVzJyxcbiAgICBwb3J0cmFpdEtleTogJ3BvcnRyYWl0X21lcmNlZGVzJyxcbiAgICBnb2FsVGV4dDogJ0V4cGxvcmEgbGEgY2F2ZXJuYSBlc3F1aXZhbmRvIG11cmNpXHUwMEU5bGFnb3MgeSBsbGV2YSA2IHBsYW50YXMgbWVkaWNpbmFsZXMgYSBEb1x1MDBGMWEgTWVyY2VkZXMuJyxcbiAgICBjb250cm9sc0hpbnREZXNrdG9wOiAnXHUyMTkwIFx1MjE5MiBtb3ZlcnNlIFx1MDBCNyBFc3BhY2lvIC8gXHUyMTkxIHNhbHRhcicsXG4gICAgY29udHJvbHNIaW50VG91Y2g6ICdVc2EgXHUyNUMwIFx1MjVCNiB5IFx1MkIwNiBwYXJhIGVzcXVpdmFyIHkgcmVjb2dlciBwbGFudGFzJyxcbiAgICBub3JtWDogMC44NTUsXG4gICAgbm9ybVk6IDAuMzM1LFxuICB9LFxuICB7XG4gICAgaWQ6IDYsXG4gICAgbmFtZTogJ0NNLiBTQU4gTFVJUycsXG4gICAgc2hvcnROYW1lOiAnQ00uIFNhbiBMdWlzJyxcbiAgICByZWdpb246ICdQbGF6YSBkZSBGdW5kYWNpXHUwMEYzbiAoMTg3NSAtIDE4ODIpJyxcbiAgICBoZXJvTmFtZTogJ1RvZGEgbGEgZXhwZWRpY2lcdTAwRjNuJyxcbiAgICBwb3J0cmFpdEtleTogJ3BvcnRyYWl0X2NsZW1lbnRlJyxcbiAgICBnb2FsVGV4dDogJ1x1MDBBMVRvZG9zIGxvcyBoaXRvcyBjb21wbGV0YWRvcyEgRW50cmEgYSBsYSBwbGF6YSBwYXJhIGNlbGVicmFyIGxhIGZ1bmRhY2lcdTAwRjNuIGRlIFNhbiBMdWlzLicsXG4gICAgY29udHJvbHNIaW50RGVza3RvcDogJ1B1bHNhIEVzcGFjaW8gbyBjbGljIHBhcmEgZW50cmFyJyxcbiAgICBjb250cm9sc0hpbnRUb3VjaDogJ1RvY2EgcGFyYSBjZWxlYnJhciBsYSBmdW5kYWNpXHUwMEYzbicsXG4gICAgbm9ybVg6IDAuMzQ1LFxuICAgIG5vcm1ZOiAwLjQyNSxcbiAgfSxcbl07XG5cbi8vIFdheXBvaW50cyB0cmFjaW5nIHRoZSBkb3R0ZWQgcm91dGUgb24gbWFwYV9zYW5fbHVpcy5qcGcgKG5vcm1hbGl6ZWQgMC4uMSlcbmV4cG9ydCBjb25zdCBST1VURV9TRUdNRU5UUzogUmVjb3JkPHN0cmluZywgQXJyYXk8eyB4OiBudW1iZXI7IHk6IG51bWJlciB9Pj4gPSB7XG4gICcxLTInOiBbXG4gICAgeyB4OiAwLjE2NSwgeTogMC4yMDUgfSxcbiAgICB7IHg6IDAuMjE1LCB5OiAwLjIyNSB9LFxuICAgIHsgeDogMC4yMzgsIHk6IDAuMjg1IH0sXG4gICAgeyB4OiAwLjI3NSwgeTogMC4zNTUgfSxcbiAgICB7IHg6IDAuMjcwLCB5OiAwLjQ2NSB9LFxuICAgIHsgeDogMC4yNTUsIHk6IDAuNTc1IH0sXG4gIF0sXG4gICcyLTMnOiBbXG4gICAgeyB4OiAwLjI1NSwgeTogMC41NzUgfSxcbiAgICB7IHg6IDAuMjg1LCB5OiAwLjYyNSB9LFxuICAgIHsgeDogMC4zNDUsIHk6IDAuNjc1IH0sXG4gICAgeyB4OiAwLjQyNSwgeTogMC43MTUgfSxcbiAgICB7IHg6IDAuNDY1LCB5OiAwLjY2NSB9LFxuICAgIHsgeDogMC40MzIsIHk6IDAuNTU1IH0sXG4gIF0sXG4gICczLTQnOiBbXG4gICAgeyB4OiAwLjQzMiwgeTogMC41NTUgfSxcbiAgICB7IHg6IDAuNDc1LCB5OiAwLjYyMCB9LFxuICAgIHsgeDogMC41MTUsIHk6IDAuNjY4IH0sXG4gICAgeyB4OiAwLjU3NSwgeTogMC43MjUgfSxcbiAgXSxcbiAgJzQtNSc6IFtcbiAgICB7IHg6IDAuNTc1LCB5OiAwLjcyNSB9LFxuICAgIHsgeDogMC42MjUsIHk6IDAuNjY1IH0sXG4gICAgeyB4OiAwLjY1MiwgeTogMC41NTUgfSxcbiAgICB7IHg6IDAuNzE1LCB5OiAwLjUyNSB9LFxuICAgIHsgeDogMC43OTAsIHk6IDAuNDU1IH0sXG4gICAgeyB4OiAwLjg1NSwgeTogMC4zMzUgfSxcbiAgXSxcbiAgJzUtNic6IFtcbiAgICB7IHg6IDAuODU1LCB5OiAwLjMzNSB9LFxuICAgIHsgeDogMC43NDAsIHk6IDAuNTEwIH0sXG4gICAgeyB4OiAwLjU3NSwgeTogMC41NDUgfSxcbiAgICB7IHg6IDAuNDI1LCB5OiAwLjQ5NSB9LFxuICAgIHsgeDogMC4zNDUsIHk6IDAuNDI1IH0sXG4gIF0sXG59O1xuXG5leHBvcnQgZnVuY3Rpb24gZ2V0Tm9kZUJ5SWQoaWQ6IExldmVsSWQpOiBNYXBOb2RlSW5mbyB7XG4gIHJldHVybiBNQVBfTk9ERVMuZmluZCgobikgPT4gbi5pZCA9PT0gaWQpIHx8IE1BUF9OT0RFU1swXTtcbn1cbiIsICJpbXBvcnQgUGhhc2VyIGZyb20gJ3BoYXNlcic7XG5pbXBvcnQgeyBjYW1wYWlnbiB9IGZyb20gJy4uL3R5cGVzJztcbmltcG9ydCB7IGdhbWVBdWRpbyB9IGZyb20gJy4uL2F1ZGlvJztcblxuZXhwb3J0IGludGVyZmFjZSBIdWRPcHRpb25zIHtcbiAgc2hvd0JhY2tUb01hcD86IGJvb2xlYW47XG4gIG9uQmFja1RvTWFwPzogKCkgPT4gdm9pZDtcbiAgb2JqZWN0aXZlTGFiZWw/OiBzdHJpbmc7XG59XG5cbmV4cG9ydCBjbGFzcyBIdWRPdmVybGF5IHtcbiAgcHJpdmF0ZSBzY2VuZTogUGhhc2VyLlNjZW5lO1xuICBwcml2YXRlIGNvbnRhaW5lcjogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcbiAgcHJpdmF0ZSBiZ0JhcjogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuXG4gIHByaXZhdGUgdmlkYUljb246IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgcHJpdmF0ZSB2aWRhQmFyQmc6IFBoYXNlci5HYW1lT2JqZWN0cy5SZWN0YW5nbGU7XG4gIHByaXZhdGUgdmlkYUJhckZpbGw6IFBoYXNlci5HYW1lT2JqZWN0cy5SZWN0YW5nbGU7XG4gIHByaXZhdGUgdmlkYVRleHQ6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuXG4gIHByaXZhdGUgY29taWRhSWNvbjogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIGNvbWlkYUJhckJnOiBQaGFzZXIuR2FtZU9iamVjdHMuUmVjdGFuZ2xlO1xuICBwcml2YXRlIGNvbWlkYUJhckZpbGw6IFBoYXNlci5HYW1lT2JqZWN0cy5SZWN0YW5nbGU7XG4gIHByaXZhdGUgY29taWRhVGV4dDogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG5cbiAgcHJpdmF0ZSBoZXJySWNvbjogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIGhlcnJCYXJCZzogUGhhc2VyLkdhbWVPYmplY3RzLlJlY3RhbmdsZTtcbiAgcHJpdmF0ZSBoZXJyQmFyRmlsbDogUGhhc2VyLkdhbWVPYmplY3RzLlJlY3RhbmdsZTtcbiAgcHJpdmF0ZSBoZXJyVGV4dDogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG5cbiAgcHJpdmF0ZSBvYmpCZzogUGhhc2VyLkdhbWVPYmplY3RzLlJlY3RhbmdsZTtcbiAgcHJpdmF0ZSBvYmpUZXh0OiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcblxuICBwcml2YXRlIG11dGVCdG5CZzogUGhhc2VyLkdhbWVPYmplY3RzLlJlY3RhbmdsZTtcbiAgcHJpdmF0ZSBtdXRlQnRuVGV4dDogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG5cbiAgcHJpdmF0ZSBiYWNrQnRuQmc6IFBoYXNlci5HYW1lT2JqZWN0cy5SZWN0YW5nbGUgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBiYWNrQnRuVGV4dDogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQgfCBudWxsID0gbnVsbDtcblxuICBwcml2YXRlIGJhck1heFcgPSA3ODtcblxuICBjb25zdHJ1Y3RvcihzY2VuZTogUGhhc2VyLlNjZW5lLCBvcHRzOiBIdWRPcHRpb25zID0ge30pIHtcbiAgICB0aGlzLnNjZW5lID0gc2NlbmU7XG4gICAgdGhpcy5jb250YWluZXIgPSBzY2VuZS5hZGQuY29udGFpbmVyKDAsIDApLnNldERlcHRoKDUwMCk7XG5cbiAgICB0aGlzLmJnQmFyID0gc2NlbmUuYWRkLmdyYXBoaWNzKCk7XG4gICAgdGhpcy5jb250YWluZXIuYWRkKHRoaXMuYmdCYXIpO1xuXG4gICAgY29uc3QgbGFiZWxTdHlsZTogUGhhc2VyLlR5cGVzLkdhbWVPYmplY3RzLlRleHQuVGV4dFN0eWxlID0ge1xuICAgICAgZm9udEZhbWlseTogJ1NpbGtzY3JlZW4sIG1vbm9zcGFjZScsXG4gICAgICBmb250U2l6ZTogJzEycHgnLFxuICAgICAgY29sb3I6ICcjZmZmOGU3JyxcbiAgICAgIHN0cm9rZTogJyMyNDE2MGInLFxuICAgICAgc3Ryb2tlVGhpY2tuZXNzOiAzLFxuICAgIH07XG5cbiAgICAvLyBWaWRhIC8gXHUwMEMxbmltb1xuICAgIHRoaXMudmlkYUljb24gPSBzY2VuZS5hZGQuaW1hZ2UoMCwgMCwgJ3VpX2hlYXJ0Jykuc2V0T3JpZ2luKDAuNSk7XG4gICAgdGhpcy52aWRhQmFyQmcgPSBzY2VuZS5hZGQucmVjdGFuZ2xlKDAsIDAsIHRoaXMuYmFyTWF4VywgMTIsIDB4MmIxYTEwKS5zZXRPcmlnaW4oMCwgMC41KS5zZXRTdHJva2VTdHlsZSgyLCAweDZiNGEyYik7XG4gICAgdGhpcy52aWRhQmFyRmlsbCA9IHNjZW5lLmFkZC5yZWN0YW5nbGUoMCwgMCwgdGhpcy5iYXJNYXhXIC0gMiwgOCwgMHhkOTQxM2IpLnNldE9yaWdpbigwLCAwLjUpO1xuICAgIHRoaXMudmlkYVRleHQgPSBzY2VuZS5hZGQudGV4dCgwLCAwLCAnOTAlJywgbGFiZWxTdHlsZSkuc2V0T3JpZ2luKDAsIDAuNSk7XG5cbiAgICAvLyBDb21pZGFcbiAgICB0aGlzLmNvbWlkYUljb24gPSBzY2VuZS5hZGQuaW1hZ2UoMCwgMCwgJ3VpX2Zvb2QnKS5zZXRPcmlnaW4oMC41KTtcbiAgICB0aGlzLmNvbWlkYUJhckJnID0gc2NlbmUuYWRkLnJlY3RhbmdsZSgwLCAwLCB0aGlzLmJhck1heFcsIDEyLCAweDJiMWExMCkuc2V0T3JpZ2luKDAsIDAuNSkuc2V0U3Ryb2tlU3R5bGUoMiwgMHg2YjRhMmIpO1xuICAgIHRoaXMuY29taWRhQmFyRmlsbCA9IHNjZW5lLmFkZC5yZWN0YW5nbGUoMCwgMCwgdGhpcy5iYXJNYXhXIC0gMiwgOCwgMHhlOGE4MzgpLnNldE9yaWdpbigwLCAwLjUpO1xuICAgIHRoaXMuY29taWRhVGV4dCA9IHNjZW5lLmFkZC50ZXh0KDAsIDAsICc4MCUnLCBsYWJlbFN0eWxlKS5zZXRPcmlnaW4oMCwgMC41KTtcblxuICAgIC8vIEhlcnJhbWllbnRhc1xuICAgIHRoaXMuaGVyckljb24gPSBzY2VuZS5hZGQuaW1hZ2UoMCwgMCwgJ3VpX2F4ZScpLnNldE9yaWdpbigwLjUpO1xuICAgIHRoaXMuaGVyckJhckJnID0gc2NlbmUuYWRkLnJlY3RhbmdsZSgwLCAwLCB0aGlzLmJhck1heFcsIDEyLCAweDJiMWExMCkuc2V0T3JpZ2luKDAsIDAuNSkuc2V0U3Ryb2tlU3R5bGUoMiwgMHg2YjRhMmIpO1xuICAgIHRoaXMuaGVyckJhckZpbGwgPSBzY2VuZS5hZGQucmVjdGFuZ2xlKDAsIDAsIHRoaXMuYmFyTWF4VyAtIDIsIDgsIDB4NWM5ZWM5KS5zZXRPcmlnaW4oMCwgMC41KTtcbiAgICB0aGlzLmhlcnJUZXh0ID0gc2NlbmUuYWRkLnRleHQoMCwgMCwgJzc1JScsIGxhYmVsU3R5bGUpLnNldE9yaWdpbigwLCAwLjUpO1xuXG4gICAgLy8gT2JqZWN0aXZlIHBpbGxcbiAgICB0aGlzLm9iakJnID0gc2NlbmUuYWRkLnJlY3RhbmdsZSgwLCAwLCAyMjAsIDMyLCAweDNiMjYxNiwgMC45NCkuc2V0T3JpZ2luKDAuNSkuc2V0U3Ryb2tlU3R5bGUoMiwgMHhjODliNTIpO1xuICAgIHRoaXMub2JqVGV4dCA9IHNjZW5lLmFkZC50ZXh0KDAsIDAsIG9wdHMub2JqZWN0aXZlTGFiZWwgfHwgJycsIHtcbiAgICAgIGZvbnRGYW1pbHk6ICdTaWxrc2NyZWVuLCBtb25vc3BhY2UnLFxuICAgICAgZm9udFNpemU6ICcxM3B4JyxcbiAgICAgIGNvbG9yOiAnI2ZmZGY4YycsXG4gICAgICBzdHJva2U6ICcjMWUxMjA5JyxcbiAgICAgIHN0cm9rZVRoaWNrbmVzczogMyxcbiAgICB9KS5zZXRPcmlnaW4oMC41KTtcblxuICAgIC8vIE11dGUgYnV0dG9uXG4gICAgdGhpcy5tdXRlQnRuQmcgPSBzY2VuZS5hZGQucmVjdGFuZ2xlKDAsIDAsIDQ0LCAzNCwgMHg0YTMxMWMsIDAuOTUpXG4gICAgICAuc2V0T3JpZ2luKDAuNSlcbiAgICAgIC5zZXRTdHJva2VTdHlsZSgyLCAweGM4OWI1MilcbiAgICAgIC5zZXRJbnRlcmFjdGl2ZSh7IHVzZUhhbmRDdXJzb3I6IHRydWUgfSk7XG4gICAgdGhpcy5tdXRlQnRuVGV4dCA9IHNjZW5lLmFkZC50ZXh0KDAsIDAsIGdhbWVBdWRpby5pc011dGVkKCkgPyAnTVVURScgOiAnU09OJywge1xuICAgICAgZm9udEZhbWlseTogJ1NpbGtzY3JlZW4sIG1vbm9zcGFjZScsXG4gICAgICBmb250U2l6ZTogJzExcHgnLFxuICAgICAgY29sb3I6ICcjZmZmM2Q0JyxcbiAgICB9KS5zZXRPcmlnaW4oMC41KTtcblxuICAgIHRoaXMubXV0ZUJ0bkJnLm9uKCdwb2ludGVyZG93bicsIChwOiBQaGFzZXIuSW5wdXQuUG9pbnRlcikgPT4ge1xuICAgICAgcC5ldmVudD8uc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgICBjb25zdCBtdXRlZCA9IGdhbWVBdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLm11dGVCdG5UZXh0LnNldFRleHQobXV0ZWQgPyAnTVVURScgOiAnU09OJyk7XG4gICAgICBpZiAoIW11dGVkKSBnYW1lQXVkaW8ucGxheVNmeCgndWknKTtcbiAgICB9KTtcblxuICAgIHRoaXMuY29udGFpbmVyLmFkZChbXG4gICAgICB0aGlzLnZpZGFJY29uLCB0aGlzLnZpZGFCYXJCZywgdGhpcy52aWRhQmFyRmlsbCwgdGhpcy52aWRhVGV4dCxcbiAgICAgIHRoaXMuY29taWRhSWNvbiwgdGhpcy5jb21pZGFCYXJCZywgdGhpcy5jb21pZGFCYXJGaWxsLCB0aGlzLmNvbWlkYVRleHQsXG4gICAgICB0aGlzLmhlcnJJY29uLCB0aGlzLmhlcnJCYXJCZywgdGhpcy5oZXJyQmFyRmlsbCwgdGhpcy5oZXJyVGV4dCxcbiAgICAgIHRoaXMub2JqQmcsIHRoaXMub2JqVGV4dCxcbiAgICAgIHRoaXMubXV0ZUJ0bkJnLCB0aGlzLm11dGVCdG5UZXh0LFxuICAgIF0pO1xuXG4gICAgaWYgKG9wdHMuc2hvd0JhY2tUb01hcCAmJiBvcHRzLm9uQmFja1RvTWFwKSB7XG4gICAgICBjb25zdCBjYiA9IG9wdHMub25CYWNrVG9NYXA7XG4gICAgICB0aGlzLmJhY2tCdG5CZyA9IHNjZW5lLmFkZC5yZWN0YW5nbGUoMCwgMCwgNzQsIDM0LCAweDVjMzYxZCwgMC45NSlcbiAgICAgICAgLnNldE9yaWdpbigwLjUpXG4gICAgICAgIC5zZXRTdHJva2VTdHlsZSgyLCAweGQ5YWQ2MilcbiAgICAgICAgLnNldEludGVyYWN0aXZlKHsgdXNlSGFuZEN1cnNvcjogdHJ1ZSB9KTtcbiAgICAgIHRoaXMuYmFja0J0blRleHQgPSBzY2VuZS5hZGQudGV4dCgwLCAwLCAnTUFQQScsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1NpbGtzY3JlZW4sIG1vbm9zcGFjZScsXG4gICAgICAgIGZvbnRTaXplOiAnMTJweCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmZjNkNCcsXG4gICAgICB9KS5zZXRPcmlnaW4oMC41KTtcbiAgICAgIHRoaXMuYmFja0J0bkJnLm9uKCdwb2ludGVyZG93bicsIChwOiBQaGFzZXIuSW5wdXQuUG9pbnRlcikgPT4ge1xuICAgICAgICBwLmV2ZW50Py5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICAgICAgZ2FtZUF1ZGlvLnBsYXlTZngoJ3VpJyk7XG4gICAgICAgIGNiKCk7XG4gICAgICB9KTtcbiAgICAgIHRoaXMuY29udGFpbmVyLmFkZChbdGhpcy5iYWNrQnRuQmcsIHRoaXMuYmFja0J0blRleHRdKTtcbiAgICB9XG5cbiAgICB0aGlzLmNvbnRhaW5lci5zZXRTY3JvbGxGYWN0b3IoMCwgMCwgdHJ1ZSk7XG4gICAgdGhpcy5yZWZyZXNoVmFsdWVzKCk7XG4gICAgdGhpcy5sYXlvdXQoc2NlbmUuc2NhbGUud2lkdGgsIHNjZW5lLnNjYWxlLmhlaWdodCk7XG4gIH1cblxuICBzZXRPYmplY3RpdmUodGV4dDogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5vYmpUZXh0LnNldFRleHQodGV4dCk7XG4gICAgY29uc3Qgc2hvdyA9IHRleHQubGVuZ3RoID4gMDtcbiAgICB0aGlzLm9iakJnLnNldFZpc2libGUoc2hvdyk7XG4gICAgdGhpcy5vYmpUZXh0LnNldFZpc2libGUoc2hvdyk7XG4gICAgaWYgKHNob3cpIHtcbiAgICAgIHRoaXMub2JqQmcuc2V0U2l6ZShNYXRoLm1heCgxNzAsIHRoaXMub2JqVGV4dC53aWR0aCArIDI2KSwgMzApO1xuICAgIH1cbiAgfVxuXG4gIHJlZnJlc2hWYWx1ZXMoKTogdm9pZCB7XG4gICAgY29uc3QgeyB2aWRhLCBjb21pZGEsIGhlcnJhbWllbnRhcyB9ID0gY2FtcGFpZ24ucmVzb3VyY2VzO1xuICAgIHRoaXMudmlkYUJhckZpbGwud2lkdGggPSBNYXRoLm1heCgwLCAoKHRoaXMuYmFyTWF4VyAtIDIpICogdmlkYSkgLyAxMDApO1xuICAgIHRoaXMuY29taWRhQmFyRmlsbC53aWR0aCA9IE1hdGgubWF4KDAsICgodGhpcy5iYXJNYXhXIC0gMikgKiBjb21pZGEpIC8gMTAwKTtcbiAgICB0aGlzLmhlcnJCYXJGaWxsLndpZHRoID0gTWF0aC5tYXgoMCwgKCh0aGlzLmJhck1heFcgLSAyKSAqIGhlcnJhbWllbnRhcykgLyAxMDApO1xuXG4gICAgdGhpcy52aWRhVGV4dC5zZXRUZXh0KGAke3ZpZGF9JWApO1xuICAgIHRoaXMuY29taWRhVGV4dC5zZXRUZXh0KGAke2NvbWlkYX0lYCk7XG4gICAgdGhpcy5oZXJyVGV4dC5zZXRUZXh0KGAke2hlcnJhbWllbnRhc30lYCk7XG4gICAgdGhpcy5tdXRlQnRuVGV4dC5zZXRUZXh0KGdhbWVBdWRpby5pc011dGVkKCkgPyAnTVVURScgOiAnU09OJyk7XG4gIH1cblxuICBsYXlvdXQodzogbnVtYmVyLCBfaDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY29tcGFjdCA9IHcgPCA5MDA7XG4gICAgY29uc3QgYmFySCA9IGNvbXBhY3QgPyA0NCA6IDUwO1xuICAgIGNvbnN0IHRvcFkgPSBiYXJIIC8gMjtcblxuICAgIHRoaXMuYmdCYXIuY2xlYXIoKTtcbiAgICB0aGlzLmJnQmFyLmZpbGxTdHlsZSgweDIzMTYwYywgMC45KTtcbiAgICB0aGlzLmJnQmFyLmZpbGxSZWN0KDAsIDAsIHcsIGJhckgpO1xuICAgIHRoaXMuYmdCYXIubGluZVN0eWxlKDIsIDB4Yzg5YjUyLCAwLjkpO1xuICAgIHRoaXMuYmdCYXIubGluZUJldHdlZW4oMCwgYmFySCwgdywgYmFySCk7XG5cbiAgICBjb25zdCBpY29uU2l6ZSA9IGNvbXBhY3QgPyAyNCA6IDI4O1xuICAgIHRoaXMuYmFyTWF4VyA9IGNvbXBhY3QgPyA1OCA6IDgyO1xuICAgIGNvbnN0IHN0ZXBYID0gY29tcGFjdCA/IDEzMiA6IDE2ODtcbiAgICAvLyBMZWF2ZSBzdWJ0bGUgbGVmdCBtYXJnaW4gc28gdG9wLWxlZnQgaG9zdCBidXR0b24gc3RheXMgY2xlYXIgb24gcGhvbmVzXG4gICAgY29uc3Qgc3RhcnRYID0gY29tcGFjdCA/IDU2IDogMjQ7XG5cbiAgICBjb25zdCBwbGFjZU1ldGVyID0gKFxuICAgICAgaWR4OiBudW1iZXIsXG4gICAgICBpY29uOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2UsXG4gICAgICBiZzogUGhhc2VyLkdhbWVPYmplY3RzLlJlY3RhbmdsZSxcbiAgICAgIGZpbGw6IFBoYXNlci5HYW1lT2JqZWN0cy5SZWN0YW5nbGUsXG4gICAgICB0eHQ6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0XG4gICAgKSA9PiB7XG4gICAgICBjb25zdCBieCA9IHN0YXJ0WCArIGlkeCAqIHN0ZXBYO1xuICAgICAgaWNvbi5zZXRQb3NpdGlvbihieCArIGljb25TaXplIC8gMiwgdG9wWSk7XG4gICAgICBpY29uLnNldERpc3BsYXlTaXplKGljb25TaXplLCBpY29uU2l6ZSk7XG4gICAgICBiZy5zZXRQb3NpdGlvbihieCArIGljb25TaXplICsgNiwgdG9wWSk7XG4gICAgICBiZy5zZXRTaXplKHRoaXMuYmFyTWF4VywgMTIpO1xuICAgICAgZmlsbC5zZXRQb3NpdGlvbihieCArIGljb25TaXplICsgNywgdG9wWSk7XG4gICAgICB0eHQuc2V0UG9zaXRpb24oYnggKyBpY29uU2l6ZSArIHRoaXMuYmFyTWF4VyArIDExLCB0b3BZKTtcbiAgICAgIHR4dC5zZXRGb250U2l6ZShjb21wYWN0ID8gJzExcHgnIDogJzEycHgnKTtcbiAgICB9O1xuXG4gICAgcGxhY2VNZXRlcigwLCB0aGlzLnZpZGFJY29uLCB0aGlzLnZpZGFCYXJCZywgdGhpcy52aWRhQmFyRmlsbCwgdGhpcy52aWRhVGV4dCk7XG4gICAgcGxhY2VNZXRlcigxLCB0aGlzLmNvbWlkYUljb24sIHRoaXMuY29taWRhQmFyQmcsIHRoaXMuY29taWRhQmFyRmlsbCwgdGhpcy5jb21pZGFUZXh0KTtcbiAgICBwbGFjZU1ldGVyKDIsIHRoaXMuaGVyckljb24sIHRoaXMuaGVyckJhckJnLCB0aGlzLmhlcnJCYXJGaWxsLCB0aGlzLmhlcnJUZXh0KTtcblxuICAgIC8vIFJpZ2h0IHNpZGUgYnV0dG9uc1xuICAgIGNvbnN0IG11dGVYID0gdyAtIDMyO1xuICAgIHRoaXMubXV0ZUJ0bkJnLnNldFBvc2l0aW9uKG11dGVYLCB0b3BZKTtcbiAgICB0aGlzLm11dGVCdG5UZXh0LnNldFBvc2l0aW9uKG11dGVYLCB0b3BZKTtcblxuICAgIGxldCByaWdodEVkZ2UgPSBtdXRlWCAtIDMwO1xuICAgIGlmICh0aGlzLmJhY2tCdG5CZyAmJiB0aGlzLmJhY2tCdG5UZXh0KSB7XG4gICAgICBjb25zdCBiYWNrWCA9IHJpZ2h0RWRnZSAtIDQyO1xuICAgICAgdGhpcy5iYWNrQnRuQmcuc2V0UG9zaXRpb24oYmFja1gsIHRvcFkpO1xuICAgICAgdGhpcy5iYWNrQnRuVGV4dC5zZXRQb3NpdGlvbihiYWNrWCwgdG9wWSk7XG4gICAgICByaWdodEVkZ2UgPSBiYWNrWCAtIDQ2O1xuICAgIH1cblxuICAgIC8vIE9iamVjdGl2ZSBwaWxsIHNpdHMgY2xlYW5seSBiZXR3ZWVuIG1ldGVycyBhbmQgcmlnaHQgYnV0dG9ucyAob3IgYmVsb3cgYmFyIGlmIG5hcnJvdylcbiAgICBjb25zdCBtZXRlcnNFbmRYID0gc3RhcnRYICsgMyAqIHN0ZXBYO1xuICAgIGNvbnN0IHNob3dPYmogPSB0aGlzLm9ialRleHQudGV4dC5sZW5ndGggPiAwO1xuICAgIHRoaXMub2JqQmcuc2V0VmlzaWJsZShzaG93T2JqKTtcbiAgICB0aGlzLm9ialRleHQuc2V0VmlzaWJsZShzaG93T2JqKTtcbiAgICBpZiAoc2hvd09iaikge1xuICAgICAgY29uc3QgcGlsbFcgPSBNYXRoLm1heCgxNTAsIHRoaXMub2JqVGV4dC53aWR0aCArIDI0KTtcbiAgICAgIHRoaXMub2JqQmcuc2V0U2l6ZShwaWxsVywgMjgpO1xuICAgICAgaWYgKHJpZ2h0RWRnZSAtIG1ldGVyc0VuZFggPj0gcGlsbFcgKyAxMikge1xuICAgICAgICBjb25zdCBjeCA9IChtZXRlcnNFbmRYICsgcmlnaHRFZGdlKSAvIDI7XG4gICAgICAgIHRoaXMub2JqQmcuc2V0UG9zaXRpb24oY3gsIHRvcFkpO1xuICAgICAgICB0aGlzLm9ialRleHQuc2V0UG9zaXRpb24oY3gsIHRvcFkpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5vYmpCZy5zZXRQb3NpdGlvbih3IC8gMiwgYmFySCArIDIwKTtcbiAgICAgICAgdGhpcy5vYmpUZXh0LnNldFBvc2l0aW9uKHcgLyAyLCBiYXJIICsgMjApO1xuICAgICAgfVxuICAgIH1cblxuICAgIHRoaXMucmVmcmVzaFZhbHVlcygpO1xuICB9XG5cbiAgZGVzdHJveSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvbnRhaW5lci5kZXN0cm95KHRydWUpO1xuICB9XG59XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IHsgY2FtcGFpZ24sIGNsYW1wUmVzb3VyY2UsIG1hcmtMZXZlbENvbXBsZXRlLCB0eXBlIExldmVsSWQgfSBmcm9tICcuLi90eXBlcyc7XG5pbXBvcnQgeyBnZXROb2RlQnlJZCB9IGZyb20gJy4uL2RhdGEvbWFwRGF0YSc7XG5pbXBvcnQgeyBIdWRPdmVybGF5IH0gZnJvbSAnLi4vdWkvSHVkT3ZlcmxheSc7XG5pbXBvcnQgeyBnYW1lQXVkaW8gfSBmcm9tICcuLi9hdWRpbyc7XG5cbmludGVyZmFjZSBQaWNrdXBJdGVtIHtcbiAgc3ByaXRlOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIGhhbG86IFBoYXNlci5HYW1lT2JqZWN0cy5BcmM7XG4gIGtpbmQ6ICdmb29kJyB8ICd0b29sJyB8ICdwbGFuaycgfCAnaGVyYic7XG4gIHZ4OiBudW1iZXI7XG4gIHZ5OiBudW1iZXI7XG4gIGJhc2VZOiBudW1iZXI7XG4gIGxpZmU6IG51bWJlcjtcbiAgY29sbGVjdGVkOiBib29sZWFuO1xufVxuXG5pbnRlcmZhY2UgT2JzdGFjbGVPYmoge1xuICBzcHJpdGU6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgaHA6IG51bWJlcjtcbiAgbWF4SHA6IG51bWJlcjtcbiAga2luZDogJ2xvZycgfCAncm9jaycgfCAncm9sbGluZycgfCAnYmF0JyB8ICdzdXJnZSc7XG4gIHZ4OiBudW1iZXI7XG4gIGJhc2VZOiBudW1iZXI7XG4gIHBoYXNlOiBudW1iZXI7XG4gIGhwQmFyPzogUGhhc2VyLkdhbWVPYmplY3RzLlJlY3RhbmdsZTtcbn1cblxuaW50ZXJmYWNlIFBsYXRmb3JtT2JqIHtcbiAgc3ByaXRlOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHg6IG51bWJlcjtcbiAgeTogbnVtYmVyO1xuICB3OiBudW1iZXI7XG4gIGg6IG51bWJlcjtcbiAga2luZDogJ2JhbmsnIHwgJ3N0b25lJyB8ICdmbG9hdGxvZyc7XG4gIHZ4OiBudW1iZXI7XG4gIG1pblg6IG51bWJlcjtcbiAgbWF4WDogbnVtYmVyO1xufVxuXG5leHBvcnQgY2xhc3MgTGV2ZWxTY2VuZSBleHRlbmRzIFBoYXNlci5TY2VuZSB7XG4gIHByaXZhdGUgbGV2ZWxJZDogTGV2ZWxJZCA9IDE7XG4gIHByaXZhdGUgaHVkITogSHVkT3ZlcmxheTtcblxuICBwcml2YXRlIHdvcmxkVyA9IDEyODA7XG4gIHByaXZhdGUgZ3JvdW5kWSA9IDU2MDtcblxuICBwcml2YXRlIGJnSW1hZ2UhOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHByaXZhdGUgZ3JvdW5kU3RyaXAhOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgd2VhdGhlckdmeCE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcblxuICAvLyBQbGF5ZXIgc3RhdGVcbiAgcHJpdmF0ZSBwbGF5ZXIhOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHByaXZhdGUgcGxheWVyU2hhZG93ITogUGhhc2VyLkdhbWVPYmplY3RzLkVsbGlwc2U7XG4gIHByaXZhdGUgcHggPSAxNDA7XG4gIHByaXZhdGUgcHkgPSA1NjA7XG4gIHByaXZhdGUgdnggPSAwO1xuICBwcml2YXRlIHZ5ID0gMDtcbiAgcHJpdmF0ZSBvbkdyb3VuZCA9IHRydWU7XG4gIHByaXZhdGUgZmFjaW5nID0gMTtcbiAgcHJpdmF0ZSBpbnZ1bG5UaW1lciA9IDA7XG4gIHByaXZhdGUgYWN0aW9uVGltZXIgPSAwO1xuICBwcml2YXRlIGFuaW1UaW1lciA9IDA7XG4gIHByaXZhdGUgc3RlcFRpbWVyID0gMDtcblxuICAvLyBMZXZlbC1zcGVjaWZpYyBlbnRpdGllcyAmIHByb2dyZXNzXG4gIHByaXZhdGUgcGlja3VwczogUGlja3VwSXRlbVtdID0gW107XG4gIHByaXZhdGUgb2JzdGFjbGVzOiBPYnN0YWNsZU9ialtdID0gW107XG4gIHByaXZhdGUgcGxhdGZvcm1zOiBQbGF0Zm9ybU9ialtdID0gW107XG4gIHByaXZhdGUgYnJpZGdlUGxhbmtzOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2VbXSA9IFtdO1xuICBwcml2YXRlIG5wY0NsZW1lbnRlPzogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIG5wY0pvYXF1aW4/OiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHByaXZhdGUgbnBjTWVyY2VkZXM/OiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHByaXZhdGUgY2FycnlJbmRpY2F0b3I/OiBQaGFzZXIuR2FtZU9iamVjdHMuQ29udGFpbmVyO1xuICBwcml2YXRlIGNhcnJ5SWNvbj86IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgcHJpdmF0ZSBjYXJyeUNvdW50VGV4dD86IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIGdvYWxGbGFnPzogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuXG4gIHByaXZhdGUgcHJvZ3Jlc3MgPSAwO1xuICBwcml2YXRlIHRhcmdldFByb2dyZXNzID0gMTA7XG4gIHByaXZhdGUgY2FycmllZENvdW50ID0gMDtcbiAgcHJpdmF0ZSB0aW1lTGVmdCA9IDQ1O1xuICBwcml2YXRlIHNwYXduVGltZXIgPSAwO1xuICBwcml2YXRlIGhhemFyZFRpbWVyID0gMDtcbiAgcHJpdmF0ZSBsYXN0U2FmZVggPSAxMjA7XG4gIHByaXZhdGUgbGFzdFNhZmVZID0gNTAwO1xuICBwcml2YXRlIGJyaWRnZUNyb3NzaW5nID0gZmFsc2U7XG5cbiAgLy8gV2VhdGhlciBwYXJ0aWNsZXNcbiAgcHJpdmF0ZSB3ZWF0aGVyRHJvcHM6IEFycmF5PHsgeDogbnVtYmVyOyB5OiBudW1iZXI7IHNwZWVkOiBudW1iZXI7IGxlbjogbnVtYmVyIH0+ID0gW107XG4gIHByaXZhdGUgbGlnaHRuaW5nQWxwaGEgPSAwO1xuXG4gIC8vIExldmVsIDMgYW5pbWF0ZWQgd2F0ZXJmYWxsIChSXHUwMEVEbyBEb3JtaWxcdTAwRjNuKVxuICBwcml2YXRlIHdhdGVyZmFsbEdmeD86IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSB3YXRlcmZhbGxTdHJlYWtzOiBBcnJheTx7XG4gICAgc2lkZTogJ2xlZnQnIHwgJ3JpZ2h0JztcbiAgICBsYW5lOiBudW1iZXI7XG4gICAgdDogbnVtYmVyO1xuICAgIHNwZWVkOiBudW1iZXI7XG4gICAgbGVuOiBudW1iZXI7XG4gICAgd2lkdGg6IG51bWJlcjtcbiAgICBjb2xvcjogbnVtYmVyO1xuICAgIGFscGhhOiBudW1iZXI7XG4gIH0+ID0gW107XG4gIHByaXZhdGUgd2F0ZXJmYWxsTWlzdDogQXJyYXk8e1xuICAgIHU6IG51bWJlcjtcbiAgICB2OiBudW1iZXI7XG4gICAgdnU6IG51bWJlcjtcbiAgICB2djogbnVtYmVyO1xuICAgIGxpZmU6IG51bWJlcjtcbiAgICBtYXhMaWZlOiBudW1iZXI7XG4gICAgc2l6ZTogbnVtYmVyO1xuICAgIGtpbmQ6ICdzcGxhc2gnIHwgJ21pc3QnO1xuICB9PiA9IFtdO1xuICBwcml2YXRlIHdhdGVyZmFsbFJpcHBsZXM6IEFycmF5PHtcbiAgICB1OiBudW1iZXI7XG4gICAgdjogbnVtYmVyO1xuICAgIHBoYXNlOiBudW1iZXI7XG4gICAgc3BlZWQ6IG51bWJlcjtcbiAgICB3aWR0aDogbnVtYmVyO1xuICB9PiA9IFtdO1xuXG4gIC8vIFN0YXRlIG92ZXJsYXlzXG4gIHByaXZhdGUgZmluaXNoZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBmYWlsZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBpbnRyb0Jhbm5lcj86IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG4gIHByaXZhdGUgZW5kT3ZlcmxheT86IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG5cbiAgLy8gSW5wdXRcbiAgcHJpdmF0ZSBjdXJzb3JzITogUGhhc2VyLlR5cGVzLklucHV0LktleWJvYXJkLkN1cnNvcktleXM7XG4gIHByaXZhdGUgd2FzZCE6IHsgVzogUGhhc2VyLklucHV0LktleWJvYXJkLktleTsgQTogUGhhc2VyLklucHV0LktleWJvYXJkLktleTsgUzogUGhhc2VyLklucHV0LktleWJvYXJkLktleTsgRDogUGhhc2VyLklucHV0LktleWJvYXJkLktleSB9O1xuICBwcml2YXRlIHNwYWNlS2V5ITogUGhhc2VyLklucHV0LktleWJvYXJkLktleTtcbiAgcHJpdmF0ZSB0b3VjaExlZnQgPSBmYWxzZTtcbiAgcHJpdmF0ZSB0b3VjaFJpZ2h0ID0gZmFsc2U7XG4gIHByaXZhdGUgdG91Y2hKdW1wSnVzdCA9IGZhbHNlO1xuICBwcml2YXRlIHRvdWNoQWN0aW9uSnVzdCA9IGZhbHNlO1xuICBwcml2YXRlIHRvdWNoQ29udGFpbmVyITogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcbiAgcHJpdmF0ZSBvblJlc2l6ZUJvdW5kPzogKCkgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICBzdXBlcignTGV2ZWxTY2VuZScpO1xuICB9XG5cbiAgaW5pdChkYXRhOiB7IGxldmVsSWQ/OiBMZXZlbElkIH0pOiB2b2lkIHtcbiAgICB0aGlzLmxldmVsSWQgPSAoZGF0YT8ubGV2ZWxJZCB8fCAxKSBhcyBMZXZlbElkO1xuICAgIHRoaXMuZmluaXNoZWQgPSBmYWxzZTtcbiAgICB0aGlzLmZhaWxlZCA9IGZhbHNlO1xuICAgIHRoaXMuYnJpZGdlQ3Jvc3NpbmcgPSBmYWxzZTtcbiAgICB0aGlzLnByb2dyZXNzID0gMDtcbiAgICB0aGlzLmNhcnJpZWRDb3VudCA9IDA7XG4gICAgdGhpcy5pbnZ1bG5UaW1lciA9IDA7XG4gICAgdGhpcy5hY3Rpb25UaW1lciA9IDA7XG4gICAgdGhpcy5hbmltVGltZXIgPSAwO1xuICAgIHRoaXMuc3RlcFRpbWVyID0gMDtcbiAgICB0aGlzLnNwYXduVGltZXIgPSAwLjQ7XG4gICAgdGhpcy5oYXphcmRUaW1lciA9IDEuNjtcbiAgICB0aGlzLnBpY2t1cHMgPSBbXTtcbiAgICB0aGlzLm9ic3RhY2xlcyA9IFtdO1xuICAgIHRoaXMucGxhdGZvcm1zID0gW107XG4gICAgdGhpcy5icmlkZ2VQbGFua3MgPSBbXTtcbiAgICB0aGlzLndlYXRoZXJEcm9wcyA9IFtdO1xuICAgIHRoaXMubGlnaHRuaW5nQWxwaGEgPSAwO1xuICAgIHRoaXMud2F0ZXJmYWxsR2Z4ID0gdW5kZWZpbmVkO1xuICAgIHRoaXMud2F0ZXJmYWxsU3RyZWFrcyA9IFtdO1xuICAgIHRoaXMud2F0ZXJmYWxsTWlzdCA9IFtdO1xuICAgIHRoaXMud2F0ZXJmYWxsUmlwcGxlcyA9IFtdO1xuICAgIHRoaXMudG91Y2hMZWZ0ID0gZmFsc2U7XG4gICAgdGhpcy50b3VjaFJpZ2h0ID0gZmFsc2U7XG4gICAgdGhpcy50b3VjaEp1bXBKdXN0ID0gZmFsc2U7XG4gICAgdGhpcy50b3VjaEFjdGlvbkp1c3QgPSBmYWxzZTtcbiAgICB0aGlzLm5wY0NsZW1lbnRlID0gdW5kZWZpbmVkO1xuICAgIHRoaXMubnBjSm9hcXVpbiA9IHVuZGVmaW5lZDtcbiAgICB0aGlzLm5wY01lcmNlZGVzID0gdW5kZWZpbmVkO1xuICAgIHRoaXMuZ29hbEZsYWcgPSB1bmRlZmluZWQ7XG4gICAgdGhpcy5jYXJyeUluZGljYXRvciA9IHVuZGVmaW5lZDtcbiAgICB0aGlzLmVuZE92ZXJsYXkgPSB1bmRlZmluZWQ7XG5cbiAgICAvLyBFbnN1cmUgcGxheWVyIGVudGVycyB3aXRoIGhlYWx0aHkgVmlkYSBpZiBwcmV2aW91c2x5IGRlcGxldGVkXG4gICAgaWYgKGNhbXBhaWduLnJlc291cmNlcy52aWRhIDwgMzUpIHtcbiAgICAgIGNhbXBhaWduLnJlc291cmNlcy52aWRhID0gNzU7XG4gICAgfVxuICB9XG5cbiAgY3JlYXRlKCk6IHZvaWQge1xuICAgIGNvbnN0IHcgPSB0aGlzLnNjYWxlLndpZHRoO1xuICAgIGNvbnN0IGggPSB0aGlzLnNjYWxlLmhlaWdodDtcblxuICAgIHRoaXMuZ3JvdW5kWSA9IE1hdGgucm91bmQoaCAqIDAuODApO1xuICAgIHRoaXMud29ybGRXID0gdGhpcy5sZXZlbElkID09PSAzID8gMjI1MCA6IHRoaXMubGV2ZWxJZCA9PT0gNSA/IDIxMDAgOiBNYXRoLm1heCgxMjgwLCB3KTtcblxuICAgIGlmICh3aW5kb3cuZ2FtZSkge1xuICAgICAgd2luZG93LmdhbWUuc3RhdGUuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgICAgd2luZG93LmdhbWUuc3RhdGUubGV2ZWwgPSB0aGlzLmxldmVsSWQ7XG4gICAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5zY29yZSA9IGNhbXBhaWduLnNjb3JlO1xuICAgICAgd2luZG93LmdhbWUuc3RhdGUubGl2ZXMgPSBjYW1wYWlnbi5yZXNvdXJjZXMudmlkYTtcbiAgICB9XG5cbiAgICAvLyBCYWNrZ3JvdW5kIGltYWdlXG4gICAgY29uc3QgYmdNYXA6IFJlY29yZDxudW1iZXIsIHN0cmluZz4gPSB7XG4gICAgICAxOiAnYmdfYnVlbm9zX2FpcmVzJyxcbiAgICAgIDI6ICdiZ19sYV90ZWJhaWRhJyxcbiAgICAgIDM6ICdiZ19lbF9jcnVjZScsXG4gICAgICA0OiAnYmdfbGFfam9zZWZpbmEnLFxuICAgICAgNTogJ2JnX2VsX3Byb2RpZ2lvJyxcbiAgICB9O1xuICAgIHRoaXMuYmdJbWFnZSA9IHRoaXMuYWRkLmltYWdlKHRoaXMud29ybGRXIC8gMiwgaCAvIDIsIGJnTWFwW3RoaXMubGV2ZWxJZF0gfHwgJ2JnX2J1ZW5vc19haXJlcycpXG4gICAgICAuc2V0T3JpZ2luKDAuNSlcbiAgICAgIC5zZXREZXB0aCgwKTtcbiAgICBpZiAodGhpcy5sZXZlbElkID09PSAzKSB7XG4gICAgICB0aGlzLmxheW91dExldmVsM0JhY2tncm91bmQodywgaCk7XG4gICAgICB0aGlzLndhdGVyZmFsbEdmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoMikuc2V0U2Nyb2xsRmFjdG9yKDAuMzUsIDEpO1xuICAgICAgdGhpcy5pbml0TGV2ZWwzV2F0ZXJmYWxsKCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnN0IGJnU2NhbGUgPSBNYXRoLm1heCh0aGlzLndvcmxkVyAvIDIwNDgsIGggLyAxMDI0KTtcbiAgICAgIHRoaXMuYmdJbWFnZS5zZXRTY2FsZShiZ1NjYWxlKTtcbiAgICB9XG5cbiAgICAvLyBTdWJ0bGUgZ3JvdW5kIC8gcml2ZXIgcGxheWZpZWxkIHJlaW5mb3JjZW1lbnRcbiAgICB0aGlzLmdyb3VuZFN0cmlwID0gdGhpcy5hZGQuZ3JhcGhpY3MoKS5zZXREZXB0aCg0KTtcbiAgICB0aGlzLmRyYXdUZXJyYWluT3ZlcmxheShoKTtcblxuICAgIC8vIFdlYXRoZXIgb3ZlcmxheSBncmFwaGljcyAoc2NyZWVuLXNwYWNlKVxuICAgIHRoaXMud2VhdGhlckdmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoMjAwKS5zZXRTY3JvbGxGYWN0b3IoMCk7XG4gICAgdGhpcy5pbml0V2VhdGhlcih3LCBoKTtcblxuICAgIC8vIENhbWVyYSBib3VuZHNcbiAgICB0aGlzLmNhbWVyYXMubWFpbi5zZXRCb3VuZHMoMCwgMCwgdGhpcy53b3JsZFcsIGgpO1xuXG4gICAgLy8gUGxheWVyIHNoYWRvdyAmIHNwcml0ZVxuICAgIHRoaXMucHggPSB0aGlzLmxldmVsSWQgPT09IDQgPyAyMjAgOiAxMjA7XG4gICAgdGhpcy5weSA9IHRoaXMuZ3JvdW5kWTtcbiAgICB0aGlzLnZ4ID0gMDtcbiAgICB0aGlzLnZ5ID0gMDtcbiAgICB0aGlzLm9uR3JvdW5kID0gdHJ1ZTtcbiAgICB0aGlzLmZhY2luZyA9IDE7XG5cbiAgICB0aGlzLnBsYXllclNoYWRvdyA9IHRoaXMuYWRkLmVsbGlwc2UodGhpcy5weCwgdGhpcy5weSArIDIsIDQ2LCAxMiwgMHgwMDAwMDAsIDAuMzYpLnNldERlcHRoKDE4KTtcbiAgICB0aGlzLnBsYXllciA9IHRoaXMuYWRkLmltYWdlKHRoaXMucHgsIHRoaXMucHksIHRoaXMuZ2V0SGVyb0lkbGVLZXkoKSkuc2V0T3JpZ2luKDAuNSwgMSkuc2V0RGVwdGgoMjUpO1xuICAgIHRoaXMuc3luY0hlcm9TY2FsZSgpO1xuXG4gICAgLy8gTGV2ZWwtc3BlY2lmaWMgc2V0dXBcbiAgICB0aGlzLnNldHVwTGV2ZWxDb250ZW50KGgpO1xuXG4gICAgLy8gQ2FtZXJhIGZvbGxvdyBmb3Igd2lkZSBsZXZlbHMgKDMgJiA1KVxuICAgIGlmICh0aGlzLndvcmxkVyA+IHcpIHtcbiAgICAgIHRoaXMuY2FtZXJhcy5tYWluLnN0YXJ0Rm9sbG93KHRoaXMucGxheWVyLCB0cnVlLCAwLjEyLCAwLjEyKTtcbiAgICB9XG5cbiAgICAvLyBIVURcbiAgICB0aGlzLmh1ZCA9IG5ldyBIdWRPdmVybGF5KHRoaXMsIHtcbiAgICAgIHNob3dCYWNrVG9NYXA6IHRydWUsXG4gICAgICBvbkJhY2tUb01hcDogKCkgPT4gdGhpcy5zY2VuZS5zdGFydCgnTWFwU2NlbmUnKSxcbiAgICAgIG9iamVjdGl2ZUxhYmVsOiB0aGlzLmdldE9iamVjdGl2ZVN0cmluZygpLFxuICAgIH0pO1xuXG4gICAgLy8gVG91Y2gvQ2xpY2sgb24tc2NyZWVuIGNvbnRyb2xzXG4gICAgdGhpcy5jcmVhdGVUb3VjaENvbnRyb2xzKHcsIGgpO1xuXG4gICAgLy8gQnJpZWYgbm9uLWJsb2NraW5nIGludHJvIGJhbm5lciBhdCB0b3AtY2VudGVyIChhdXRvLWZhZGVzIGluIDMuMnMpXG4gICAgdGhpcy5jcmVhdGVJbnRyb0Jhbm5lcih3KTtcblxuICAgIC8vIEtleWJvYXJkXG4gICAgaWYgKHRoaXMuaW5wdXQua2V5Ym9hcmQpIHtcbiAgICAgIHRoaXMuY3Vyc29ycyA9IHRoaXMuaW5wdXQua2V5Ym9hcmQuY3JlYXRlQ3Vyc29yS2V5cygpO1xuICAgICAgdGhpcy53YXNkID0ge1xuICAgICAgICBXOiB0aGlzLmlucHV0LmtleWJvYXJkLmFkZEtleShQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5Q29kZXMuVyksXG4gICAgICAgIEE6IHRoaXMuaW5wdXQua2V5Ym9hcmQuYWRkS2V5KFBoYXNlci5JbnB1dC5LZXlib2FyZC5LZXlDb2Rlcy5BKSxcbiAgICAgICAgUzogdGhpcy5pbnB1dC5rZXlib2FyZC5hZGRLZXkoUGhhc2VyLklucHV0LktleWJvYXJkLktleUNvZGVzLlMpLFxuICAgICAgICBEOiB0aGlzLmlucHV0LmtleWJvYXJkLmFkZEtleShQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuS2V5Q29kZXMuRCksXG4gICAgICB9O1xuICAgICAgdGhpcy5zcGFjZUtleSA9IHRoaXMuaW5wdXQua2V5Ym9hcmQuYWRkS2V5KFBoYXNlci5JbnB1dC5LZXlib2FyZC5LZXlDb2Rlcy5TUEFDRSk7XG4gICAgfVxuXG4gICAgLy8gUmVzaXplIGxpc3RlbmVyXG4gICAgdGhpcy5vblJlc2l6ZUJvdW5kID0gKCkgPT4gdGhpcy5oYW5kbGVSZXNpemUodGhpcy5zY2FsZS53aWR0aCwgdGhpcy5zY2FsZS5oZWlnaHQpO1xuICAgIHRoaXMuc2NhbGUub24oJ3Jlc2l6ZScsIHRoaXMub25SZXNpemVCb3VuZCk7XG4gICAgdGhpcy5ldmVudHMub25jZSgnc2h1dGRvd24nLCAoKSA9PiB7XG4gICAgICBpZiAodGhpcy5vblJlc2l6ZUJvdW5kKSB0aGlzLnNjYWxlLm9mZigncmVzaXplJywgdGhpcy5vblJlc2l6ZUJvdW5kKTtcbiAgICAgIHRoaXMuaHVkLmRlc3Ryb3koKTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0SGVyb0lkbGVLZXkoKTogc3RyaW5nIHtcbiAgICBpZiAodGhpcy5sZXZlbElkID09PSAxIHx8IHRoaXMubGV2ZWxJZCA9PT0gNSkgcmV0dXJuICdtYXRlb19pZGxlJztcbiAgICBpZiAodGhpcy5sZXZlbElkID09PSAyIHx8IHRoaXMubGV2ZWxJZCA9PT0gNCkgcmV0dXJuICdwZWRyb19pZGxlJztcbiAgICByZXR1cm4gJ2pvYXF1aW5faWRsZSc7XG4gIH1cblxuICBwcml2YXRlIHN5bmNIZXJvU2NhbGUoKTogdm9pZCB7XG4gICAgY29uc3QgdGFyZ2V0SCA9IDgyO1xuICAgIGNvbnN0IHRleEggPSBNYXRoLm1heCgxLCB0aGlzLnBsYXllci5oZWlnaHQpO1xuICAgIHRoaXMucGxheWVyLnNldFNjYWxlKHRhcmdldEggLyB0ZXhIKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1RlcnJhaW5PdmVybGF5KGg6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuZ3JvdW5kU3RyaXAuY2xlYXIoKTtcbiAgICBpZiAodGhpcy5sZXZlbElkID09PSAzKSB7XG4gICAgICAvLyBSaXZlciBEb3JtaWxcdTAwRjNuIHdhdGVyIGJlZCB3aXRoIGJhbmtzIG9uIGxlZnQgJiByaWdodFxuICAgICAgdGhpcy5ncm91bmRTdHJpcC5maWxsU3R5bGUoMHgxNjVhNzIsIDAuNzIpO1xuICAgICAgdGhpcy5ncm91bmRTdHJpcC5maWxsUmVjdCgxOTAsIHRoaXMuZ3JvdW5kWSAtIDQsIHRoaXMud29ybGRXIC0gMzgwLCBoIC0gdGhpcy5ncm91bmRZICsgMTIpO1xuICAgICAgLy8gTGVmdCAmIHJpZ2h0IHJvY2t5IGJhbmtzXG4gICAgICB0aGlzLmdyb3VuZFN0cmlwLmZpbGxTdHlsZSgweDRiMzgyNCwgMC45Mik7XG4gICAgICB0aGlzLmdyb3VuZFN0cmlwLmZpbGxSZWN0KDAsIHRoaXMuZ3JvdW5kWSAtIDEyLCAyMDAsIGggLSB0aGlzLmdyb3VuZFkgKyAyMCk7XG4gICAgICB0aGlzLmdyb3VuZFN0cmlwLmZpbGxSZWN0KHRoaXMud29ybGRXIC0gMjAwLCB0aGlzLmdyb3VuZFkgLSAxMiwgMjAwLCBoIC0gdGhpcy5ncm91bmRZICsgMjApO1xuICAgICAgdGhpcy5ncm91bmRTdHJpcC5maWxsU3R5bGUoMHgzYTZiMzUsIDAuOTUpO1xuICAgICAgdGhpcy5ncm91bmRTdHJpcC5maWxsUmVjdCgwLCB0aGlzLmdyb3VuZFkgLSAxNiwgMjAwLCAxMCk7XG4gICAgICB0aGlzLmdyb3VuZFN0cmlwLmZpbGxSZWN0KHRoaXMud29ybGRXIC0gMjAwLCB0aGlzLmdyb3VuZFkgLSAxNiwgMjAwLCAxMCk7XG4gICAgfSBlbHNlIGlmICh0aGlzLmxldmVsSWQgPT09IDQpIHtcbiAgICAgIC8vIFJcdTAwRURvIFNhbWFuXHUwMEUxOiBsZWZ0IHJpdmVyYmFuayAoMC4uNTglIHdpZHRoKSwgd2lkZSByaXZlciAoNTglLi44OCUpLCByaWdodCBiYW5rICg4OCUuLjEwMCUpXG4gICAgICBjb25zdCByaXZlckxlZnQgPSBNYXRoLnJvdW5kKHRoaXMud29ybGRXICogMC41NCk7XG4gICAgICBjb25zdCByaXZlclJpZ2h0ID0gTWF0aC5yb3VuZCh0aGlzLndvcmxkVyAqIDAuODcpO1xuICAgICAgdGhpcy5ncm91bmRTdHJpcC5maWxsU3R5bGUoMHg1MjNiMjUsIDAuODgpO1xuICAgICAgdGhpcy5ncm91bmRTdHJpcC5maWxsUmVjdCgwLCB0aGlzLmdyb3VuZFkgLSA2LCByaXZlckxlZnQsIGggLSB0aGlzLmdyb3VuZFkgKyAxNCk7XG4gICAgICB0aGlzLmdyb3VuZFN0cmlwLmZpbGxTdHlsZSgweDNkNmUzNiwgMC45KTtcbiAgICAgIHRoaXMuZ3JvdW5kU3RyaXAuZmlsbFJlY3QoMCwgdGhpcy5ncm91bmRZIC0gMTAsIHJpdmVyTGVmdCwgOCk7XG5cbiAgICAgIC8vIFJpdmVyIHdhdGVyXG4gICAgICB0aGlzLmdyb3VuZFN0cmlwLmZpbGxTdHlsZSgweDE0NjU4MiwgMC43OCk7XG4gICAgICB0aGlzLmdyb3VuZFN0cmlwLmZpbGxSZWN0KHJpdmVyTGVmdCwgdGhpcy5ncm91bmRZIC0gMiwgcml2ZXJSaWdodCAtIHJpdmVyTGVmdCwgaCAtIHRoaXMuZ3JvdW5kWSArIDEwKTtcblxuICAgICAgLy8gRmFyIHJpZ2h0IGJhbmtcbiAgICAgIHRoaXMuZ3JvdW5kU3RyaXAuZmlsbFN0eWxlKDB4NTIzYjI1LCAwLjg4KTtcbiAgICAgIHRoaXMuZ3JvdW5kU3RyaXAuZmlsbFJlY3Qocml2ZXJSaWdodCwgdGhpcy5ncm91bmRZIC0gNiwgdGhpcy53b3JsZFcgLSByaXZlclJpZ2h0LCBoIC0gdGhpcy5ncm91bmRZICsgMTQpO1xuICAgICAgdGhpcy5ncm91bmRTdHJpcC5maWxsU3R5bGUoMHgzZDZlMzYsIDAuOSk7XG4gICAgICB0aGlzLmdyb3VuZFN0cmlwLmZpbGxSZWN0KHJpdmVyUmlnaHQsIHRoaXMuZ3JvdW5kWSAtIDEwLCB0aGlzLndvcmxkVyAtIHJpdmVyUmlnaHQsIDgpO1xuICAgIH0gZWxzZSB7XG4gICAgICAvLyBEaXJ0L3N0b25lIHRyYWlsXG4gICAgICBjb25zdCBjb2wgPSB0aGlzLmxldmVsSWQgPT09IDUgPyAweDNiMzAyYSA6IDB4NTYzZDI2O1xuICAgICAgdGhpcy5ncm91bmRTdHJpcC5maWxsU3R5bGUoY29sLCAwLjcyKTtcbiAgICAgIHRoaXMuZ3JvdW5kU3RyaXAuZmlsbFJlY3QoMCwgdGhpcy5ncm91bmRZIC0gNCwgdGhpcy53b3JsZFcsIGggLSB0aGlzLmdyb3VuZFkgKyAxMCk7XG4gICAgICB0aGlzLmdyb3VuZFN0cmlwLmxpbmVTdHlsZSgzLCAweDJkMWUxMSwgMC44KTtcbiAgICAgIHRoaXMuZ3JvdW5kU3RyaXAubGluZUJldHdlZW4oMCwgdGhpcy5ncm91bmRZIC0gNCwgdGhpcy53b3JsZFcsIHRoaXMuZ3JvdW5kWSAtIDQpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaW5pdFdlYXRoZXIodzogbnVtYmVyLCBoOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBjb3VudCA9IHRoaXMubGV2ZWxJZCA9PT0gMyA/IDkwIDogdGhpcy5sZXZlbElkID09PSAxID8gMjQgOiB0aGlzLmxldmVsSWQgPT09IDIgPyA0MiA6IDA7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb3VudDsgaSsrKSB7XG4gICAgICB0aGlzLndlYXRoZXJEcm9wcy5wdXNoKHtcbiAgICAgICAgeDogTWF0aC5yYW5kb20oKSAqIHcsXG4gICAgICAgIHk6IE1hdGgucmFuZG9tKCkgKiBoLFxuICAgICAgICBzcGVlZDogdGhpcy5sZXZlbElkID09PSAxID8gMjggKyBNYXRoLnJhbmRvbSgpICogMjIgOiA0MjAgKyBNYXRoLnJhbmRvbSgpICogMjIwLFxuICAgICAgICBsZW46IHRoaXMubGV2ZWxJZCA9PT0gMSA/IDkwICsgTWF0aC5yYW5kb20oKSAqIDEyMCA6IDE2ICsgTWF0aC5yYW5kb20oKSAqIDE0LFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzZXR1cExldmVsQ29udGVudChfaDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMubGV2ZWxJZCA9PT0gMSkge1xuICAgICAgLy8gQlVFTk9TIEFJUkVTOiBDb2xsZWN0IDEyIHByb3Zpc2lvbnMgaW4gNDVzXG4gICAgICB0aGlzLnRhcmdldFByb2dyZXNzID0gMTI7XG4gICAgICB0aGlzLnRpbWVMZWZ0ID0gNDU7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IDQ7IGkrKykge1xuICAgICAgICB0aGlzLnNwYXduQnVlbm9zQWlyZXNJdGVtKDI0MCArIGkgKiAyMjApO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAodGhpcy5sZXZlbElkID09PSAyKSB7XG4gICAgICAvLyBMQSBURUJBSURBOiBDbGVhciA4IGxhbmRzbGlkZSBsb2dzL3JvY2tzIHdoaWxlIGRvZGdpbmcgcm9sbGluZyBib3VsZGVyc1xuICAgICAgdGhpcy50YXJnZXRQcm9ncmVzcyA9IDg7XG4gICAgICB0aGlzLnRpbWVMZWZ0ID0gNjA7XG4gICAgICB0aGlzLnNwYXduVGViYWlkYU9ic3RhY2xlKDQyMCk7XG4gICAgICB0aGlzLnNwYXduVGViYWlkYU9ic3RhY2xlKDcyMCk7XG4gICAgICB0aGlzLnNwYXduVGViYWlkYU9ic3RhY2xlKDEwMjApO1xuICAgIH0gZWxzZSBpZiAodGhpcy5sZXZlbElkID09PSAzKSB7XG4gICAgICAvLyBFTCBDUlVDRTogUml2ZXIgRG9ybWlsXHUwMEYzbiBwbGF0Zm9ybWluZyBhY3Jvc3Mgc3RvbmVzICYgZmxvYXRpbmcgbG9nc1xuICAgICAgdGhpcy50YXJnZXRQcm9ncmVzcyA9IDEwMDtcbiAgICAgIHRoaXMudGltZUxlZnQgPSA2NTtcbiAgICAgIHRoaXMucHkgPSB0aGlzLmdyb3VuZFkgLSAxNDtcbiAgICAgIHRoaXMubGFzdFNhZmVYID0gMTEwO1xuICAgICAgdGhpcy5sYXN0U2FmZVkgPSB0aGlzLmdyb3VuZFkgLSAxNDtcblxuICAgICAgLy8gU3RlcHBpbmcgc3RvbmVzIGFuZCBkcmlmdGluZyBsb2dzIGFjcm9zcyAyMDAgLi4gd29ybGRXLTIwMFxuICAgICAgY29uc3Qgc3BlY3M6IEFycmF5PHsgeDogbnVtYmVyOyB5T2ZmOiBudW1iZXI7IGtpbmQ6ICdzdG9uZScgfCAnZmxvYXRsb2cnOyB2eDogbnVtYmVyOyByYW5nZTogbnVtYmVyIH0+ID0gW1xuICAgICAgICB7IHg6IDI3MCwgeU9mZjogLTYsIGtpbmQ6ICdzdG9uZScsIHZ4OiAwLCByYW5nZTogMCB9LFxuICAgICAgICB7IHg6IDQzMCwgeU9mZjogLTEyLCBraW5kOiAnZmxvYXRsb2cnLCB2eDogNTUsIHJhbmdlOiA2MCB9LFxuICAgICAgICB7IHg6IDYyMCwgeU9mZjogLTQsIGtpbmQ6ICdzdG9uZScsIHZ4OiAwLCByYW5nZTogMCB9LFxuICAgICAgICB7IHg6IDgwMCwgeU9mZjogLTE0LCBraW5kOiAnZmxvYXRsb2cnLCB2eDogLTY1LCByYW5nZTogNzAgfSxcbiAgICAgICAgeyB4OiA5OTAsIHlPZmY6IC04LCBraW5kOiAnc3RvbmUnLCB2eDogMCwgcmFuZ2U6IDAgfSxcbiAgICAgICAgeyB4OiAxMTcwLCB5T2ZmOiAtMTIsIGtpbmQ6ICdmbG9hdGxvZycsIHZ4OiA3MCwgcmFuZ2U6IDc1IH0sXG4gICAgICAgIHsgeDogMTM2MCwgeU9mZjogLTYsIGtpbmQ6ICdzdG9uZScsIHZ4OiAwLCByYW5nZTogMCB9LFxuICAgICAgICB7IHg6IDE1NDAsIHlPZmY6IC0xNiwga2luZDogJ2Zsb2F0bG9nJywgdng6IC03MiwgcmFuZ2U6IDc1IH0sXG4gICAgICAgIHsgeDogMTczMCwgeU9mZjogLTgsIGtpbmQ6ICdzdG9uZScsIHZ4OiAwLCByYW5nZTogMCB9LFxuICAgICAgICB7IHg6IDE5MTAsIHlPZmY6IC0xMCwga2luZDogJ2Zsb2F0bG9nJywgdng6IDYwLCByYW5nZTogNjAgfSxcbiAgICAgIF07XG5cbiAgICAgIGZvciAoY29uc3QgcyBvZiBzcGVjcykge1xuICAgICAgICBjb25zdCBrZXkgPSBzLmtpbmQgPT09ICdzdG9uZScgPyAnYm91bGRlcl9yb2NrJyA6ICdmYWxsZW5fbG9nJztcbiAgICAgICAgY29uc3Qgc3AgPSB0aGlzLmFkZC5pbWFnZShzLngsIHRoaXMuZ3JvdW5kWSArIHMueU9mZiwga2V5KS5zZXRPcmlnaW4oMC41LCAwLjM1KS5zZXREZXB0aCgxMik7XG4gICAgICAgIGlmIChzLmtpbmQgPT09ICdzdG9uZScpIHtcbiAgICAgICAgICBzcC5zZXREaXNwbGF5U2l6ZSg5NiwgNTYpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHNwLnNldERpc3BsYXlTaXplKDEyOCwgNDQpO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMucGxhdGZvcm1zLnB1c2goe1xuICAgICAgICAgIHNwcml0ZTogc3AsXG4gICAgICAgICAgeDogcy54LFxuICAgICAgICAgIHk6IHRoaXMuZ3JvdW5kWSArIHMueU9mZiAtIDEwLFxuICAgICAgICAgIHc6IHMua2luZCA9PT0gJ3N0b25lJyA/IDkyIDogMTIyLFxuICAgICAgICAgIGg6IDI4LFxuICAgICAgICAgIGtpbmQ6IHMua2luZCxcbiAgICAgICAgICB2eDogcy52eCxcbiAgICAgICAgICBtaW5YOiBzLnggLSBzLnJhbmdlLFxuICAgICAgICAgIG1heFg6IHMueCArIHMucmFuZ2UsXG4gICAgICAgIH0pO1xuICAgICAgfVxuXG4gICAgICAvLyBHb2FsIGZsYWcgb24gcmlnaHQgYmFua1xuICAgICAgdGhpcy5nb2FsRmxhZyA9IHRoaXMuYWRkLmltYWdlKHRoaXMud29ybGRXIC0gOTUsIHRoaXMuZ3JvdW5kWSAtIDE0LCAndWlfZmxhZycpXG4gICAgICAgIC5zZXRPcmlnaW4oMC41LCAxKVxuICAgICAgICAuc2V0RGlzcGxheVNpemUoNTQsIDYyKVxuICAgICAgICAuc2V0RGVwdGgoMTYpO1xuICAgIH0gZWxzZSBpZiAodGhpcy5sZXZlbElkID09PSA0KSB7XG4gICAgICAvLyBMQSBKT1NFRklOQTogR2F0aGVyIDYgZmxvYXRpbmcgcGxhbmtzIGFuZCBidWlsZCBicmlkZ2UgYWNyb3NzIFJcdTAwRURvIFNhbWFuXHUwMEUxXG4gICAgICB0aGlzLnRhcmdldFByb2dyZXNzID0gNjtcbiAgICAgIHRoaXMudGltZUxlZnQgPSA2NTtcblxuICAgICAgLy8gUGFkcmUgQ2xlbWVudGUgJiBEb24gSm9hcXVcdTAwRURuIHdhaXRpbmcgb24gbGVmdCBiYW5rXG4gICAgICB0aGlzLm5wY0NsZW1lbnRlID0gdGhpcy5hZGQuaW1hZ2UoNjgsIHRoaXMuZ3JvdW5kWSAtIDQsICdjbGVtZW50ZV9zdGFmZicpLnNldE9yaWdpbigwLjUsIDEpLnNldERlcHRoKDIwKTtcbiAgICAgIHRoaXMubnBjQ2xlbWVudGUuc2V0U2NhbGUoODAgLyBNYXRoLm1heCgxLCB0aGlzLm5wY0NsZW1lbnRlLmhlaWdodCkpO1xuICAgICAgdGhpcy5ucGNKb2FxdWluID0gdGhpcy5hZGQuaW1hZ2UoMTMyLCB0aGlzLmdyb3VuZFkgLSA0LCAnam9hcXVpbl9pZGxlJykuc2V0T3JpZ2luKDAuNSwgMSkuc2V0RGVwdGgoMjApO1xuICAgICAgdGhpcy5ucGNKb2FxdWluLnNldFNjYWxlKDgwIC8gTWF0aC5tYXgoMSwgdGhpcy5ucGNKb2FxdWluLmhlaWdodCkpO1xuXG4gICAgICAvLyBCcmlkZ2UgYW5jaG9yIG1hcmtlclxuICAgICAgY29uc3Qgcml2ZXJMZWZ0ID0gTWF0aC5yb3VuZCh0aGlzLndvcmxkVyAqIDAuNTQpO1xuICAgICAgdGhpcy5hZGQudGV4dChyaXZlckxlZnQgKyA0LCB0aGlzLmdyb3VuZFkgLSA3MiwgJ1x1MkIwNyBQVUVOVEUnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdTaWxrc2NyZWVuLCBtb25vc3BhY2UnLFxuICAgICAgICBmb250U2l6ZTogJzEycHgnLFxuICAgICAgICBjb2xvcjogJyNmZmRmOGMnLFxuICAgICAgICBzdHJva2U6ICcjMWEwZjA2JyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiAzLFxuICAgICAgfSkuc2V0T3JpZ2luKDAuNSkuc2V0RGVwdGgoMjIpO1xuXG4gICAgICAvLyBDYXJyeSBpbmRpY2F0b3IgYWJvdmUgcGxheWVyXG4gICAgICB0aGlzLmNyZWF0ZUNhcnJ5SW5kaWNhdG9yKCdpdGVtX3BsYW5rcycpO1xuXG4gICAgICAvLyBJbml0aWFsIHBsYW5rcyBhbG9uZyByaXZlcmJhbmtcbiAgICAgIHRoaXMuc3Bhd25Kb3NlZmluYVBsYW5rKDI5MCk7XG4gICAgICB0aGlzLnNwYXduSm9zZWZpbmFQbGFuayg0NDApO1xuICAgIH0gZWxzZSBpZiAodGhpcy5sZXZlbElkID09PSA1KSB7XG4gICAgICAvLyBFTCBQUk9ESUdJTzogQ2F2ZXJuIGV4cGxvcmF0aW9uLCBnYXRoZXIgNiBtZWRpY2luYWwgaGVyYnMgJiByZXR1cm4gdG8gRG9cdTAwRjFhIE1lcmNlZGVzXG4gICAgICB0aGlzLnRhcmdldFByb2dyZXNzID0gNjtcbiAgICAgIHRoaXMudGltZUxlZnQgPSA3NTtcblxuICAgICAgLy8gRG9cdTAwRjFhIE1lcmNlZGVzIGNhbXAgb24gdGhlIGxlZnRcbiAgICAgIHRoaXMubnBjTWVyY2VkZXMgPSB0aGlzLmFkZC5pbWFnZSg5NiwgdGhpcy5ncm91bmRZIC0gMiwgJ21lcmNlZGVzX2JyZXcnKS5zZXRPcmlnaW4oMC41LCAxKS5zZXREZXB0aCgyMCk7XG4gICAgICB0aGlzLm5wY01lcmNlZGVzLnNldFNjYWxlKDg0IC8gTWF0aC5tYXgoMSwgdGhpcy5ucGNNZXJjZWRlcy5oZWlnaHQpKTtcbiAgICAgIHRoaXMuYWRkLnRleHQoOTYsIHRoaXMuZ3JvdW5kWSAtIDk2LCAnQ0FNUEFNRU5UT1xcbkRPXHUwMEQxQSBNRVJDRURFUycsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1NpbGtzY3JlZW4sIG1vbm9zcGFjZScsXG4gICAgICAgIGZvbnRTaXplOiAnMTBweCcsXG4gICAgICAgIGNvbG9yOiAnI2E4ZmZiOCcsXG4gICAgICAgIGFsaWduOiAnY2VudGVyJyxcbiAgICAgICAgc3Ryb2tlOiAnIzFhMGYwNicsXG4gICAgICAgIHN0cm9rZVRoaWNrbmVzczogMyxcbiAgICAgIH0pLnNldE9yaWdpbigwLjUpLnNldERlcHRoKDIyKTtcblxuICAgICAgdGhpcy5jcmVhdGVDYXJyeUluZGljYXRvcignbWVkaWNpbmFsX3BsYW50Jyk7XG5cbiAgICAgIC8vIFNwYXduIDYgbWVkaWNpbmFsIHBsYW50cyB0aHJvdWdob3V0IHRoZSBjYXZlcm5cbiAgICAgIGNvbnN0IGhlcmJYcyA9IFs1MjAsIDgyMCwgMTEyMCwgMTQwMCwgMTY4MCwgMTkyMF07XG4gICAgICBmb3IgKGNvbnN0IGh4IG9mIGhlcmJYcykge1xuICAgICAgICBjb25zdCBoYWxvID0gdGhpcy5hZGQuY2lyY2xlKGh4LCB0aGlzLmdyb3VuZFkgLSAyNCwgMjQsIDB4OGRmZjcwLCAwLjI1KS5zZXREZXB0aCgxNCk7XG4gICAgICAgIGNvbnN0IHNwID0gdGhpcy5hZGQuaW1hZ2UoaHgsIHRoaXMuZ3JvdW5kWSAtIDIsICdtZWRpY2luYWxfcGxhbnQnKS5zZXRPcmlnaW4oMC41LCAxKS5zZXREaXNwbGF5U2l6ZSg1NCwgNTQpLnNldERlcHRoKDE2KTtcbiAgICAgICAgdGhpcy5waWNrdXBzLnB1c2goe1xuICAgICAgICAgIHNwcml0ZTogc3AsXG4gICAgICAgICAgaGFsbyxcbiAgICAgICAgICBraW5kOiAnaGVyYicsXG4gICAgICAgICAgdng6IDAsXG4gICAgICAgICAgdnk6IDAsXG4gICAgICAgICAgYmFzZVk6IHRoaXMuZ3JvdW5kWSAtIDIsXG4gICAgICAgICAgbGlmZTogOTk5LFxuICAgICAgICAgIGNvbGxlY3RlZDogZmFsc2UsXG4gICAgICAgIH0pO1xuICAgICAgfVxuXG4gICAgICAvLyBTcGF3biBwYXRyb2xsaW5nIGNhdmUgYmF0c1xuICAgICAgY29uc3QgYmF0WHMgPSBbNjQwLCAxMDIwLCAxMzQwLCAxNjQwLCAxODYwXTtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgYmF0WHMubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgY29uc3Qgc3AgPSB0aGlzLmFkZC5pbWFnZShiYXRYc1tpXSwgdGhpcy5ncm91bmRZIC0gMTI1LCAnYmF0X2NhdmUnKS5zZXREaXNwbGF5U2l6ZSg2NiwgNDgpLnNldERlcHRoKDIyKTtcbiAgICAgICAgdGhpcy5vYnN0YWNsZXMucHVzaCh7XG4gICAgICAgICAgc3ByaXRlOiBzcCxcbiAgICAgICAgICBocDogMSxcbiAgICAgICAgICBtYXhIcDogMSxcbiAgICAgICAgICBraW5kOiAnYmF0JyxcbiAgICAgICAgICB2eDogaSAlIDIgPT09IDAgPyAtOTUgOiA5NSxcbiAgICAgICAgICBiYXNlWTogdGhpcy5ncm91bmRZIC0gMTE1IC0gKGkgJSAyKSAqIDM1LFxuICAgICAgICAgIHBoYXNlOiBpICogMS40LFxuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGNyZWF0ZUNhcnJ5SW5kaWNhdG9yKGljb25LZXk6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuY2FycnlJbmRpY2F0b3IgPSB0aGlzLmFkZC5jb250YWluZXIodGhpcy5weCwgdGhpcy5weSAtIDk2KS5zZXREZXB0aCg0MCkuc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgY29uc3QgcGlsbCA9IHRoaXMuYWRkLnJlY3RhbmdsZSgwLCAwLCA1NiwgMjYsIDB4MjQxNjBiLCAwLjkpLnNldFN0cm9rZVN0eWxlKDIsIDB4ZmZkNzZhKTtcbiAgICB0aGlzLmNhcnJ5SWNvbiA9IHRoaXMuYWRkLmltYWdlKC0xMiwgMCwgaWNvbktleSkuc2V0RGlzcGxheVNpemUoMjAsIDIwKTtcbiAgICB0aGlzLmNhcnJ5Q291bnRUZXh0ID0gdGhpcy5hZGQudGV4dCgxMiwgMCwgJ3gxJywge1xuICAgICAgZm9udEZhbWlseTogJ1NpbGtzY3JlZW4sIG1vbm9zcGFjZScsXG4gICAgICBmb250U2l6ZTogJzEycHgnLFxuICAgICAgY29sb3I6ICcjZmZkZjhjJyxcbiAgICB9KS5zZXRPcmlnaW4oMC41KTtcbiAgICB0aGlzLmNhcnJ5SW5kaWNhdG9yLmFkZChbcGlsbCwgdGhpcy5jYXJyeUljb24sIHRoaXMuY2FycnlDb3VudFRleHRdKTtcbiAgfVxuXG4gIHByaXZhdGUgY3JlYXRlSW50cm9CYW5uZXIodzogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgaW5mbyA9IGdldE5vZGVCeUlkKHRoaXMubGV2ZWxJZCk7XG4gICAgY29uc3QgaXNUb3VjaCA9IHdpbmRvdy5tYXRjaE1lZGlhPy4oJyhwb2ludGVyOiBjb2Fyc2UpJykubWF0Y2hlcztcbiAgICBjb25zdCBoaW50ID0gaXNUb3VjaCA/IGluZm8uY29udHJvbHNIaW50VG91Y2ggOiBpbmZvLmNvbnRyb2xzSGludERlc2t0b3A7XG5cbiAgICB0aGlzLmludHJvQmFubmVyID0gdGhpcy5hZGQuY29udGFpbmVyKHcgLyAyLCAxMDgpLnNldERlcHRoKDMwMCkuc2V0U2Nyb2xsRmFjdG9yKDAsIDAsIHRydWUpO1xuICAgIGNvbnN0IGJnID0gdGhpcy5hZGQucmVjdGFuZ2xlKDAsIDAsIE1hdGgubWluKHcgLSAzMiwgNTQwKSwgNzQsIDB4MjQxNjBiLCAwLjkyKS5zZXRTdHJva2VTdHlsZSgyLjUsIDB4ZDhhYjU4KTtcbiAgICBjb25zdCB0MSA9IHRoaXMuYWRkLnRleHQoMCwgLTE2LCBgJHtpbmZvLm5hbWV9IFx1MjAxNCAke2luZm8uaGVyb05hbWV9YCwge1xuICAgICAgZm9udEZhbWlseTogJ1NpbGtzY3JlZW4sIG1vbm9zcGFjZScsXG4gICAgICBmb250U2l6ZTogJzEzcHgnLFxuICAgICAgY29sb3I6ICcjZmZkZjhjJyxcbiAgICB9KS5zZXRPcmlnaW4oMC41KTtcbiAgICBjb25zdCB0MiA9IHRoaXMuYWRkLnRleHQoMCwgNiwgaW5mby5nb2FsVGV4dCwge1xuICAgICAgZm9udEZhbWlseTogJ1ZhcmVsYVJvdW5kLCBzYW5zLXNlcmlmJyxcbiAgICAgIGZvbnRTaXplOiAnMTJweCcsXG4gICAgICBjb2xvcjogJyNmNWU4ZDAnLFxuICAgICAgYWxpZ246ICdjZW50ZXInLFxuICAgICAgd29yZFdyYXA6IHsgd2lkdGg6IE1hdGgubWluKHcgLSA2NCwgNTAwKSB9LFxuICAgIH0pLnNldE9yaWdpbigwLjUpO1xuICAgIGNvbnN0IHQzID0gdGhpcy5hZGQudGV4dCgwLCAyNiwgaGludCwge1xuICAgICAgZm9udEZhbWlseTogJ1NpbGtzY3JlZW4sIG1vbm9zcGFjZScsXG4gICAgICBmb250U2l6ZTogJzEwcHgnLFxuICAgICAgY29sb3I6ICcjYzhkNmEwJyxcbiAgICB9KS5zZXRPcmlnaW4oMC41KTtcblxuICAgIHRoaXMuaW50cm9CYW5uZXIuYWRkKFtiZywgdDEsIHQyLCB0M10pO1xuICAgIHRoaXMuaW50cm9CYW5uZXIuc2V0U2Nyb2xsRmFjdG9yKDAsIDAsIHRydWUpO1xuXG4gICAgdGhpcy50aW1lLmRlbGF5ZWRDYWxsKDM0MDAsICgpID0+IHtcbiAgICAgIGlmICh0aGlzLmludHJvQmFubmVyKSB7XG4gICAgICAgIHRoaXMudHdlZW5zLmFkZCh7XG4gICAgICAgICAgdGFyZ2V0czogdGhpcy5pbnRyb0Jhbm5lcixcbiAgICAgICAgICBhbHBoYTogMCxcbiAgICAgICAgICBkdXJhdGlvbjogNDUwLFxuICAgICAgICAgIG9uQ29tcGxldGU6ICgpID0+IHRoaXMuaW50cm9CYW5uZXI/LmRlc3Ryb3koKSxcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGNyZWF0ZVRvdWNoQ29udHJvbHModzogbnVtYmVyLCBoOiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnRvdWNoQ29udGFpbmVyID0gdGhpcy5hZGQuY29udGFpbmVyKDAsIDApLnNldERlcHRoKDQwMCk7XG5cbiAgICBjb25zdCBtYWtlQnRuID0gKHg6IG51bWJlciwgeTogbnVtYmVyLCBsYWJlbDogc3RyaW5nLCBmaWxsOiBudW1iZXIsIG9uRG93bjogKCkgPT4gdm9pZCwgb25VcD86ICgpID0+IHZvaWQsIGljb25LZXk/OiBzdHJpbmcpID0+IHtcbiAgICAgIGNvbnN0IGJnID0gdGhpcy5hZGQuY2lyY2xlKHgsIHksIDMwLCBmaWxsLCAwLjg2KVxuICAgICAgICAuc2V0U3Ryb2tlU3R5bGUoMywgMHhkOGFiNTgpXG4gICAgICAgIC5zZXRJbnRlcmFjdGl2ZSh7IHVzZUhhbmRDdXJzb3I6IHRydWUgfSlcbiAgICAgICAgLnNldFNjcm9sbEZhY3RvcigwKTtcblxuICAgICAgbGV0IGlubmVyOiBQaGFzZXIuR2FtZU9iamVjdHMuR2FtZU9iamVjdDtcbiAgICAgIGlmIChpY29uS2V5KSB7XG4gICAgICAgIGlubmVyID0gdGhpcy5hZGQuaW1hZ2UoeCwgeSwgaWNvbktleSkuc2V0RGlzcGxheVNpemUoMzAsIDMwKS5zZXRTY3JvbGxGYWN0b3IoMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBpbm5lciA9IHRoaXMuYWRkLnRleHQoeCwgeSwgbGFiZWwsIHtcbiAgICAgICAgICBmb250RmFtaWx5OiAnVmFyZWxhUm91bmQsIHNhbnMtc2VyaWYnLFxuICAgICAgICAgIGZvbnRTaXplOiAnMjRweCcsXG4gICAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgICAgY29sb3I6ICcjZmZmOGU2JyxcbiAgICAgICAgfSkuc2V0T3JpZ2luKDAuNSkuc2V0U2Nyb2xsRmFjdG9yKDApO1xuICAgICAgfVxuXG4gICAgICBiZy5vbigncG9pbnRlcmRvd24nLCAocDogUGhhc2VyLklucHV0LlBvaW50ZXIpID0+IHtcbiAgICAgICAgcC5ldmVudD8uc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgICAgIGJnLnNldFNjYWxlKDAuOTIpO1xuICAgICAgICBvbkRvd24oKTtcbiAgICAgIH0pO1xuICAgICAgY29uc3QgcmVsZWFzZSA9ICgpID0+IHtcbiAgICAgICAgYmcuc2V0U2NhbGUoMSk7XG4gICAgICAgIG9uVXA/LigpO1xuICAgICAgfTtcbiAgICAgIGJnLm9uKCdwb2ludGVydXAnLCByZWxlYXNlKTtcbiAgICAgIGJnLm9uKCdwb2ludGVyb3V0JywgcmVsZWFzZSk7XG5cbiAgICAgIHRoaXMudG91Y2hDb250YWluZXIuYWRkKFtiZywgaW5uZXJdKTtcbiAgICAgIHJldHVybiB7IGJnLCBpbm5lciB9O1xuICAgIH07XG5cbiAgICBjb25zdCB5UG9zID0gaCAtIDQ2O1xuICAgIG1ha2VCdG4oNDgsIHlQb3MsICdcdTI1QzQnLCAweDNiMjQxMywgKCkgPT4geyB0aGlzLnRvdWNoTGVmdCA9IHRydWU7IH0sICgpID0+IHsgdGhpcy50b3VjaExlZnQgPSBmYWxzZTsgfSk7XG4gICAgbWFrZUJ0bigxMjIsIHlQb3MsICdcdTI1QkEnLCAweDNiMjQxMywgKCkgPT4geyB0aGlzLnRvdWNoUmlnaHQgPSB0cnVlOyB9LCAoKSA9PiB7IHRoaXMudG91Y2hSaWdodCA9IGZhbHNlOyB9KTtcblxuICAgIGlmICh0aGlzLmxldmVsSWQgPT09IDIpIHtcbiAgICAgIG1ha2VCdG4odyAtIDEyMiwgeVBvcywgJ1x1MjVCMicsIDB4MmQ1ZTNhLCAoKSA9PiB7IHRoaXMudG91Y2hKdW1wSnVzdCA9IHRydWU7IH0pO1xuICAgICAgbWFrZUJ0bih3IC0gNDgsIHlQb3MsICcnLCAweDliNDMxYywgKCkgPT4geyB0aGlzLnRvdWNoQWN0aW9uSnVzdCA9IHRydWU7IH0sIHVuZGVmaW5lZCwgJ3VpX2F4ZScpO1xuICAgIH0gZWxzZSB7XG4gICAgICBtYWtlQnRuKHcgLSA1MiwgeVBvcywgJ1x1MjVCMicsIDB4MmQ1ZTNhLCAoKSA9PiB7IHRoaXMudG91Y2hKdW1wSnVzdCA9IHRydWU7IHRoaXMudG91Y2hBY3Rpb25KdXN0ID0gdHJ1ZTsgfSk7XG4gICAgfVxuXG4gICAgdGhpcy50b3VjaENvbnRhaW5lci5zZXRTY3JvbGxGYWN0b3IoMCwgMCwgdHJ1ZSk7XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZVJlc2l6ZSh3OiBudW1iZXIsIGg6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuaHVkLmxheW91dCh3LCBoKTtcbiAgICB0aGlzLnRvdWNoQ29udGFpbmVyLmRlc3Ryb3kodHJ1ZSk7XG4gICAgdGhpcy5jcmVhdGVUb3VjaENvbnRyb2xzKHcsIGgpO1xuICAgIHRoaXMuY2FtZXJhcy5tYWluLnNldEJvdW5kcygwLCAwLCB0aGlzLndvcmxkVywgaCk7XG4gICAgaWYgKHRoaXMubGV2ZWxJZCA9PT0gMyAmJiB0aGlzLmJnSW1hZ2UpIHtcbiAgICAgIHRoaXMubGF5b3V0TGV2ZWwzQmFja2dyb3VuZCh3LCBoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGdldE9iamVjdGl2ZVN0cmluZygpOiBzdHJpbmcge1xuICAgIGNvbnN0IHQgPSBNYXRoLm1heCgwLCBNYXRoLmNlaWwodGhpcy50aW1lTGVmdCkpO1xuICAgIGlmICh0aGlzLmxldmVsSWQgPT09IDEpIHJldHVybiBgUHJvdmlzaW9uZXM6ICR7dGhpcy5wcm9ncmVzc30vJHt0aGlzLnRhcmdldFByb2dyZXNzfSBcdTAwQjcgJHt0fXNgO1xuICAgIGlmICh0aGlzLmxldmVsSWQgPT09IDIpIHJldHVybiBgRGVycnVtYmU6ICR7dGhpcy5wcm9ncmVzc30vJHt0aGlzLnRhcmdldFByb2dyZXNzfWA7XG4gICAgaWYgKHRoaXMubGV2ZWxJZCA9PT0gMykge1xuICAgICAgY29uc3QgcGN0ID0gTWF0aC5taW4oMTAwLCBNYXRoLnJvdW5kKCh0aGlzLnB4IC8gKHRoaXMud29ybGRXIC0gMTQwKSkgKiAxMDApKTtcbiAgICAgIHJldHVybiBgUlx1MDBFRG8gRG9ybWlsXHUwMEYzbjogJHtwY3R9JWA7XG4gICAgfVxuICAgIGlmICh0aGlzLmxldmVsSWQgPT09IDQpIHJldHVybiBgUHVlbnRlIFNhbWFuXHUwMEUxOiAke3RoaXMucHJvZ3Jlc3N9LyR7dGhpcy50YXJnZXRQcm9ncmVzc31gO1xuICAgIHJldHVybiBgUGxhbnRhczogJHt0aGlzLnByb2dyZXNzfS8ke3RoaXMudGFyZ2V0UHJvZ3Jlc3N9IChMbGV2YXM6ICR7dGhpcy5jYXJyaWVkQ291bnR9KWA7XG4gIH1cblxuICBwcml2YXRlIHNwYXduQnVlbm9zQWlyZXNJdGVtKHg/OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBpeCA9IHggPz8gUGhhc2VyLk1hdGguQmV0d2VlbigxMTAsIHRoaXMud29ybGRXIC0gMTEwKTtcbiAgICBjb25zdCByb2xsID0gTWF0aC5yYW5kb20oKTtcbiAgICBjb25zdCBraW5kOiAnZm9vZCcgfCAndG9vbCcgPSByb2xsIDwgMC42NSA/ICdmb29kJyA6ICd0b29sJztcbiAgICBjb25zdCBrZXkgPSBraW5kID09PSAnZm9vZCcgPyAoTWF0aC5yYW5kb20oKSA8IDAuNiA/ICdpdGVtX3NhY2snIDogJ3VpX2Zvb2QnKSA6IChNYXRoLnJhbmRvbSgpIDwgMC41ID8gJ2l0ZW1fdG9vbGJveCcgOiAnaXRlbV9zYXRjaGVsJyk7XG4gICAgY29uc3QgeSA9IHRoaXMuZ3JvdW5kWSAtIFBoYXNlci5NYXRoLkJldHdlZW4oMTQsIDk2KTtcblxuICAgIGNvbnN0IGhhbG8gPSB0aGlzLmFkZC5jaXJjbGUoaXgsIHkgLSAxNiwgMjQsIGtpbmQgPT09ICdmb29kJyA/IDB4ZmZkNzZhIDogMHg3MGM3ZmYsIDAuMjgpLnNldERlcHRoKDE0KTtcbiAgICBjb25zdCBzcCA9IHRoaXMuYWRkLmltYWdlKGl4LCB5LCBrZXkpLnNldE9yaWdpbigwLjUsIDEpLnNldERpc3BsYXlTaXplKDQ0LCA0NCkuc2V0RGVwdGgoMTYpO1xuICAgIHRoaXMucGlja3Vwcy5wdXNoKHtcbiAgICAgIHNwcml0ZTogc3AsXG4gICAgICBoYWxvLFxuICAgICAga2luZCxcbiAgICAgIHZ4OiAwLFxuICAgICAgdnk6IDAsXG4gICAgICBiYXNlWTogeSxcbiAgICAgIGxpZmU6IDkuNSxcbiAgICAgIGNvbGxlY3RlZDogZmFsc2UsXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHNwYXduVGViYWlkYU9ic3RhY2xlKHg/OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBveCA9IHggPz8gUGhhc2VyLk1hdGguQmV0d2VlbigyODAsIHRoaXMud29ybGRXIC0gMTIwKTtcbiAgICBjb25zdCBpc0xvZyA9IE1hdGgucmFuZG9tKCkgPCAwLjU1O1xuICAgIGNvbnN0IHNwID0gdGhpcy5hZGQuaW1hZ2Uob3gsIHRoaXMuZ3JvdW5kWSwgaXNMb2cgPyAnZmFsbGVuX2xvZycgOiAnYm91bGRlcl9yb2NrJylcbiAgICAgIC5zZXRPcmlnaW4oMC41LCAxKVxuICAgICAgLnNldERpc3BsYXlTaXplKGlzTG9nID8gOTYgOiA3MCwgaXNMb2cgPyA1NCA6IDY2KVxuICAgICAgLnNldERlcHRoKDE3KTtcbiAgICBjb25zdCBocEJhciA9IHRoaXMuYWRkLnJlY3RhbmdsZShveCwgdGhpcy5ncm91bmRZIC0gNzIsIDQ4LCA3LCAweDViZTM3ZCkuc2V0U3Ryb2tlU3R5bGUoMSwgMHgxYTBmMDYpLnNldERlcHRoKDE5KTtcbiAgICB0aGlzLm9ic3RhY2xlcy5wdXNoKHtcbiAgICAgIHNwcml0ZTogc3AsXG4gICAgICBocDogMixcbiAgICAgIG1heEhwOiAyLFxuICAgICAga2luZDogaXNMb2cgPyAnbG9nJyA6ICdyb2NrJyxcbiAgICAgIHZ4OiAwLFxuICAgICAgYmFzZVk6IHRoaXMuZ3JvdW5kWSxcbiAgICAgIHBoYXNlOiAwLFxuICAgICAgaHBCYXIsXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHNwYXduSm9zZWZpbmFQbGFuayh4PzogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3Qgcml2ZXJMZWZ0ID0gTWF0aC5yb3VuZCh0aGlzLndvcmxkVyAqIDAuNTQpO1xuICAgIGNvbnN0IHB4ID0geCA/PyBQaGFzZXIuTWF0aC5CZXR3ZWVuKDE5MCwgcml2ZXJMZWZ0IC0gNjApO1xuICAgIGNvbnN0IHkgPSB0aGlzLmdyb3VuZFkgLSA4O1xuICAgIGNvbnN0IGhhbG8gPSB0aGlzLmFkZC5jaXJjbGUocHgsIHkgLSAxNCwgMjQsIDB4ZmZkNzZhLCAwLjMpLnNldERlcHRoKDE0KTtcbiAgICBjb25zdCBzcCA9IHRoaXMuYWRkLmltYWdlKHB4LCB5LCAnaXRlbV9wbGFua3MnKS5zZXRPcmlnaW4oMC41LCAxKS5zZXREaXNwbGF5U2l6ZSg1MCwgNDIpLnNldERlcHRoKDE2KTtcbiAgICB0aGlzLnBpY2t1cHMucHVzaCh7XG4gICAgICBzcHJpdGU6IHNwLFxuICAgICAgaGFsbyxcbiAgICAgIGtpbmQ6ICdwbGFuaycsXG4gICAgICB2eDogMCxcbiAgICAgIHZ5OiAwLFxuICAgICAgYmFzZVk6IHksXG4gICAgICBsaWZlOiAxNixcbiAgICAgIGNvbGxlY3RlZDogZmFsc2UsXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGRhbWFnZVBsYXllcihhbW91bnQ6IG51bWJlciwgbXNnPzogc3RyaW5nKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuaW52dWxuVGltZXIgPiAwIHx8IHRoaXMuZmluaXNoZWQgfHwgdGhpcy5mYWlsZWQpIHJldHVybjtcbiAgICB0aGlzLmludnVsblRpbWVyID0gMS4xO1xuICAgIGNhbXBhaWduLnJlc291cmNlcy52aWRhID0gY2xhbXBSZXNvdXJjZShjYW1wYWlnbi5yZXNvdXJjZXMudmlkYSAtIGFtb3VudCk7XG4gICAgdGhpcy5odWQucmVmcmVzaFZhbHVlcygpO1xuICAgIGdhbWVBdWRpby5wbGF5U2Z4KCdodXJ0Jyk7XG4gICAgdGhpcy5jYW1lcmFzLm1haW4uc2hha2UoMTUwLCAwLjAwOCk7XG4gICAgdGhpcy5wbGF5ZXIuc2V0VGludCgweGZmNTU1NSkuc2V0VGludE1vZGUoUGhhc2VyLlRpbnRNb2Rlcy5GSUxMKTtcbiAgICB0aGlzLnRpbWUuZGVsYXllZENhbGwoMTgwLCAoKSA9PiB7XG4gICAgICBpZiAodGhpcy5wbGF5ZXI/LmFjdGl2ZSkgdGhpcy5wbGF5ZXIuY2xlYXJUaW50KCkuc2V0VGludE1vZGUoUGhhc2VyLlRpbnRNb2Rlcy5NVUxUSVBMWSk7XG4gICAgfSk7XG4gICAgaWYgKG1zZykgdGhpcy5zcGF3bkZsb2F0aW5nVGV4dCh0aGlzLnB4LCB0aGlzLnB5IC0gODgsIG1zZywgJyNmZjhlNzInKTtcblxuICAgIGlmIChjYW1wYWlnbi5yZXNvdXJjZXMudmlkYSA8PSAwKSB7XG4gICAgICB0aGlzLnNob3dSZXRyeU92ZXJsYXkoJ1x1MDBBMUxhIGV4cGVkaWNpXHUwMEYzbiBuZWNlc2l0YSB1biByZXNwaXJvIScpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25GbG9hdGluZ1RleHQoeDogbnVtYmVyLCB5OiBudW1iZXIsIHRleHQ6IHN0cmluZywgY29sb3IgPSAnI2ZmZGY4YycpOiB2b2lkIHtcbiAgICBjb25zdCB0ID0gdGhpcy5hZGQudGV4dCh4LCB5LCB0ZXh0LCB7XG4gICAgICBmb250RmFtaWx5OiAnU2lsa3NjcmVlbiwgbW9ub3NwYWNlJyxcbiAgICAgIGZvbnRTaXplOiAnMTNweCcsXG4gICAgICBjb2xvcixcbiAgICAgIHN0cm9rZTogJyMxYTBmMDYnLFxuICAgICAgc3Ryb2tlVGhpY2tuZXNzOiAzLFxuICAgIH0pLnNldE9yaWdpbigwLjUpLnNldERlcHRoKDkwKTtcbiAgICB0aGlzLnR3ZWVucy5hZGQoe1xuICAgICAgdGFyZ2V0czogdCxcbiAgICAgIHk6IHkgLSA0MixcbiAgICAgIGFscGhhOiAwLFxuICAgICAgZHVyYXRpb246IDg1MCxcbiAgICAgIG9uQ29tcGxldGU6ICgpID0+IHQuZGVzdHJveSgpLFxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBzcGF3bkJ1cnN0KHg6IG51bWJlciwgeTogbnVtYmVyLCBjb2xvcjogbnVtYmVyLCBjb3VudCA9IDgpOiB2b2lkIHtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IHAgPSB0aGlzLmFkZC5yZWN0YW5nbGUoeCwgeSwgNywgNywgY29sb3IpLnNldERlcHRoKDg1KTtcbiAgICAgIGNvbnN0IGFuZyA9IChNYXRoLlBJICogMiAqIGkpIC8gY291bnQgKyBNYXRoLnJhbmRvbSgpICogMC40O1xuICAgICAgY29uc3QgZGlzdCA9IDI2ICsgTWF0aC5yYW5kb20oKSAqIDM0O1xuICAgICAgdGhpcy50d2VlbnMuYWRkKHtcbiAgICAgICAgdGFyZ2V0czogcCxcbiAgICAgICAgeDogeCArIE1hdGguY29zKGFuZykgKiBkaXN0LFxuICAgICAgICB5OiB5ICsgTWF0aC5zaW4oYW5nKSAqIGRpc3QgLSAxMixcbiAgICAgICAgYWxwaGE6IDAsXG4gICAgICAgIHNjYWxlOiAwLjIsXG4gICAgICAgIGR1cmF0aW9uOiA0MjAsXG4gICAgICAgIG9uQ29tcGxldGU6ICgpID0+IHAuZGVzdHJveSgpLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGZvcmNlQ29tcGxldGUoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZmluaXNoZWQpIHJldHVybjtcbiAgICB0aGlzLmNvbXBsZXRlTGV2ZWwoKTtcbiAgfVxuXG4gIHByaXZhdGUgY29tcGxldGVMZXZlbCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5maW5pc2hlZCkgcmV0dXJuO1xuICAgIHRoaXMuZmluaXNoZWQgPSB0cnVlO1xuICAgIGdhbWVBdWRpby5wbGF5U2Z4KCd2aWN0b3J5Jyk7XG5cbiAgICAvLyBSZXdhcmQgcmVzb3VyY2VzICYgbWFyayBsZXZlbCBkb25lXG4gICAgY2FtcGFpZ24ucmVzb3VyY2VzLnZpZGEgPSBjbGFtcFJlc291cmNlKGNhbXBhaWduLnJlc291cmNlcy52aWRhICsgMTUpO1xuICAgIGNhbXBhaWduLnJlc291cmNlcy5jb21pZGEgPSBjbGFtcFJlc291cmNlKGNhbXBhaWduLnJlc291cmNlcy5jb21pZGEgKyAxMCk7XG4gICAgY2FtcGFpZ24ucmVzb3VyY2VzLmhlcnJhbWllbnRhcyA9IGNsYW1wUmVzb3VyY2UoY2FtcGFpZ24ucmVzb3VyY2VzLmhlcnJhbWllbnRhcyArIDEwKTtcbiAgICBtYXJrTGV2ZWxDb21wbGV0ZSh0aGlzLmxldmVsSWQsIDI1MCArIE1hdGgucm91bmQodGhpcy50aW1lTGVmdCkgKiA1KTtcbiAgICB0aGlzLmh1ZC5yZWZyZXNoVmFsdWVzKCk7XG5cbiAgICBpZiAod2luZG93LmdhbWUpIHtcbiAgICAgIHdpbmRvdy5nYW1lLnN0YXRlLnNjb3JlID0gY2FtcGFpZ24uc2NvcmU7XG4gICAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5saXZlcyA9IGNhbXBhaWduLnJlc291cmNlcy52aWRhO1xuICAgICAgd2luZG93LmdhbWUuc3RhdGUuY29tcGxldGVkTGV2ZWxzID0gWy4uLmNhbXBhaWduLmNvbXBsZXRlZExldmVsc107XG4gICAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5yZXNvdXJjZXMgPSB7IC4uLmNhbXBhaWduLnJlc291cmNlcyB9O1xuICAgIH1cblxuICAgIGNvbnN0IHcgPSB0aGlzLnNjYWxlLndpZHRoO1xuICAgIGNvbnN0IGggPSB0aGlzLnNjYWxlLmhlaWdodDtcbiAgICBjb25zdCBpbmZvID0gZ2V0Tm9kZUJ5SWQodGhpcy5sZXZlbElkKTtcblxuICAgIHRoaXMuZW5kT3ZlcmxheSA9IHRoaXMuYWRkLmNvbnRhaW5lcih3IC8gMiwgaCAvIDIpLnNldERlcHRoKDYwMCkuc2V0U2Nyb2xsRmFjdG9yKDAsIDAsIHRydWUpO1xuICAgIGNvbnN0IHBhbmVsID0gdGhpcy5hZGQucmVjdGFuZ2xlKDAsIDAsIDQ0MCwgMjEwLCAweDI2MTcwYiwgMC45NSkuc2V0U3Ryb2tlU3R5bGUoMywgMHg2MmUzN2QpO1xuICAgIGNvbnN0IHRpdGxlID0gdGhpcy5hZGQudGV4dCgwLCAtNjQsIGBcdTAwQTEke2luZm8uc2hvcnROYW1lLnRvVXBwZXJDYXNlKCl9IFNVUEVSQURPIWAsIHtcbiAgICAgIGZvbnRGYW1pbHk6ICdTaWxrc2NyZWVuLCBtb25vc3BhY2UnLFxuICAgICAgZm9udFNpemU6ICcxOHB4JyxcbiAgICAgIGNvbG9yOiAnIzhlZmZhNCcsXG4gICAgICBzdHJva2U6ICcjMTQwYjA1JyxcbiAgICAgIHN0cm9rZVRoaWNrbmVzczogNCxcbiAgICB9KS5zZXRPcmlnaW4oMC41KTtcblxuICAgIGNvbnN0IHN1YiA9IHRoaXMuYWRkLnRleHQoMCwgLTE2LCAnTGEgZXhwZWRpY2lcdTAwRjNuIGF2YW56YSBoYWNpYSBTYW4gTHVpcy5cXG4rMTUgXHUwMEMxbmltbyBcdTAwQjcgKzEwIENvbWlkYSBcdTAwQjcgKzEwIEhlcnJhbWllbnRhcycsIHtcbiAgICAgIGZvbnRGYW1pbHk6ICdWYXJlbGFSb3VuZCwgc2Fucy1zZXJpZicsXG4gICAgICBmb250U2l6ZTogJzE1cHgnLFxuICAgICAgY29sb3I6ICcjZjVlOGQwJyxcbiAgICAgIGFsaWduOiAnY2VudGVyJyxcbiAgICB9KS5zZXRPcmlnaW4oMC41KTtcblxuICAgIGNvbnN0IGJ0bkJnID0gdGhpcy5hZGQucmVjdGFuZ2xlKDAsIDU2LCAyMzAsIDQ4LCAweDJkN2EzZSlcbiAgICAgIC5zZXRTdHJva2VTdHlsZSgzLCAweGE4ZmZiOClcbiAgICAgIC5zZXRJbnRlcmFjdGl2ZSh7IHVzZUhhbmRDdXJzb3I6IHRydWUgfSlcbiAgICAgIC5zZXRTY3JvbGxGYWN0b3IoMCk7XG4gICAgY29uc3QgYnRuVHh0ID0gdGhpcy5hZGQudGV4dCgwLCA1NiwgJ1ZPTFZFUiBBTCBNQVBBJywge1xuICAgICAgZm9udEZhbWlseTogJ1NpbGtzY3JlZW4sIG1vbm9zcGFjZScsXG4gICAgICBmb250U2l6ZTogJzE0cHgnLFxuICAgICAgY29sb3I6ICcjZmZmZmZmJyxcbiAgICB9KS5zZXRPcmlnaW4oMC41KS5zZXRTY3JvbGxGYWN0b3IoMCk7XG5cbiAgICBidG5CZy5vbigncG9pbnRlcmRvd24nLCAoKSA9PiB7XG4gICAgICBnYW1lQXVkaW8ucGxheVNmeCgndWknKTtcbiAgICAgIHRoaXMuc2NlbmUuc3RhcnQoJ01hcFNjZW5lJyk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmVuZE92ZXJsYXkuYWRkKFtwYW5lbCwgdGl0bGUsIHN1YiwgYnRuQmcsIGJ0blR4dF0pO1xuICAgIHRoaXMuZW5kT3ZlcmxheS5zZXRTY3JvbGxGYWN0b3IoMCwgMCwgdHJ1ZSk7XG4gIH1cblxuICBwcml2YXRlIHNob3dSZXRyeU92ZXJsYXkocmVhc29uOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5mYWlsZWQgfHwgdGhpcy5maW5pc2hlZCkgcmV0dXJuO1xuICAgIHRoaXMuZmFpbGVkID0gdHJ1ZTtcbiAgICBjb25zdCB3ID0gdGhpcy5zY2FsZS53aWR0aDtcbiAgICBjb25zdCBoID0gdGhpcy5zY2FsZS5oZWlnaHQ7XG5cbiAgICB0aGlzLmVuZE92ZXJsYXkgPSB0aGlzLmFkZC5jb250YWluZXIodyAvIDIsIGggLyAyKS5zZXREZXB0aCg2MDApLnNldFNjcm9sbEZhY3RvcigwLCAwLCB0cnVlKTtcbiAgICBjb25zdCBwYW5lbCA9IHRoaXMuYWRkLnJlY3RhbmdsZSgwLCAwLCA0MjAsIDE5NSwgMHgyYTE0MGQsIDAuOTUpLnNldFN0cm9rZVN0eWxlKDMsIDB4ZTg3MzU0KTtcbiAgICBjb25zdCB0aXRsZSA9IHRoaXMuYWRkLnRleHQoMCwgLTU0LCAnXHUwMEExQ0FTSSBMTyBMT0dSQVMhJywge1xuICAgICAgZm9udEZhbWlseTogJ1NpbGtzY3JlZW4sIG1vbm9zcGFjZScsXG4gICAgICBmb250U2l6ZTogJzE4cHgnLFxuICAgICAgY29sb3I6ICcjZmZiMDk2JyxcbiAgICB9KS5zZXRPcmlnaW4oMC41KTtcbiAgICBjb25zdCBzdWIgPSB0aGlzLmFkZC50ZXh0KDAsIC0xNCwgcmVhc29uLCB7XG4gICAgICBmb250RmFtaWx5OiAnVmFyZWxhUm91bmQsIHNhbnMtc2VyaWYnLFxuICAgICAgZm9udFNpemU6ICcxNXB4JyxcbiAgICAgIGNvbG9yOiAnI2Y1ZThkMCcsXG4gICAgICBhbGlnbjogJ2NlbnRlcicsXG4gICAgfSkuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICBjb25zdCByZXRyeUJnID0gdGhpcy5hZGQucmVjdGFuZ2xlKC04NiwgNTIsIDE1MiwgNDQsIDB4OWI0ZDFmKVxuICAgICAgLnNldFN0cm9rZVN0eWxlKDIuNSwgMHhmZmQ3NzgpXG4gICAgICAuc2V0SW50ZXJhY3RpdmUoeyB1c2VIYW5kQ3Vyc29yOiB0cnVlIH0pXG4gICAgICAuc2V0U2Nyb2xsRmFjdG9yKDApO1xuICAgIGNvbnN0IHJldHJ5VHh0ID0gdGhpcy5hZGQudGV4dCgtODYsIDUyLCAnUkVJTlRFTlRBUicsIHtcbiAgICAgIGZvbnRGYW1pbHk6ICdTaWxrc2NyZWVuLCBtb25vc3BhY2UnLFxuICAgICAgZm9udFNpemU6ICcxM3B4JyxcbiAgICAgIGNvbG9yOiAnI2ZmZmZmZicsXG4gICAgfSkuc2V0T3JpZ2luKDAuNSkuc2V0U2Nyb2xsRmFjdG9yKDApO1xuICAgIHJldHJ5Qmcub24oJ3BvaW50ZXJkb3duJywgKCkgPT4ge1xuICAgICAgY2FtcGFpZ24ucmVzb3VyY2VzLnZpZGEgPSA4MDtcbiAgICAgIGdhbWVBdWRpby5wbGF5U2Z4KCd1aScpO1xuICAgICAgdGhpcy5zY2VuZS5yZXN0YXJ0KHsgbGV2ZWxJZDogdGhpcy5sZXZlbElkIH0pO1xuICAgIH0pO1xuXG4gICAgY29uc3QgbWFwQmcgPSB0aGlzLmFkZC5yZWN0YW5nbGUoODYsIDUyLCAxNDAsIDQ0LCAweDRhMzExYylcbiAgICAgIC5zZXRTdHJva2VTdHlsZSgyLjUsIDB4Yzg5YjUyKVxuICAgICAgLnNldEludGVyYWN0aXZlKHsgdXNlSGFuZEN1cnNvcjogdHJ1ZSB9KVxuICAgICAgLnNldFNjcm9sbEZhY3RvcigwKTtcbiAgICBjb25zdCBtYXBUeHQgPSB0aGlzLmFkZC50ZXh0KDg2LCA1MiwgJ0lSIEFMIE1BUEEnLCB7XG4gICAgICBmb250RmFtaWx5OiAnU2lsa3NjcmVlbiwgbW9ub3NwYWNlJyxcbiAgICAgIGZvbnRTaXplOiAnMTNweCcsXG4gICAgICBjb2xvcjogJyNmZmYzZDQnLFxuICAgIH0pLnNldE9yaWdpbigwLjUpLnNldFNjcm9sbEZhY3RvcigwKTtcbiAgICBtYXBCZy5vbigncG9pbnRlcmRvd24nLCAoKSA9PiB7XG4gICAgICBjYW1wYWlnbi5yZXNvdXJjZXMudmlkYSA9IDc1O1xuICAgICAgZ2FtZUF1ZGlvLnBsYXlTZngoJ3VpJyk7XG4gICAgICB0aGlzLnNjZW5lLnN0YXJ0KCdNYXBTY2VuZScpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5lbmRPdmVybGF5LmFkZChbcGFuZWwsIHRpdGxlLCBzdWIsIHJldHJ5QmcsIHJldHJ5VHh0LCBtYXBCZywgbWFwVHh0XSk7XG4gICAgdGhpcy5lbmRPdmVybGF5LnNldFNjcm9sbEZhY3RvcigwLCAwLCB0cnVlKTtcbiAgfVxuXG4gIHByaXZhdGUgcGVyZm9ybUF4ZVN3aW5nKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmFjdGlvblRpbWVyID4gMCkgcmV0dXJuO1xuICAgIHRoaXMuYWN0aW9uVGltZXIgPSAwLjI4O1xuICAgIGdhbWVBdWRpby5wbGF5U2Z4KCdjaG9wJyk7XG4gICAgdGhpcy5wbGF5ZXIuc2V0VGV4dHVyZSgncGVkcm9fYXhlJyk7XG4gICAgdGhpcy5zeW5jSGVyb1NjYWxlKCk7XG5cbiAgICAvLyBIaXQgbmVhcmJ5IGxvZ3Mvcm9ja3MgaW4gZnJvbnQgb2YgUGVkcm9cbiAgICBjb25zdCBoaXRYID0gdGhpcy5weCArIHRoaXMuZmFjaW5nICogNTI7XG4gICAgbGV0IGhpdEFueSA9IGZhbHNlO1xuICAgIGZvciAobGV0IGkgPSB0aGlzLm9ic3RhY2xlcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3Qgb2IgPSB0aGlzLm9ic3RhY2xlc1tpXTtcbiAgICAgIGlmIChvYi5raW5kICE9PSAnbG9nJyAmJiBvYi5raW5kICE9PSAncm9jaycpIGNvbnRpbnVlO1xuICAgICAgaWYgKE1hdGguYWJzKG9iLnNwcml0ZS54IC0gaGl0WCkgPCA3Nikge1xuICAgICAgICBoaXRBbnkgPSB0cnVlO1xuICAgICAgICBvYi5ocCAtPSAxO1xuICAgICAgICB0aGlzLnNwYXduQnVyc3Qob2Iuc3ByaXRlLngsIG9iLnNwcml0ZS55IC0gMjYsIG9iLmtpbmQgPT09ICdsb2cnID8gMHhiODc2M2MgOiAweDljYTNhOCwgNyk7XG4gICAgICAgIHRoaXMuY2FtZXJhcy5tYWluLnNoYWtlKDkwLCAwLjAwNSk7XG4gICAgICAgIGlmIChvYi5ocEJhcikgb2IuaHBCYXIud2lkdGggPSBNYXRoLm1heCgwLCA0OCAqIChvYi5ocCAvIG9iLm1heEhwKSk7XG4gICAgICAgIGlmIChvYi5ocCA8PSAwKSB7XG4gICAgICAgICAgb2Iuc3ByaXRlLmRlc3Ryb3koKTtcbiAgICAgICAgICBvYi5ocEJhcj8uZGVzdHJveSgpO1xuICAgICAgICAgIHRoaXMub2JzdGFjbGVzLnNwbGljZShpLCAxKTtcbiAgICAgICAgICB0aGlzLnByb2dyZXNzICs9IDE7XG4gICAgICAgICAgY2FtcGFpZ24uc2NvcmUgKz0gNDA7XG4gICAgICAgICAgdGhpcy5zcGF3bkZsb2F0aW5nVGV4dChoaXRYLCB0aGlzLnB5IC0gODQsIGBcdTAwQTFERVNQRUpBRE8hICR7dGhpcy5wcm9ncmVzc30vJHt0aGlzLnRhcmdldFByb2dyZXNzfWAsICcjOGVmZmE0Jyk7XG4gICAgICAgICAgaWYgKHRoaXMucHJvZ3Jlc3MgPj0gdGhpcy50YXJnZXRQcm9ncmVzcykge1xuICAgICAgICAgICAgdGhpcy5jb21wbGV0ZUxldmVsKCk7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoIWhpdEFueSkge1xuICAgICAgdGhpcy5zcGF3bkJ1cnN0KGhpdFgsIHRoaXMucHkgLSAzNiwgMHhmZmU0YTAsIDQpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcGxhY2VCcmlkZ2VQbGFuaygpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5jYXJyaWVkQ291bnQgPD0gMCkgcmV0dXJuO1xuICAgIHRoaXMuY2FycmllZENvdW50IC09IDE7XG4gICAgdGhpcy5wcm9ncmVzcyArPSAxO1xuICAgIHRoaXMuYWN0aW9uVGltZXIgPSAwLjM1O1xuICAgIGdhbWVBdWRpby5wbGF5U2Z4KCdidWlsZCcpO1xuICAgIHRoaXMucGxheWVyLnNldFRleHR1cmUoJ3BlZHJvX2hhbW1lcicpO1xuICAgIHRoaXMuc3luY0hlcm9TY2FsZSgpO1xuXG4gICAgY29uc3Qgcml2ZXJMZWZ0ID0gTWF0aC5yb3VuZCh0aGlzLndvcmxkVyAqIDAuNTQpO1xuICAgIGNvbnN0IHJpdmVyUmlnaHQgPSBNYXRoLnJvdW5kKHRoaXMud29ybGRXICogMC44Nyk7XG4gICAgY29uc3Qgc2VnVyA9IChyaXZlclJpZ2h0IC0gcml2ZXJMZWZ0KSAvIHRoaXMudGFyZ2V0UHJvZ3Jlc3M7XG4gICAgY29uc3QgYnggPSByaXZlckxlZnQgKyAodGhpcy5wcm9ncmVzcyAtIDAuNSkgKiBzZWdXO1xuXG4gICAgY29uc3QgcGxhbmsgPSB0aGlzLmFkZC5pbWFnZShieCwgdGhpcy5ncm91bmRZIC0gNCwgJ2l0ZW1fcGxhbmtzJylcbiAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjUpXG4gICAgICAuc2V0RGlzcGxheVNpemUoc2VnVyArIDEwLCAyMilcbiAgICAgIC5zZXREZXB0aCgxNSk7XG4gICAgdGhpcy5icmlkZ2VQbGFua3MucHVzaChwbGFuayk7XG4gICAgdGhpcy5zcGF3bkJ1cnN0KGJ4LCB0aGlzLmdyb3VuZFkgLSAxMiwgMHhlOGI1NTEsIDgpO1xuICAgIHRoaXMuc3Bhd25GbG9hdGluZ1RleHQoYngsIHRoaXMuZ3JvdW5kWSAtIDU2LCBgUHVlbnRlICR7dGhpcy5wcm9ncmVzc30vJHt0aGlzLnRhcmdldFByb2dyZXNzfWAsICcjZmZkZjhjJyk7XG5cbiAgICBpZiAodGhpcy5wcm9ncmVzcyA+PSB0aGlzLnRhcmdldFByb2dyZXNzKSB7XG4gICAgICAvLyBUcmlnZ2VyIGNlbGVicmF0b3J5IGNyb3NzaW5nIHdpdGggUGFkcmUgQ2xlbWVudGUgJiBEb24gSm9hcXVcdTAwRURuIVxuICAgICAgdGhpcy5icmlkZ2VDcm9zc2luZyA9IHRydWU7XG4gICAgICB0aGlzLnNwYXduRmxvYXRpbmdUZXh0KHJpdmVyTGVmdCArIDkwLCB0aGlzLmdyb3VuZFkgLSA5NiwgJ1x1MDBBMVBVRU5URSBMSVNUTyEgXHUwMEExQ1JVWkFNT1MhJywgJyM4ZWZmYTQnKTtcbiAgICB9XG4gIH1cblxuICB1cGRhdGUoX3RpbWU6IG51bWJlciwgZGVsdGE6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGR0ID0gTWF0aC5taW4oZGVsdGEsIDUwKSAvIDEwMDA7XG4gICAgdGhpcy5hbmltVGltZXIgKz0gZHQ7XG4gICAgdGhpcy51cGRhdGVXZWF0aGVyKGR0KTtcbiAgICBpZiAodGhpcy5sZXZlbElkID09PSAzKSB7XG4gICAgICB0aGlzLnVwZGF0ZUxldmVsM1dhdGVyZmFsbChkdCk7XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuZmluaXNoZWQgfHwgdGhpcy5mYWlsZWQpIHtcbiAgICAgIGlmIChQaGFzZXIuSW5wdXQuS2V5Ym9hcmQuSnVzdERvd24odGhpcy5zcGFjZUtleSkpIHtcbiAgICAgICAgaWYgKHRoaXMuZmluaXNoZWQpIHRoaXMuc2NlbmUuc3RhcnQoJ01hcFNjZW5lJyk7XG4gICAgICAgIGVsc2UgdGhpcy5zY2VuZS5yZXN0YXJ0KHsgbGV2ZWxJZDogdGhpcy5sZXZlbElkIH0pO1xuICAgICAgfVxuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIEJyaWRnZSB2aWN0b3J5IG1hcmNoIHNlcXVlbmNlIGluIExldmVsIDRcbiAgICBpZiAodGhpcy5icmlkZ2VDcm9zc2luZykge1xuICAgICAgY29uc3QgdGFyZ2V0WCA9IHRoaXMud29ybGRXIC0gNjQ7XG4gICAgICB0aGlzLnB4ICs9IDE5NSAqIGR0O1xuICAgICAgaWYgKHRoaXMubnBjQ2xlbWVudGUpIHRoaXMubnBjQ2xlbWVudGUueCA9IE1hdGgubWluKHRhcmdldFggLSA4OCwgdGhpcy5ucGNDbGVtZW50ZS54ICsgMTk1ICogZHQpO1xuICAgICAgaWYgKHRoaXMubnBjSm9hcXVpbikgdGhpcy5ucGNKb2FxdWluLnggPSBNYXRoLm1pbih0YXJnZXRYIC0gNDQsIHRoaXMubnBjSm9hcXVpbi54ICsgMTk1ICogZHQpO1xuICAgICAgY29uc3QgZnIgPSBNYXRoLmZsb29yKHRoaXMuYW5pbVRpbWVyICogOCkgJSAyO1xuICAgICAgdGhpcy5wbGF5ZXIuc2V0UG9zaXRpb24odGhpcy5weCwgdGhpcy5ncm91bmRZKS5zZXRGbGlwWChmYWxzZSkuc2V0VGV4dHVyZShmciA9PT0gMCA/ICdwZWRyb193YWxrMScgOiAncGVkcm9fd2FsazInKTtcbiAgICAgIHRoaXMuc3luY0hlcm9TY2FsZSgpO1xuICAgICAgdGhpcy5wbGF5ZXJTaGFkb3cuc2V0UG9zaXRpb24odGhpcy5weCwgdGhpcy5ncm91bmRZICsgMik7XG4gICAgICBpZiAodGhpcy5weCA+PSB0YXJnZXRYKSB7XG4gICAgICAgIHRoaXMuY29tcGxldGVMZXZlbCgpO1xuICAgICAgfVxuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmICh0aGlzLmludnVsblRpbWVyID4gMCkgdGhpcy5pbnZ1bG5UaW1lciAtPSBkdDtcbiAgICBpZiAodGhpcy5hY3Rpb25UaW1lciA+IDApIHRoaXMuYWN0aW9uVGltZXIgLT0gZHQ7XG5cbiAgICAvLyBUaW1lciBmb3IgTGV2ZWwgMVxuICAgIGlmICh0aGlzLmxldmVsSWQgPT09IDEpIHtcbiAgICAgIHRoaXMudGltZUxlZnQgLT0gZHQ7XG4gICAgICBpZiAodGhpcy50aW1lTGVmdCA8PSAwKSB7XG4gICAgICAgIHRoaXMuc2hvd1JldHJ5T3ZlcmxheSgnXHUwMEExU2UgYWNhYlx1MDBGMyBlbCB0aWVtcG8gZW4gbGEgbW9udGFcdTAwRjFhIScpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gTW92ZW1lbnQgaW5wdXRcbiAgICBjb25zdCBsZWZ0ID0gISEodGhpcy5jdXJzb3JzPy5sZWZ0LmlzRG93biB8fCB0aGlzLndhc2Q/LkEuaXNEb3duIHx8IHRoaXMudG91Y2hMZWZ0KTtcbiAgICBjb25zdCByaWdodCA9ICEhKHRoaXMuY3Vyc29ycz8ucmlnaHQuaXNEb3duIHx8IHRoaXMud2FzZD8uRC5pc0Rvd24gfHwgdGhpcy50b3VjaFJpZ2h0KTtcbiAgICBjb25zdCBqdW1wS2V5ID0gUGhhc2VyLklucHV0LktleWJvYXJkLkp1c3REb3duKHRoaXMuY3Vyc29ycy51cCkgfHxcbiAgICAgIFBoYXNlci5JbnB1dC5LZXlib2FyZC5KdXN0RG93bih0aGlzLndhc2QuVykgfHxcbiAgICAgICh0aGlzLmxldmVsSWQgIT09IDIgJiYgUGhhc2VyLklucHV0LktleWJvYXJkLkp1c3REb3duKHRoaXMuc3BhY2VLZXkpKSB8fFxuICAgICAgdGhpcy50b3VjaEp1bXBKdXN0O1xuICAgIGNvbnN0IGFjdGlvbktleSA9IFBoYXNlci5JbnB1dC5LZXlib2FyZC5KdXN0RG93bih0aGlzLnNwYWNlS2V5KSB8fCB0aGlzLnRvdWNoQWN0aW9uSnVzdDtcblxuICAgIHRoaXMudG91Y2hKdW1wSnVzdCA9IGZhbHNlO1xuICAgIHRoaXMudG91Y2hBY3Rpb25KdXN0ID0gZmFsc2U7XG5cbiAgICBjb25zdCBtb3ZlU3BlZWQgPSB0aGlzLmxldmVsSWQgPT09IDEgPyAzMTAgOiB0aGlzLmxldmVsSWQgPT09IDMgPyAyNTUgOiAyNzA7XG4gICAgaWYgKGxlZnQgJiYgIXJpZ2h0KSB7XG4gICAgICB0aGlzLnZ4ID0gLW1vdmVTcGVlZDtcbiAgICAgIHRoaXMuZmFjaW5nID0gLTE7XG4gICAgfSBlbHNlIGlmIChyaWdodCAmJiAhbGVmdCkge1xuICAgICAgdGhpcy52eCA9IG1vdmVTcGVlZDtcbiAgICAgIHRoaXMuZmFjaW5nID0gMTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy52eCAqPSAwLjcyO1xuICAgICAgaWYgKE1hdGguYWJzKHRoaXMudngpIDwgOCkgdGhpcy52eCA9IDA7XG4gICAgfVxuXG4gICAgaWYgKGp1bXBLZXkgJiYgdGhpcy5vbkdyb3VuZCkge1xuICAgICAgdGhpcy52eSA9IHRoaXMubGV2ZWxJZCA9PT0gMyA/IC01NDAgOiAtNDk1O1xuICAgICAgdGhpcy5vbkdyb3VuZCA9IGZhbHNlO1xuICAgICAgZ2FtZUF1ZGlvLnBsYXlTZngoJ2p1bXAnLCB7IHZvbHVtZTogMC41IH0pO1xuICAgIH1cblxuICAgIGlmICh0aGlzLmxldmVsSWQgPT09IDIgJiYgYWN0aW9uS2V5KSB7XG4gICAgICB0aGlzLnBlcmZvcm1BeGVTd2luZygpO1xuICAgIH1cblxuICAgIC8vIFBoeXNpY3MgaW50ZWdyYXRpb25cbiAgICB0aGlzLnZ5ICs9IDEyODAgKiBkdDtcbiAgICB0aGlzLnB4ICs9IHRoaXMudnggKiBkdDtcbiAgICB0aGlzLnB5ICs9IHRoaXMudnkgKiBkdDtcblxuICAgIC8vIExldmVsLXNwZWNpZmljIGhvcml6b250YWwgYm91bmRzICYgcGxhdGZvcm0gY29sbGlzaW9uc1xuICAgIGlmICh0aGlzLmxldmVsSWQgPT09IDMpIHtcbiAgICAgIHRoaXMudXBkYXRlTGV2ZWwzUGxhdGZvcm1zKGR0KTtcbiAgICB9IGVsc2UgaWYgKHRoaXMubGV2ZWxJZCA9PT0gNCkge1xuICAgICAgY29uc3Qgcml2ZXJMZWZ0ID0gTWF0aC5yb3VuZCh0aGlzLndvcmxkVyAqIDAuNTQpO1xuICAgICAgdGhpcy5weCA9IFBoYXNlci5NYXRoLkNsYW1wKHRoaXMucHgsIDQ0LCByaXZlckxlZnQgLSA4KTtcbiAgICAgIGlmICh0aGlzLnB5ID49IHRoaXMuZ3JvdW5kWSkge1xuICAgICAgICB0aGlzLnB5ID0gdGhpcy5ncm91bmRZO1xuICAgICAgICB0aGlzLnZ5ID0gMDtcbiAgICAgICAgdGhpcy5vbkdyb3VuZCA9IHRydWU7XG4gICAgICB9XG4gICAgICAvLyBCdWlsZCBicmlkZ2Ugd2hlbiBuZWFyIHJpdmVyIGVkZ2UgY2FycnlpbmcgYSBwbGFua1xuICAgICAgaWYgKHRoaXMuY2FycmllZENvdW50ID4gMCAmJiB0aGlzLnB4ID49IHJpdmVyTGVmdCAtIDY4KSB7XG4gICAgICAgIHRoaXMucGxhY2VCcmlkZ2VQbGFuaygpO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnB4ID0gUGhhc2VyLk1hdGguQ2xhbXAodGhpcy5weCwgNDAsIHRoaXMud29ybGRXIC0gNDApO1xuICAgICAgaWYgKHRoaXMucHkgPj0gdGhpcy5ncm91bmRZKSB7XG4gICAgICAgIHRoaXMucHkgPSB0aGlzLmdyb3VuZFk7XG4gICAgICAgIHRoaXMudnkgPSAwO1xuICAgICAgICB0aGlzLm9uR3JvdW5kID0gdHJ1ZTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBVcGRhdGUgbGV2ZWwtc3BlY2lmaWMgZ2FtZXBsYXkgbG9vcHNcbiAgICBpZiAodGhpcy5sZXZlbElkID09PSAxKSB0aGlzLnVwZGF0ZUxldmVsMShkdCk7XG4gICAgZWxzZSBpZiAodGhpcy5sZXZlbElkID09PSAyKSB0aGlzLnVwZGF0ZUxldmVsMihkdCk7XG4gICAgZWxzZSBpZiAodGhpcy5sZXZlbElkID09PSA0KSB0aGlzLnVwZGF0ZUxldmVsNChkdCk7XG4gICAgZWxzZSBpZiAodGhpcy5sZXZlbElkID09PSA1KSB0aGlzLnVwZGF0ZUxldmVsNShkdCk7XG5cbiAgICAvLyBVcGRhdGUgaGVybyBhbmltYXRpb24gJiBwb3NpdGlvblxuICAgIHRoaXMudXBkYXRlSGVyb1Nwcml0ZShkdCk7XG5cbiAgICAvLyBVcGRhdGUgY2FycnkgaW5kaWNhdG9yXG4gICAgaWYgKHRoaXMuY2FycnlJbmRpY2F0b3IgJiYgdGhpcy5jYXJyeUNvdW50VGV4dCkge1xuICAgICAgdGhpcy5jYXJyeUluZGljYXRvci5zZXRWaXNpYmxlKHRoaXMuY2FycmllZENvdW50ID4gMCk7XG4gICAgICB0aGlzLmNhcnJ5SW5kaWNhdG9yLnNldFBvc2l0aW9uKHRoaXMucHgsIHRoaXMucHkgLSA5Nik7XG4gICAgICB0aGlzLmNhcnJ5Q291bnRUZXh0LnNldFRleHQoYHgke3RoaXMuY2FycmllZENvdW50fWApO1xuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBIVUQgJiB3aW5kb3cuZ2FtZSBzdGF0ZVxuICAgIHRoaXMuaHVkLnNldE9iamVjdGl2ZSh0aGlzLmdldE9iamVjdGl2ZVN0cmluZygpKTtcbiAgICBpZiAod2luZG93LmdhbWUpIHtcbiAgICAgIHdpbmRvdy5nYW1lLnN0YXRlLnBsYXllciA9IHsgeDogTWF0aC5yb3VuZCh0aGlzLnB4KSwgeTogTWF0aC5yb3VuZCh0aGlzLnB5KSB9O1xuICAgICAgd2luZG93LmdhbWUuc3RhdGUuc2NvcmUgPSBjYW1wYWlnbi5zY29yZTtcbiAgICAgIHdpbmRvdy5nYW1lLnN0YXRlLmxpdmVzID0gY2FtcGFpZ24ucmVzb3VyY2VzLnZpZGE7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVIZXJvU3ByaXRlKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnBsYXllci5zZXRQb3NpdGlvbih0aGlzLnB4LCB0aGlzLnB5KTtcbiAgICB0aGlzLnBsYXllci5zZXRGbGlwWCh0aGlzLmZhY2luZyA8IDApO1xuICAgIHRoaXMucGxheWVyU2hhZG93LnNldFBvc2l0aW9uKHRoaXMucHgsIHRoaXMubGV2ZWxJZCA9PT0gMyA/IHRoaXMucHkgKyAyIDogdGhpcy5ncm91bmRZICsgMik7XG4gICAgdGhpcy5wbGF5ZXJTaGFkb3cuc2V0QWxwaGEodGhpcy5vbkdyb3VuZCA/IDAuMzYgOiAwLjE2KTtcblxuICAgIGlmICh0aGlzLmFjdGlvblRpbWVyID4gMCkgcmV0dXJuO1xuXG4gICAgY29uc3QgbW92aW5nID0gTWF0aC5hYnModGhpcy52eCkgPiAyMDtcbiAgICBjb25zdCBmciA9IE1hdGguZmxvb3IodGhpcy5hbmltVGltZXIgKiA4KSAlIDI7XG5cbiAgICBpZiAodGhpcy5sZXZlbElkID09PSAxIHx8IHRoaXMubGV2ZWxJZCA9PT0gNSkge1xuICAgICAgdGhpcy5wbGF5ZXIuc2V0VGV4dHVyZShtb3ZpbmcgPyAoZnIgPT09IDAgPyAnbWF0ZW9faWRsZScgOiAnbWF0ZW9fd2FsazInKSA6ICdtYXRlb19pZGxlJyk7XG4gICAgfSBlbHNlIGlmICh0aGlzLmxldmVsSWQgPT09IDIpIHtcbiAgICAgIHRoaXMucGxheWVyLnNldFRleHR1cmUobW92aW5nID8gKGZyID09PSAwID8gJ3BlZHJvX3dhbGsxJyA6ICdwZWRyb193YWxrMicpIDogJ3BlZHJvX2lkbGUnKTtcbiAgICB9IGVsc2UgaWYgKHRoaXMubGV2ZWxJZCA9PT0gMykge1xuICAgICAgdGhpcy5wbGF5ZXIuc2V0VGV4dHVyZShtb3ZpbmcgPyAoZnIgPT09IDAgPyAnam9hcXVpbl93YWxrMScgOiAnam9hcXVpbl93YWxrMicpIDogJ2pvYXF1aW5faWRsZScpO1xuICAgIH0gZWxzZSBpZiAodGhpcy5sZXZlbElkID09PSA0KSB7XG4gICAgICBpZiAodGhpcy5jYXJyaWVkQ291bnQgPiAwKSB7XG4gICAgICAgIHRoaXMucGxheWVyLnNldFRleHR1cmUoJ3BlZHJvX2xvZycpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5wbGF5ZXIuc2V0VGV4dHVyZShtb3ZpbmcgPyAoZnIgPT09IDAgPyAncGVkcm9fd2FsazEnIDogJ3BlZHJvX3dhbGsyJykgOiAncGVkcm9faWRsZScpO1xuICAgICAgfVxuICAgIH1cbiAgICB0aGlzLnN5bmNIZXJvU2NhbGUoKTtcblxuICAgIGlmIChtb3ZpbmcgJiYgdGhpcy5vbkdyb3VuZCkge1xuICAgICAgdGhpcy5zdGVwVGltZXIgLT0gZHQ7XG4gICAgICBpZiAodGhpcy5zdGVwVGltZXIgPD0gMCkge1xuICAgICAgICB0aGlzLnN0ZXBUaW1lciA9IDAuMjQ7XG4gICAgICAgIGdhbWVBdWRpby5wbGF5U2Z4KCdzdGVwJywgeyB2b2x1bWU6IDAuMjIsIGppdHRlcjogMC4xMiB9KTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZUxldmVsMShkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5zcGF3blRpbWVyIC09IGR0O1xuICAgIGlmICh0aGlzLnNwYXduVGltZXIgPD0gMCAmJiB0aGlzLnBpY2t1cHMubGVuZ3RoIDwgNSkge1xuICAgICAgdGhpcy5zcGF3blRpbWVyID0gMS4xNTtcbiAgICAgIHRoaXMuc3Bhd25CdWVub3NBaXJlc0l0ZW0oKTtcbiAgICB9XG5cbiAgICAvLyBPY2Nhc2lvbmFsIHJvbGxpbmcgc3RvbmUgYnVtcCBvbiB0cmFpbFxuICAgIHRoaXMuaGF6YXJkVGltZXIgLT0gZHQ7XG4gICAgaWYgKHRoaXMuaGF6YXJkVGltZXIgPD0gMCkge1xuICAgICAgdGhpcy5oYXphcmRUaW1lciA9IDMuMjtcbiAgICAgIGNvbnN0IGZyb21SaWdodCA9IE1hdGgucmFuZG9tKCkgPCAwLjU7XG4gICAgICBjb25zdCBzcCA9IHRoaXMuYWRkLmltYWdlKGZyb21SaWdodCA/IHRoaXMud29ybGRXICsgMzAgOiAtMzAsIHRoaXMuZ3JvdW5kWSwgJ2JvdWxkZXJfcm9jaycpXG4gICAgICAgIC5zZXRPcmlnaW4oMC41LCAxKVxuICAgICAgICAuc2V0RGlzcGxheVNpemUoNDYsIDQ2KVxuICAgICAgICAuc2V0RGVwdGgoMjApO1xuICAgICAgdGhpcy5vYnN0YWNsZXMucHVzaCh7XG4gICAgICAgIHNwcml0ZTogc3AsXG4gICAgICAgIGhwOiAxLFxuICAgICAgICBtYXhIcDogMSxcbiAgICAgICAga2luZDogJ3JvbGxpbmcnLFxuICAgICAgICB2eDogZnJvbVJpZ2h0ID8gLTIxMCA6IDIxMCxcbiAgICAgICAgYmFzZVk6IHRoaXMuZ3JvdW5kWSxcbiAgICAgICAgcGhhc2U6IDAsXG4gICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyBVcGRhdGUgcGlja3Vwc1xuICAgIGZvciAobGV0IGkgPSB0aGlzLnBpY2t1cHMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IHAgPSB0aGlzLnBpY2t1cHNbaV07XG4gICAgICBwLmxpZmUgLT0gZHQ7XG4gICAgICBwLnNwcml0ZS55ID0gcC5iYXNlWSArIE1hdGguc2luKHRoaXMuYW5pbVRpbWVyICogNSArIGkpICogNTtcbiAgICAgIHAuaGFsby5zZXRQb3NpdGlvbihwLnNwcml0ZS54LCBwLnNwcml0ZS55IC0gMTgpO1xuXG4gICAgICBpZiAoTWF0aC5oeXBvdChwLnNwcml0ZS54IC0gdGhpcy5weCwgcC5zcHJpdGUueSAtIDE4IC0gKHRoaXMucHkgLSAzNikpIDwgNTQpIHtcbiAgICAgICAgZ2FtZUF1ZGlvLnBsYXlTZngoJ3BpY2t1cCcpO1xuICAgICAgICB0aGlzLnNwYXduQnVyc3QocC5zcHJpdGUueCwgcC5zcHJpdGUueSAtIDIwLCAweGZmZDc2YSwgNyk7XG4gICAgICAgIGlmIChwLmtpbmQgPT09ICdmb29kJykgY2FtcGFpZ24ucmVzb3VyY2VzLmNvbWlkYSA9IGNsYW1wUmVzb3VyY2UoY2FtcGFpZ24ucmVzb3VyY2VzLmNvbWlkYSArIDQpO1xuICAgICAgICBlbHNlIGNhbXBhaWduLnJlc291cmNlcy5oZXJyYW1pZW50YXMgPSBjbGFtcFJlc291cmNlKGNhbXBhaWduLnJlc291cmNlcy5oZXJyYW1pZW50YXMgKyA0KTtcbiAgICAgICAgY2FtcGFpZ24uc2NvcmUgKz0gMzA7XG4gICAgICAgIHRoaXMucHJvZ3Jlc3MgKz0gMTtcbiAgICAgICAgdGhpcy5odWQucmVmcmVzaFZhbHVlcygpO1xuICAgICAgICB0aGlzLnNwYXduRmxvYXRpbmdUZXh0KHAuc3ByaXRlLngsIHAuc3ByaXRlLnkgLSA0NiwgJysxIFByb3Zpc2lcdTAwRjNuJyk7XG4gICAgICAgIHAuc3ByaXRlLmRlc3Ryb3koKTtcbiAgICAgICAgcC5oYWxvLmRlc3Ryb3koKTtcbiAgICAgICAgdGhpcy5waWNrdXBzLnNwbGljZShpLCAxKTtcbiAgICAgICAgaWYgKHRoaXMucHJvZ3Jlc3MgPj0gdGhpcy50YXJnZXRQcm9ncmVzcykge1xuICAgICAgICAgIHRoaXMuY29tcGxldGVMZXZlbCgpO1xuICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgaWYgKHAubGlmZSA8PSAwKSB7XG4gICAgICAgIHAuc3ByaXRlLmRlc3Ryb3koKTtcbiAgICAgICAgcC5oYWxvLmRlc3Ryb3koKTtcbiAgICAgICAgdGhpcy5waWNrdXBzLnNwbGljZShpLCAxKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLnVwZGF0ZVJvbGxpbmdIYXphcmRzKGR0KTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlTGV2ZWwyKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICAvLyBLZWVwIGxhbmRzbGlkZSBvYnN0YWNsZXMgcG9wdWxhdGVkIHVudGlsIGNsZWFyZWRcbiAgICBjb25zdCBzdGF0aWNDb3VudCA9IHRoaXMub2JzdGFjbGVzLmZpbHRlcigobykgPT4gby5raW5kID09PSAnbG9nJyB8fCBvLmtpbmQgPT09ICdyb2NrJykubGVuZ3RoO1xuICAgIGlmIChzdGF0aWNDb3VudCA8IDMgJiYgdGhpcy5wcm9ncmVzcyArIHN0YXRpY0NvdW50IDwgdGhpcy50YXJnZXRQcm9ncmVzcykge1xuICAgICAgdGhpcy5zcGF3blRpbWVyIC09IGR0O1xuICAgICAgaWYgKHRoaXMuc3Bhd25UaW1lciA8PSAwKSB7XG4gICAgICAgIHRoaXMuc3Bhd25UaW1lciA9IDAuODtcbiAgICAgICAgdGhpcy5zcGF3blRlYmFpZGFPYnN0YWNsZSgpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFJvbGxpbmcgYm91bGRlcnMgZnJvbSByaWdodCBoaWxsc2lkZVxuICAgIHRoaXMuaGF6YXJkVGltZXIgLT0gZHQ7XG4gICAgaWYgKHRoaXMuaGF6YXJkVGltZXIgPD0gMCkge1xuICAgICAgdGhpcy5oYXphcmRUaW1lciA9IDIuNjtcbiAgICAgIGNvbnN0IHNwID0gdGhpcy5hZGQuaW1hZ2UodGhpcy53b3JsZFcgKyAzMCwgdGhpcy5ncm91bmRZLCAnYm91bGRlcl9yb2NrJylcbiAgICAgICAgLnNldE9yaWdpbigwLjUsIDEpXG4gICAgICAgIC5zZXREaXNwbGF5U2l6ZSg1MiwgNTIpXG4gICAgICAgIC5zZXREZXB0aCgyMSk7XG4gICAgICB0aGlzLm9ic3RhY2xlcy5wdXNoKHtcbiAgICAgICAgc3ByaXRlOiBzcCxcbiAgICAgICAgaHA6IDEsXG4gICAgICAgIG1heEhwOiAxLFxuICAgICAgICBraW5kOiAncm9sbGluZycsXG4gICAgICAgIHZ4OiAtMjM1LFxuICAgICAgICBiYXNlWTogdGhpcy5ncm91bmRZLFxuICAgICAgICBwaGFzZTogMCxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIHRoaXMudXBkYXRlUm9sbGluZ0hhemFyZHMoZHQpO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVSb2xsaW5nSGF6YXJkcyhkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgZm9yIChsZXQgaSA9IHRoaXMub2JzdGFjbGVzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBvYiA9IHRoaXMub2JzdGFjbGVzW2ldO1xuICAgICAgaWYgKG9iLmtpbmQgIT09ICdyb2xsaW5nJykgY29udGludWU7XG4gICAgICBvYi5zcHJpdGUueCArPSBvYi52eCAqIGR0O1xuICAgICAgb2Iuc3ByaXRlLnJvdGF0aW9uICs9IChvYi52eCAvIDI4KSAqIGR0O1xuXG4gICAgICBpZiAoTWF0aC5oeXBvdChvYi5zcHJpdGUueCAtIHRoaXMucHgsIG9iLnNwcml0ZS55IC0gMjQgLSAodGhpcy5weSAtIDMyKSkgPCA0NCkge1xuICAgICAgICB0aGlzLmRhbWFnZVBsYXllcigxMiwgJ1x1MDBBMUN1aWRhZG8gY29uIGxhIHJvY2EhJyk7XG4gICAgICAgIG9iLnNwcml0ZS5kZXN0cm95KCk7XG4gICAgICAgIHRoaXMub2JzdGFjbGVzLnNwbGljZShpLCAxKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIGlmIChvYi5zcHJpdGUueCA8IC04MCB8fCBvYi5zcHJpdGUueCA+IHRoaXMud29ybGRXICsgODApIHtcbiAgICAgICAgb2Iuc3ByaXRlLmRlc3Ryb3koKTtcbiAgICAgICAgdGhpcy5vYnN0YWNsZXMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlTGV2ZWwzUGxhdGZvcm1zKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnB4ID0gUGhhc2VyLk1hdGguQ2xhbXAodGhpcy5weCwgMzQsIHRoaXMud29ybGRXIC0gNDApO1xuICAgIHRoaXMub25Hcm91bmQgPSBmYWxzZTtcblxuICAgIC8vIExlZnQgYmFuayAoMC4uMjAwKSBhbmQgUmlnaHQgYmFuayAod29ybGRXLTIwMC4ud29ybGRXKVxuICAgIGNvbnN0IGJhbmtZID0gdGhpcy5ncm91bmRZIC0gMTQ7XG4gICAgaWYgKCh0aGlzLnB4IDw9IDE5OCB8fCB0aGlzLnB4ID49IHRoaXMud29ybGRXIC0gMTk4KSAmJiB0aGlzLnB5ID49IGJhbmtZICYmIHRoaXMudnkgPj0gMCkge1xuICAgICAgdGhpcy5weSA9IGJhbmtZO1xuICAgICAgdGhpcy52eSA9IDA7XG4gICAgICB0aGlzLm9uR3JvdW5kID0gdHJ1ZTtcbiAgICAgIHRoaXMubGFzdFNhZmVYID0gdGhpcy5weDtcbiAgICAgIHRoaXMubGFzdFNhZmVZID0gYmFua1k7XG4gICAgfVxuXG4gICAgLy8gTW92ZSBmbG9hdGluZyBsb2dzICYgY2hlY2sgbGFuZGluZ1xuICAgIGZvciAoY29uc3QgcGwgb2YgdGhpcy5wbGF0Zm9ybXMpIHtcbiAgICAgIGlmIChwbC5raW5kID09PSAnZmxvYXRsb2cnKSB7XG4gICAgICAgIHBsLnggKz0gcGwudnggKiBkdDtcbiAgICAgICAgaWYgKHBsLnggPCBwbC5taW5YKSB7IHBsLnggPSBwbC5taW5YOyBwbC52eCA9IE1hdGguYWJzKHBsLnZ4KTsgfVxuICAgICAgICBpZiAocGwueCA+IHBsLm1heFgpIHsgcGwueCA9IHBsLm1heFg7IHBsLnZ4ID0gLU1hdGguYWJzKHBsLnZ4KTsgfVxuICAgICAgICBwbC5zcHJpdGUueCA9IHBsLng7XG4gICAgICB9XG5cbiAgICAgIGNvbnN0IGhhbGZXID0gcGwudyAvIDIgKyAxMDtcbiAgICAgIGlmIChcbiAgICAgICAgdGhpcy52eSA+PSAwICYmXG4gICAgICAgIHRoaXMucHggPj0gcGwueCAtIGhhbGZXICYmXG4gICAgICAgIHRoaXMucHggPD0gcGwueCArIGhhbGZXICYmXG4gICAgICAgIHRoaXMucHkgPj0gcGwueSAtIDEyICYmXG4gICAgICAgIHRoaXMucHkgPD0gcGwueSArIDIyXG4gICAgICApIHtcbiAgICAgICAgdGhpcy5weSA9IHBsLnk7XG4gICAgICAgIHRoaXMudnkgPSAwO1xuICAgICAgICB0aGlzLm9uR3JvdW5kID0gdHJ1ZTtcbiAgICAgICAgaWYgKHBsLmtpbmQgPT09ICdmbG9hdGxvZycpIHtcbiAgICAgICAgICAvLyBHZW50bGUgcml2ZXIgY3VycmVudCArIGxvZyBkcmlmdFxuICAgICAgICAgIHRoaXMucHggKz0gKHBsLnZ4IC0gMTgpICogZHQ7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhpcy5sYXN0U2FmZVggPSBwbC54O1xuICAgICAgICAgIHRoaXMubGFzdFNhZmVZID0gcGwueTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFJhaW4gd2luZCBzbGlnaHQgcHVzaCB3aGlsZSBhaXJib3JuZVxuICAgIGlmICghdGhpcy5vbkdyb3VuZCkge1xuICAgICAgdGhpcy5weCAtPSAyMiAqIGR0O1xuICAgIH1cblxuICAgIC8vIEZlbGwgaW50byBSXHUwMEVEbyBEb3JtaWxcdTAwRjNuXG4gICAgaWYgKHRoaXMucHkgPiB0aGlzLmdyb3VuZFkgKyA1Nikge1xuICAgICAgZ2FtZUF1ZGlvLnBsYXlTZngoJ3NwbGFzaCcpO1xuICAgICAgdGhpcy5zcGF3bkJ1cnN0KHRoaXMucHgsIHRoaXMuZ3JvdW5kWSArIDYsIDB4N2JlMGZmLCAxMCk7XG4gICAgICB0aGlzLmRhbWFnZVBsYXllcigxMiwgJ1x1MDBBMUFsIGFndWEhJyk7XG4gICAgICB0aGlzLnB4ID0gdGhpcy5sYXN0U2FmZVg7XG4gICAgICB0aGlzLnB5ID0gdGhpcy5sYXN0U2FmZVkgLSAxMjtcbiAgICAgIHRoaXMudnkgPSAwO1xuICAgIH1cblxuICAgIC8vIFJlYWNoZWQgcmlnaHQgYmFuayBnb2FsIVxuICAgIGlmICh0aGlzLnB4ID49IHRoaXMud29ybGRXIC0gMTQwICYmIHRoaXMub25Hcm91bmQpIHtcbiAgICAgIHRoaXMuY29tcGxldGVMZXZlbCgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlTGV2ZWw0KGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnNwYXduVGltZXIgLT0gZHQ7XG4gICAgaWYgKHRoaXMuc3Bhd25UaW1lciA8PSAwICYmIHRoaXMucGlja3Vwcy5sZW5ndGggPCAzKSB7XG4gICAgICB0aGlzLnNwYXduVGltZXIgPSAxLjY7XG4gICAgICB0aGlzLnNwYXduSm9zZWZpbmFQbGFuaygpO1xuICAgIH1cblxuICAgIC8vIE9jY2FzaW9uYWwgcml2ZXIgc3VyZ2UgZHJpZnR3b29kIHRvIGp1bXAgb3ZlclxuICAgIHRoaXMuaGF6YXJkVGltZXIgLT0gZHQ7XG4gICAgaWYgKHRoaXMuaGF6YXJkVGltZXIgPD0gMCkge1xuICAgICAgdGhpcy5oYXphcmRUaW1lciA9IDMuNjtcbiAgICAgIGNvbnN0IHJpdmVyTGVmdCA9IE1hdGgucm91bmQodGhpcy53b3JsZFcgKiAwLjU0KTtcbiAgICAgIGNvbnN0IHNwID0gdGhpcy5hZGQuaW1hZ2Uocml2ZXJMZWZ0ICsgMjAsIHRoaXMuZ3JvdW5kWSwgJ2JvdWxkZXJfcm9jaycpXG4gICAgICAgIC5zZXRPcmlnaW4oMC41LCAxKVxuICAgICAgICAuc2V0RGlzcGxheVNpemUoNDQsIDQ0KVxuICAgICAgICAuc2V0RGVwdGgoMjApO1xuICAgICAgdGhpcy5vYnN0YWNsZXMucHVzaCh7XG4gICAgICAgIHNwcml0ZTogc3AsXG4gICAgICAgIGhwOiAxLFxuICAgICAgICBtYXhIcDogMSxcbiAgICAgICAga2luZDogJ3JvbGxpbmcnLFxuICAgICAgICB2eDogLTE5MCxcbiAgICAgICAgYmFzZVk6IHRoaXMuZ3JvdW5kWSxcbiAgICAgICAgcGhhc2U6IDAsXG4gICAgICB9KTtcbiAgICB9XG5cbiAgICBmb3IgKGxldCBpID0gdGhpcy5waWNrdXBzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBwID0gdGhpcy5waWNrdXBzW2ldO1xuICAgICAgcC5zcHJpdGUueSA9IHAuYmFzZVkgKyBNYXRoLnNpbih0aGlzLmFuaW1UaW1lciAqIDQuNSArIGkpICogNDtcbiAgICAgIHAuaGFsby5zZXRQb3NpdGlvbihwLnNwcml0ZS54LCBwLnNwcml0ZS55IC0gMTQpO1xuXG4gICAgICBpZiAodGhpcy5jYXJyaWVkQ291bnQgPCAyICYmIE1hdGguaHlwb3QocC5zcHJpdGUueCAtIHRoaXMucHgsIHAuc3ByaXRlLnkgLSAxNCAtICh0aGlzLnB5IC0gMzIpKSA8IDU0KSB7XG4gICAgICAgIHRoaXMuY2FycmllZENvdW50ICs9IDE7XG4gICAgICAgIGdhbWVBdWRpby5wbGF5U2Z4KCdwaWNrdXAnKTtcbiAgICAgICAgdGhpcy5zcGF3bkJ1cnN0KHAuc3ByaXRlLngsIHAuc3ByaXRlLnkgLSAxNiwgMHhmZmQ3NmEsIDYpO1xuICAgICAgICB0aGlzLnNwYXduRmxvYXRpbmdUZXh0KHAuc3ByaXRlLngsIHAuc3ByaXRlLnkgLSA0NiwgJ1x1MDBBMVRhYmxhISBMbFx1MDBFOXZhbGEgYWwgcHVlbnRlJyk7XG4gICAgICAgIHAuc3ByaXRlLmRlc3Ryb3koKTtcbiAgICAgICAgcC5oYWxvLmRlc3Ryb3koKTtcbiAgICAgICAgdGhpcy5waWNrdXBzLnNwbGljZShpLCAxKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLnVwZGF0ZVJvbGxpbmdIYXphcmRzKGR0KTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlTGV2ZWw1KGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICAvLyBQYXRyb2xsaW5nIGNhdmUgYmF0c1xuICAgIGZvciAoY29uc3Qgb2Igb2YgdGhpcy5vYnN0YWNsZXMpIHtcbiAgICAgIGlmIChvYi5raW5kICE9PSAnYmF0JykgY29udGludWU7XG4gICAgICBvYi5zcHJpdGUueCArPSBvYi52eCAqIGR0O1xuICAgICAgb2Iuc3ByaXRlLnkgPSBvYi5iYXNlWSArIE1hdGguc2luKHRoaXMuYW5pbVRpbWVyICogMy42ICsgb2IucGhhc2UpICogNDQ7XG4gICAgICBvYi5zcHJpdGUuc2V0RmxpcFgob2IudnggPiAwKTtcbiAgICAgIGlmIChvYi5zcHJpdGUueCA8IDMyMCkgb2IudnggPSBNYXRoLmFicyhvYi52eCk7XG4gICAgICBpZiAob2Iuc3ByaXRlLnggPiB0aGlzLndvcmxkVyAtIDgwKSBvYi52eCA9IC1NYXRoLmFicyhvYi52eCk7XG5cbiAgICAgIGlmIChNYXRoLmh5cG90KG9iLnNwcml0ZS54IC0gdGhpcy5weCwgb2Iuc3ByaXRlLnkgLSAodGhpcy5weSAtIDQwKSkgPCA0Nikge1xuICAgICAgICB0aGlzLmRhbWFnZVBsYXllcigxMiwgJ1x1MDBBMU11cmNpXHUwMEU5bGFnbyEnKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBDb2xsZWN0IG1lZGljaW5hbCBoZXJicyAoY2FycnkgdXAgdG8gMylcbiAgICBmb3IgKGxldCBpID0gdGhpcy5waWNrdXBzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBwID0gdGhpcy5waWNrdXBzW2ldO1xuICAgICAgcC5zcHJpdGUueSA9IHAuYmFzZVkgKyBNYXRoLnNpbih0aGlzLmFuaW1UaW1lciAqIDQgKyBpKSAqIDM7XG4gICAgICBwLmhhbG8uc2V0UG9zaXRpb24ocC5zcHJpdGUueCwgcC5zcHJpdGUueSAtIDIyKTtcblxuICAgICAgaWYgKHRoaXMuY2FycmllZENvdW50IDwgMyAmJiBNYXRoLmh5cG90KHAuc3ByaXRlLnggLSB0aGlzLnB4LCBwLnNwcml0ZS55IC0gMjAgLSAodGhpcy5weSAtIDM0KSkgPCA1Nikge1xuICAgICAgICB0aGlzLmNhcnJpZWRDb3VudCArPSAxO1xuICAgICAgICBnYW1lQXVkaW8ucGxheVNmeCgncGlja3VwJyk7XG4gICAgICAgIHRoaXMuc3Bhd25CdXJzdChwLnNwcml0ZS54LCBwLnNwcml0ZS55IC0gMjQsIDB4OGRmZjcwLCA4KTtcbiAgICAgICAgdGhpcy5zcGF3bkZsb2F0aW5nVGV4dChwLnNwcml0ZS54LCBwLnNwcml0ZS55IC0gNTIsICdcdTAwQTFQbGFudGEgbWVkaWNpbmFsIScsICcjYThmZmI4Jyk7XG4gICAgICAgIHAuc3ByaXRlLmRlc3Ryb3koKTtcbiAgICAgICAgcC5oYWxvLmRlc3Ryb3koKTtcbiAgICAgICAgdGhpcy5waWNrdXBzLnNwbGljZShpLCAxKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBEZWxpdmVyIGhlcmJzIHRvIERvXHUwMEYxYSBNZXJjZWRlcyBjYW1wIG9uIHRoZSBsZWZ0XG4gICAgaWYgKHRoaXMuY2FycmllZENvdW50ID4gMCAmJiB0aGlzLnB4IDw9IDE3NSkge1xuICAgICAgY29uc3QgZGVsaXZlcmVkID0gdGhpcy5jYXJyaWVkQ291bnQ7XG4gICAgICB0aGlzLmNhcnJpZWRDb3VudCA9IDA7XG4gICAgICB0aGlzLnByb2dyZXNzICs9IGRlbGl2ZXJlZDtcbiAgICAgIGNhbXBhaWduLnJlc291cmNlcy52aWRhID0gY2xhbXBSZXNvdXJjZShjYW1wYWlnbi5yZXNvdXJjZXMudmlkYSArIGRlbGl2ZXJlZCAqIDYpO1xuICAgICAgY2FtcGFpZ24uc2NvcmUgKz0gZGVsaXZlcmVkICogNTA7XG4gICAgICB0aGlzLmh1ZC5yZWZyZXNoVmFsdWVzKCk7XG4gICAgICBnYW1lQXVkaW8ucGxheVNmeCgnYnVpbGQnKTtcbiAgICAgIHRoaXMuc3Bhd25CdXJzdCgxMTAsIHRoaXMuZ3JvdW5kWSAtIDQwLCAweDhkZmY3MCwgMTIpO1xuICAgICAgdGhpcy5zcGF3bkZsb2F0aW5nVGV4dCgxMjAsIHRoaXMuZ3JvdW5kWSAtIDg0LCBgKyR7ZGVsaXZlcmVkfSBDdXJhY2lcdTAwRjNuYCwgJyM4ZWZmYTQnKTtcblxuICAgICAgaWYgKHRoaXMucHJvZ3Jlc3MgPj0gdGhpcy50YXJnZXRQcm9ncmVzcykge1xuICAgICAgICB0aGlzLmNvbXBsZXRlTGV2ZWwoKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZVdlYXRoZXIoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMud2VhdGhlckdmeC5jbGVhcigpO1xuICAgIGNvbnN0IHcgPSB0aGlzLnNjYWxlLndpZHRoO1xuICAgIGNvbnN0IGggPSB0aGlzLnNjYWxlLmhlaWdodDtcblxuICAgIGlmICh0aGlzLmxldmVsSWQgPT09IDEpIHtcbiAgICAgIC8vIERyaWZ0aW5nIG1vdW50YWluIG1pc3RcbiAgICAgIHRoaXMud2VhdGhlckdmeC5maWxsU3R5bGUoMHhmZmZmZmYsIDAuMTIpO1xuICAgICAgZm9yIChjb25zdCBkIG9mIHRoaXMud2VhdGhlckRyb3BzKSB7XG4gICAgICAgIGQueCAtPSBkLnNwZWVkICogZHQ7XG4gICAgICAgIGlmIChkLnggKyBkLmxlbiA8IDApIHtcbiAgICAgICAgICBkLnggPSB3ICsgNDA7XG4gICAgICAgICAgZC55ID0gNzAgKyBNYXRoLnJhbmRvbSgpICogKGggLSAxNDApO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMud2VhdGhlckdmeC5maWxsRWxsaXBzZShkLngsIGQueSwgZC5sZW4sIDI0KTtcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKHRoaXMubGV2ZWxJZCA9PT0gMiB8fCB0aGlzLmxldmVsSWQgPT09IDMpIHtcbiAgICAgIGNvbnN0IGFscGhhID0gdGhpcy5sZXZlbElkID09PSAzID8gMC40NSA6IDAuMjI7XG4gICAgICB0aGlzLndlYXRoZXJHZngubGluZVN0eWxlKHRoaXMubGV2ZWxJZCA9PT0gMyA/IDIgOiAxLjUsIDB4YzhlOGZmLCBhbHBoYSk7XG4gICAgICBmb3IgKGNvbnN0IGQgb2YgdGhpcy53ZWF0aGVyRHJvcHMpIHtcbiAgICAgICAgZC54IC09ICh0aGlzLmxldmVsSWQgPT09IDMgPyAxNjAgOiA1MCkgKiBkdDtcbiAgICAgICAgZC55ICs9IGQuc3BlZWQgKiBkdDtcbiAgICAgICAgaWYgKGQueSA+IGgpIHtcbiAgICAgICAgICBkLnkgPSAtMjA7XG4gICAgICAgICAgZC54ID0gTWF0aC5yYW5kb20oKSAqICh3ICsgMTgwKTtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLndlYXRoZXJHZngubGluZUJldHdlZW4oZC54LCBkLnksIGQueCAtICh0aGlzLmxldmVsSWQgPT09IDMgPyA4IDogMiksIGQueSArIGQubGVuKTtcbiAgICAgIH1cblxuICAgICAgaWYgKHRoaXMubGV2ZWxJZCA9PT0gMykge1xuICAgICAgICBpZiAoTWF0aC5yYW5kb20oKSA8IDAuMDA0KSB0aGlzLmxpZ2h0bmluZ0FscGhhID0gMC4yODtcbiAgICAgICAgaWYgKHRoaXMubGlnaHRuaW5nQWxwaGEgPiAwKSB7XG4gICAgICAgICAgdGhpcy53ZWF0aGVyR2Z4LmZpbGxTdHlsZSgweGU4ZjRmZiwgdGhpcy5saWdodG5pbmdBbHBoYSk7XG4gICAgICAgICAgdGhpcy53ZWF0aGVyR2Z4LmZpbGxSZWN0KDAsIDAsIHcsIGgpO1xuICAgICAgICAgIHRoaXMubGlnaHRuaW5nQWxwaGEgPSBNYXRoLm1heCgwLCB0aGlzLmxpZ2h0bmluZ0FscGhhIC0gZHQgKiAxLjQpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBsYXlvdXRMZXZlbDNCYWNrZ3JvdW5kKHc6IG51bWJlciwgaDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgcGFyYWxsYXggPSAwLjM1O1xuICAgIGNvbnN0IHNwYW5XID0gdyArIHBhcmFsbGF4ICogTWF0aC5tYXgoMCwgdGhpcy53b3JsZFcgLSB3KTtcbiAgICBjb25zdCBiZ1NjYWxlID0gTWF0aC5tYXgoc3BhblcgLyAyMDQ4LCBoIC8gMTAyNCk7XG4gICAgdGhpcy5iZ0ltYWdlXG4gICAgICAuc2V0UG9zaXRpb24oc3BhblcgLyAyLCBoIC8gMilcbiAgICAgIC5zZXRTY2FsZShiZ1NjYWxlKVxuICAgICAgLnNldFNjcm9sbEZhY3RvcihwYXJhbGxheCwgMSk7XG4gIH1cblxuICBwcml2YXRlIGluaXRMZXZlbDNXYXRlcmZhbGwoKTogdm9pZCB7XG4gICAgdGhpcy53YXRlcmZhbGxTdHJlYWtzID0gW107XG4gICAgdGhpcy53YXRlcmZhbGxNaXN0ID0gW107XG4gICAgdGhpcy53YXRlcmZhbGxSaXBwbGVzID0gW107XG5cbiAgICBjb25zdCBwYWxldHRlID0gWzB4ZmZmZmZmLCAweGU0ZmJmZiwgMHhiOGYwZmEsIDB4OGFkY2YwXTtcbiAgICAvLyAyMiBmYWxsaW5nIHdhdGVyIHN0cmVha3Mgb24gdGhlIGxlZnQgcGx1bWUsIDIyIG9uIHRoZSByaWdodCBwbHVtZVxuICAgIGZvciAoY29uc3Qgc2lkZSBvZiBbJ2xlZnQnLCAncmlnaHQnXSBhcyBjb25zdCkge1xuICAgICAgY29uc3QgY291bnQgPSAyMjtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY291bnQ7IGkrKykge1xuICAgICAgICBjb25zdCBsYW5lID0gKGkgKyAwLjUpIC8gY291bnQ7XG4gICAgICAgIHRoaXMud2F0ZXJmYWxsU3RyZWFrcy5wdXNoKHtcbiAgICAgICAgICBzaWRlLFxuICAgICAgICAgIGxhbmUsXG4gICAgICAgICAgdDogTWF0aC5yYW5kb20oKSxcbiAgICAgICAgICBzcGVlZDogMC43MiArIE1hdGgucmFuZG9tKCkgKiAwLjQ4LFxuICAgICAgICAgIGxlbjogMC4wNzUgKyBNYXRoLnJhbmRvbSgpICogMC4wODUsXG4gICAgICAgICAgd2lkdGg6IE1hdGgucmFuZG9tKCkgPCAwLjM1ID8gNSA6IDMsXG4gICAgICAgICAgY29sb3I6IHBhbGV0dGVbTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogcGFsZXR0ZS5sZW5ndGgpXSxcbiAgICAgICAgICBhbHBoYTogMC40MiArIE1hdGgucmFuZG9tKCkgKiAwLjM2LFxuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBTcGxhc2ggZHJvcGxldHMgJiByaXNpbmcgbWlzdCBwdWZmcyBhbG9uZyB0aGUgYmFzZSBvZiB0aGUgY2FzY2FkZVxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMzQ7IGkrKykge1xuICAgICAgY29uc3QgaXNNaXN0ID0gaSAlIDMgPT09IDA7XG4gICAgICBjb25zdCB1ID0gMC4zMjUgKyBNYXRoLnJhbmRvbSgpICogMC4zNDU7XG4gICAgICBjb25zdCBtYXhMaWZlID0gaXNNaXN0ID8gMC45ICsgTWF0aC5yYW5kb20oKSAqIDAuNyA6IDAuNDUgKyBNYXRoLnJhbmRvbSgpICogMC40O1xuICAgICAgdGhpcy53YXRlcmZhbGxNaXN0LnB1c2goe1xuICAgICAgICB1LFxuICAgICAgICB2OiAwLjc0ICsgTWF0aC5yYW5kb20oKSAqIDAuMDMsXG4gICAgICAgIHZ1OiAodSAtIDAuNSkgKiAoaXNNaXN0ID8gMC4wNDUgOiAwLjA3NSkgKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAwLjAyNSxcbiAgICAgICAgdnY6IGlzTWlzdCA/IC0oMC4wNDUgKyBNYXRoLnJhbmRvbSgpICogMC4wNCkgOiAtKDAuMDk1ICsgTWF0aC5yYW5kb20oKSAqIDAuMDc1KSxcbiAgICAgICAgbGlmZTogTWF0aC5yYW5kb20oKSAqIG1heExpZmUsXG4gICAgICAgIG1heExpZmUsXG4gICAgICAgIHNpemU6IGlzTWlzdCA/IDYgKyBNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiA2KSA6IDMgKyBNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiAzKSxcbiAgICAgICAga2luZDogaXNNaXN0ID8gJ21pc3QnIDogJ3NwbGFzaCcsXG4gICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyBTdWJ0bGUgZXhwYW5kaW5nIHdoaXRld2F0ZXIgcmlwcGxlcyBpbiB0aGUgcG9vbCBqdXN0IGJlbG93IHRoZSB3YXRlcmZhbGxcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDEwOyBpKyspIHtcbiAgICAgIHRoaXMud2F0ZXJmYWxsUmlwcGxlcy5wdXNoKHtcbiAgICAgICAgdTogMC4zNCArIChpIC8gOSkgKiAwLjMyICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMC4wMixcbiAgICAgICAgdjogMC43NjggKyBNYXRoLnJhbmRvbSgpICogMC4wNCxcbiAgICAgICAgcGhhc2U6IE1hdGgucmFuZG9tKCkgKiBNYXRoLlBJICogMixcbiAgICAgICAgc3BlZWQ6IDIuMiArIE1hdGgucmFuZG9tKCkgKiAxLjQsXG4gICAgICAgIHdpZHRoOiAxNCArIE1hdGgucmFuZG9tKCkgKiAyMCxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZ2V0V2F0ZXJmYWxsUGx1bWVVKHNpZGU6ICdsZWZ0JyB8ICdyaWdodCcsIGxhbmU6IG51bWJlciwgdDogbnVtYmVyKTogbnVtYmVyIHtcbiAgICBjb25zdCBjdXJ2ZSA9IE1hdGgucG93KE1hdGgubWF4KDAsIE1hdGgubWluKDEsIHQpKSwgMS4xNSk7XG4gICAgaWYgKHNpZGUgPT09ICdsZWZ0Jykge1xuICAgICAgY29uc3Qgb3V0ZXIgPSAwLjQzNiAtIDAuMTA2ICogY3VydmU7XG4gICAgICBjb25zdCBpbm5lciA9IDAuNDg2IC0gMC4wMDggKiBNYXRoLnNpbih0ICogTWF0aC5QSSkgKyAwLjAwNCAqIHQ7XG4gICAgICByZXR1cm4gb3V0ZXIgKyAoaW5uZXIgLSBvdXRlcikgKiBsYW5lO1xuICAgIH1cbiAgICBjb25zdCBpbm5lciA9IDAuNTE4ICsgMC4wMTIgKiBNYXRoLnNpbih0ICogTWF0aC5QSSkgKyAwLjAwNSAqIHQ7XG4gICAgY29uc3Qgb3V0ZXIgPSAwLjU2MiArIDAuMTAwICogY3VydmU7XG4gICAgcmV0dXJuIGlubmVyICsgKG91dGVyIC0gaW5uZXIpICogbGFuZTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlTGV2ZWwzV2F0ZXJmYWxsKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBnZnggPSB0aGlzLndhdGVyZmFsbEdmeDtcbiAgICBpZiAoIWdmeCB8fCAhdGhpcy5iZ0ltYWdlKSByZXR1cm47XG5cbiAgICBnZnguY2xlYXIoKTtcblxuICAgIGNvbnN0IGJnVyA9IHRoaXMuYmdJbWFnZS5kaXNwbGF5V2lkdGg7XG4gICAgY29uc3QgYmdIID0gdGhpcy5iZ0ltYWdlLmRpc3BsYXlIZWlnaHQ7XG4gICAgY29uc3QgYmdMZWZ0ID0gdGhpcy5iZ0ltYWdlLnggLSBiZ1cgLyAyO1xuICAgIGNvbnN0IGJnVG9wID0gdGhpcy5iZ0ltYWdlLnkgLSBiZ0ggLyAyO1xuICAgIGNvbnN0IHB4U2NhbGUgPSBNYXRoLm1heCgwLjc1LCBiZ0ggLyA3MjApO1xuXG4gICAgY29uc3QgdlRvcCA9IDAuMzk0O1xuICAgIGNvbnN0IHZCb3QgPSAwLjc1NjtcbiAgICBjb25zdCB2U3BhbiA9IHZCb3QgLSB2VG9wO1xuICAgIGNvbnN0IHd4ID0gKHU6IG51bWJlcikgPT4gTWF0aC5yb3VuZChiZ0xlZnQgKyB1ICogYmdXKTtcbiAgICBjb25zdCB3eSA9ICh2OiBudW1iZXIpID0+IE1hdGgucm91bmQoYmdUb3AgKyB2ICogYmdIKTtcblxuICAgIC8vIDEuIFR1bWJsaW5nIGNyZXN0IHNoaW1tZXIgYWxvbmcgdG9wIGxpcCBvZiBib3RoIHBsdW1lc1xuICAgIGNvbnN0IGNyZXN0UHVsc2UgPSAwLjUgKyAwLjUgKiBNYXRoLnNpbih0aGlzLmFuaW1UaW1lciAqIDcuNSk7XG4gICAgZ2Z4LmZpbGxTdHlsZSgweGZmZmZmZiwgMC4zNSArIGNyZXN0UHVsc2UgKiAwLjI1KTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDY7IGkrKykge1xuICAgICAgY29uc3QgdUwgPSAwLjQzOCArIChpIC8gNSkgKiAwLjA0NjtcbiAgICAgIGNvbnN0IHVSID0gMC41MTggKyAoaSAvIDUpICogMC4wNDQ7XG4gICAgICBjb25zdCBib2JMID0gTWF0aC5zaW4odGhpcy5hbmltVGltZXIgKiA5ICsgaSAqIDEuMykgKiAwLjAwNDtcbiAgICAgIGNvbnN0IGJvYlIgPSBNYXRoLmNvcyh0aGlzLmFuaW1UaW1lciAqIDguNSArIGkgKiAxLjEpICogMC4wMDQ7XG4gICAgICBjb25zdCBzeiA9IE1hdGgucm91bmQoNCAqIHB4U2NhbGUpO1xuICAgICAgZ2Z4LmZpbGxSZWN0KHd4KHVMKSwgd3kodlRvcCArIGJvYkwpLCBzeiAqIDIsIHN6KTtcbiAgICAgIGdmeC5maWxsUmVjdCh3eCh1UiksIHd5KHZUb3AgKyBib2JSKSwgc3ogKiAyLCBzeik7XG4gICAgfVxuXG4gICAgLy8gMi4gQW5pbWF0ZWQgZmFsbGluZyB3aGl0ZXdhdGVyIHN0cmVha3MgZm9sbG93aW5nIHRoZSBjdXJ2ZWQgcm9ja3kgY2xpZmYgZmFjZVxuICAgIGZvciAoY29uc3QgcyBvZiB0aGlzLndhdGVyZmFsbFN0cmVha3MpIHtcbiAgICAgIC8vIEdlbnRsZSBncmF2aXR5IGFjY2VsZXJhdGlvbiBhcyB3YXRlciBwbHVuZ2VzIGRvd253YXJkXG4gICAgICBzLnQgKz0gcy5zcGVlZCAqICgwLjcyICsgMC41OCAqIHMudCkgKiBkdDtcbiAgICAgIGlmIChzLnQgPj0gMSkge1xuICAgICAgICBzLnQgLT0gMTtcbiAgICAgICAgcy5sYW5lID0gTWF0aC5tYXgoMC4wNCwgTWF0aC5taW4oMC45Niwgcy5sYW5lICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMC4wOCkpO1xuICAgICAgfVxuXG4gICAgICBjb25zdCBzZWdzID0gNDtcbiAgICAgIGNvbnN0IHNlZ0R0ID0gcy5sZW4gLyBzZWdzO1xuICAgICAgY29uc3Qgd1B4ID0gTWF0aC5tYXgoMiwgTWF0aC5yb3VuZChzLndpZHRoICogcHhTY2FsZSkpO1xuICAgICAgZm9yIChsZXQgayA9IDA7IGsgPCBzZWdzOyBrKyspIHtcbiAgICAgICAgY29uc3QgdDAgPSBzLnQgLSBrICogc2VnRHQ7XG4gICAgICAgIGNvbnN0IHQxID0gcy50IC0gKGsgKyAxKSAqIHNlZ0R0O1xuICAgICAgICBpZiAodDAgPD0gMCB8fCB0MSA+PSAxKSBjb250aW51ZTtcbiAgICAgICAgY29uc3QgdGMwID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMSwgdDApKTtcbiAgICAgICAgY29uc3QgdGMxID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMSwgdDEpKTtcbiAgICAgICAgY29uc3QgdE1pZCA9ICh0YzAgKyB0YzEpICogMC41O1xuICAgICAgICBjb25zdCB1ID0gdGhpcy5nZXRXYXRlcmZhbGxQbHVtZVUocy5zaWRlLCBzLmxhbmUsIHRNaWQpO1xuICAgICAgICBjb25zdCB5MCA9IHd5KHZUb3AgKyB0YzEgKiB2U3Bhbik7XG4gICAgICAgIGNvbnN0IHkxID0gd3kodlRvcCArIHRjMCAqIHZTcGFuKTtcbiAgICAgICAgY29uc3QgaFB4ID0gTWF0aC5tYXgoMiwgeTEgLSB5MCk7XG5cbiAgICAgICAgLy8gU29mdCBmYWRlLWluIGF0IGNyZXN0IGFuZCBicmlnaHQgd2hpdGV3YXRlciBnbG93IG5lYXIgaW1wYWN0IGJhc2VcbiAgICAgICAgY29uc3QgZWRnZUZhZGUgPSBNYXRoLm1pbigxLCB0YzAgKiA0LjUpICogTWF0aC5taW4oMSwgKDEgLSB0YzEpICogNS4wICsgMC4yNSk7XG4gICAgICAgIGNvbnN0IHRhaWxGYWRlID0gMSAtIChrIC8gc2VncykgKiAwLjQ1O1xuICAgICAgICBjb25zdCBhID0gTWF0aC5taW4oMC44Miwgcy5hbHBoYSAqIGVkZ2VGYWRlICogdGFpbEZhZGUpO1xuXG4gICAgICAgIGdmeC5maWxsU3R5bGUocy5jb2xvciwgYSk7XG4gICAgICAgIGdmeC5maWxsUmVjdCh3eCh1KSAtIE1hdGguZmxvb3Iod1B4IC8gMiksIHkwLCB3UHgsIGhQeCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gMy4gUHVsc2luZyBjaHVybmluZyBmb2FtIGJhbmQgYXQgdGhlIGJhc2Ugd2hlcmUgdGhlIGNhc2NhZGUgaGl0cyB0aGUgUlx1MDBFRG8gRG9ybWlsXHUwMEYzblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMTg7IGkrKykge1xuICAgICAgY29uc3QgdSA9IDAuMzI2ICsgKGkgLyAxNykgKiAwLjM0NDtcbiAgICAgIGNvbnN0IHdhdmUgPSBNYXRoLnNpbih0aGlzLmFuaW1UaW1lciAqIDYuNSArIGkgKiAxLjE1KTtcbiAgICAgIGNvbnN0IGZvYW1XID0gTWF0aC5yb3VuZCgoMTAgKyAod2F2ZSAqIDAuNSArIDAuNSkgKiAxMCkgKiBweFNjYWxlKTtcbiAgICAgIGNvbnN0IGZvYW1IID0gTWF0aC5yb3VuZCgoNSArIChNYXRoLmNvcyh0aGlzLmFuaW1UaW1lciAqIDUuMiArIGkpICogMC41ICsgMC41KSAqIDUpICogcHhTY2FsZSk7XG4gICAgICBjb25zdCB2T2ZmID0gMC43NDYgKyBNYXRoLnNpbih0aGlzLmFuaW1UaW1lciAqIDQuOCArIGkgKiAwLjkpICogMC4wMDg7XG4gICAgICBnZnguZmlsbFN0eWxlKGkgJSAyID09PSAwID8gMHhmZmZmZmYgOiAweGRiZmFmZiwgMC4zOCArICh3YXZlICogMC41ICsgMC41KSAqIDAuMjYpO1xuICAgICAgZ2Z4LmZpbGxSZWN0KHd4KHUpIC0gTWF0aC5mbG9vcihmb2FtVyAvIDIpLCB3eSh2T2ZmKSAtIE1hdGguZmxvb3IoZm9hbUggLyAyKSwgZm9hbVcsIGZvYW1IKTtcbiAgICB9XG5cbiAgICAvLyA0LiBCb3VuY2luZyBzcGxhc2ggZHJvcGxldHMgJiByaXNpbmcgcGl4ZWwgbWlzdCBhdCB0aGUgd2F0ZXJmYWxsIGJhc2VcbiAgICBmb3IgKGNvbnN0IG0gb2YgdGhpcy53YXRlcmZhbGxNaXN0KSB7XG4gICAgICBtLmxpZmUgKz0gZHQ7XG4gICAgICBpZiAobS5saWZlID49IG0ubWF4TGlmZSkge1xuICAgICAgICBtLmxpZmUgPSAwO1xuICAgICAgICBtLnUgPSAwLjMyNSArIE1hdGgucmFuZG9tKCkgKiAwLjM0NTtcbiAgICAgICAgbS52ID0gMC43NDIgKyBNYXRoLnJhbmRvbSgpICogMC4wMjQ7XG4gICAgICAgIGlmIChtLmtpbmQgPT09ICdtaXN0Jykge1xuICAgICAgICAgIG0udnUgPSAobS51IC0gMC41KSAqIDAuMDUgKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAwLjAyNTtcbiAgICAgICAgICBtLnZ2ID0gLSgwLjA0MiArIE1hdGgucmFuZG9tKCkgKiAwLjA0Mik7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgbS52dSA9IChtLnUgLSAwLjUpICogMC4wOCArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDAuMDM1O1xuICAgICAgICAgIG0udnYgPSAtKDAuMTA1ICsgTWF0aC5yYW5kb20oKSAqIDAuMDc1KTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIHtcbiAgICAgICAgbS51ICs9IG0udnUgKiBkdDtcbiAgICAgICAgbS52ICs9IG0udnYgKiBkdDtcbiAgICAgICAgaWYgKG0ua2luZCA9PT0gJ3NwbGFzaCcpIHtcbiAgICAgICAgICBtLnZ2ICs9IDAuMzIgKiBkdDsgLy8gZ3Jhdml0eSBhcmMgYmFjayBpbnRvIHRoZSByaXZlclxuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIG0udnYgKj0gTWF0aC5tYXgoMCwgMSAtIDEuMSAqIGR0KTtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICBjb25zdCBub3JtTGlmZSA9IG0ubGlmZSAvIG0ubWF4TGlmZTtcbiAgICAgIGNvbnN0IGZhZGUgPSBub3JtTGlmZSA8IDAuMiA/IG5vcm1MaWZlIC8gMC4yIDogMSAtIChub3JtTGlmZSAtIDAuMikgLyAwLjg7XG4gICAgICBjb25zdCBzeiA9IE1hdGgubWF4KDIsIE1hdGgucm91bmQobS5zaXplICogcHhTY2FsZSAqIChtLmtpbmQgPT09ICdtaXN0JyA/IDAuODUgKyBub3JtTGlmZSAqIDAuNjUgOiAxKSkpO1xuICAgICAgY29uc3QgYWxwaGEgPSAobS5raW5kID09PSAnbWlzdCcgPyAwLjMwIDogMC42OCkgKiBNYXRoLm1heCgwLCBmYWRlKTtcbiAgICAgIGdmeC5maWxsU3R5bGUobS5raW5kID09PSAnbWlzdCcgPyAweGU4ZmJmZiA6IDB4ZmZmZmZmLCBhbHBoYSk7XG4gICAgICBnZnguZmlsbFJlY3Qod3gobS51KSAtIE1hdGguZmxvb3Ioc3ogLyAyKSwgd3kobS52KSAtIE1hdGguZmxvb3Ioc3ogLyAyKSwgc3osIHN6KTtcbiAgICB9XG5cbiAgICAvLyA1LiBFeHBhbmRpbmcgaG9yaXpvbnRhbCByaXBwbGVzIGluIHRoZSBlbWVyYWxkIHBvb2wgYmVsb3cgdGhlIHdhdGVyZmFsbFxuICAgIGZvciAoY29uc3QgciBvZiB0aGlzLndhdGVyZmFsbFJpcHBsZXMpIHtcbiAgICAgIGNvbnN0IGN5Y2xlID0gKCh0aGlzLmFuaW1UaW1lciAqIHIuc3BlZWQgKyByLnBoYXNlKSAlIChNYXRoLlBJICogMikpIC8gKE1hdGguUEkgKiAyKTtcbiAgICAgIGNvbnN0IHJ3ID0gTWF0aC5yb3VuZChyLndpZHRoICogKDAuNjUgKyBjeWNsZSAqIDAuODUpICogcHhTY2FsZSk7XG4gICAgICBjb25zdCByaCA9IE1hdGgubWF4KDIsIE1hdGgucm91bmQoMi41ICogcHhTY2FsZSkpO1xuICAgICAgY29uc3QgYSA9IE1hdGguc2luKGN5Y2xlICogTWF0aC5QSSkgKiAwLjQyO1xuICAgICAgZ2Z4LmZpbGxTdHlsZSgweGM4ZjZmZiwgYSk7XG4gICAgICBnZnguZmlsbFJlY3Qod3goci51KSAtIE1hdGguZmxvb3IocncgLyAyKSwgd3koci52ICsgY3ljbGUgKiAwLjAxNSksIHJ3LCByaCk7XG4gICAgfVxuICB9XG59XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IHsgY2FtcGFpZ24sIHJlc2V0Q2FtcGFpZ24gfSBmcm9tICcuLi90eXBlcyc7XG5pbXBvcnQgeyBnYW1lQXVkaW8gfSBmcm9tICcuLi9hdWRpbyc7XG5cbmV4cG9ydCBjbGFzcyBTYW5MdWlzRmluYWxlU2NlbmUgZXh0ZW5kcyBQaGFzZXIuU2NlbmUge1xuICBwcml2YXRlIGJnITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIGNhcmQhOiBQaGFzZXIuR2FtZU9iamVjdHMuQ29udGFpbmVyO1xuICBwcml2YXRlIGNhc3RTcHJpdGVzOiBBcnJheTx7IHNwOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7IGJhc2VZOiBudW1iZXI7IHBoYXNlOiBudW1iZXIgfT4gPSBbXTtcbiAgcHJpdmF0ZSBjb25mZXR0aTogQXJyYXk8eyByZWN0OiBQaGFzZXIuR2FtZU9iamVjdHMuUmVjdGFuZ2xlOyB2eDogbnVtYmVyOyB2eTogbnVtYmVyOyByb3Q6IG51bWJlciB9PiA9IFtdO1xuICBwcml2YXRlIGFuaW1UaW1lciA9IDA7XG4gIHByaXZhdGUgb25SZXNpemVCb3VuZD86ICgpID0+IHZvaWQ7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgc3VwZXIoJ1Nhbkx1aXNGaW5hbGVTY2VuZScpO1xuICB9XG5cbiAgaW5pdCgpOiB2b2lkIHtcbiAgICB0aGlzLmNhc3RTcHJpdGVzID0gW107XG4gICAgdGhpcy5jb25mZXR0aSA9IFtdO1xuICAgIHRoaXMuYW5pbVRpbWVyID0gMDtcbiAgfVxuXG4gIGNyZWF0ZSgpOiB2b2lkIHtcbiAgICBpZiAod2luZG93LmdhbWUpIHtcbiAgICAgIHdpbmRvdy5nYW1lLnN0YXRlLnNjcmVlbiA9ICd2aWN0b3J5JztcbiAgICAgIHdpbmRvdy5nYW1lLnN0YXRlLmxldmVsID0gNjtcbiAgICAgIHdpbmRvdy5nYW1lLnN0YXRlLnNjb3JlID0gY2FtcGFpZ24uc2NvcmU7XG4gICAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5saXZlcyA9IGNhbXBhaWduLnJlc291cmNlcy52aWRhO1xuICAgIH1cblxuICAgIGdhbWVBdWRpby5wbGF5U2Z4KCd2aWN0b3J5Jyk7XG5cbiAgICBjb25zdCB3ID0gdGhpcy5zY2FsZS53aWR0aDtcbiAgICBjb25zdCBoID0gdGhpcy5zY2FsZS5oZWlnaHQ7XG5cbiAgICAvLyBTdW5ueSBjZWxlYnJhdG9yeSBjb2xvbmlhbCBwbGF6YSBvZiBTYW4gTHVpc1xuICAgIHRoaXMuYmcgPSB0aGlzLmFkZC5pbWFnZSh3IC8gMiwgaCAvIDIsICdiZ19zYW5fbHVpc19wbGF6YScpLnNldE9yaWdpbigwLjUpO1xuXG4gICAgLy8gR2F0aGVyIGFsbCA1IGNoYXJhY3RlcnMgY2VsZWJyYXRpbmcgaW4gdGhlIHBsYXphIGluIGZyb250IG9mIHRoZSBjaHVyY2hcbiAgICBjb25zdCBncm91bmRZID0gaCAqIDAuOTQ7XG4gICAgY29uc3QgY2FzdERlZnMgPSBbXG4gICAgICB7IGtleTogJ2pvYXF1aW5faWRsZScsIHhPZmY6IC0yMjAgfSxcbiAgICAgIHsga2V5OiAnbWVyY2VkZXNfaWRsZScsIHhPZmY6IC0xMTUgfSxcbiAgICAgIHsga2V5OiAnY2xlbWVudGVfd2F2ZScsIHhPZmY6IDAgfSxcbiAgICAgIHsga2V5OiAncGVkcm9faWRsZScsIHhPZmY6IDExNSB9LFxuICAgICAgeyBrZXk6ICdtYXRlb19pZGxlJywgeE9mZjogMjI1IH0sXG4gICAgXTtcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY2FzdERlZnMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IGQgPSBjYXN0RGVmc1tpXTtcbiAgICAgIGNvbnN0IHNwID0gdGhpcy5hZGQuaW1hZ2UodyAvIDIgKyBkLnhPZmYsIGdyb3VuZFksIGQua2V5KS5zZXRPcmlnaW4oMC41LCAxKS5zZXREZXB0aCgyMCk7XG4gICAgICB0aGlzLmNhc3RTcHJpdGVzLnB1c2goeyBzcCwgYmFzZVk6IGdyb3VuZFksIHBoYXNlOiBpICogMC45IH0pO1xuICAgIH1cblxuICAgIC8vIEZlc3RpdmUgY29uZmV0dGkgcGV0YWxzXG4gICAgY29uc3QgY29sb3JzID0gWzB4ZmZkNzZhLCAweDViZTM3ZCwgMHhmZjcwNWMsIDB4NzBjN2ZmLCAweGZmZjVkNl07XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA0ODsgaSsrKSB7XG4gICAgICBjb25zdCByZWN0ID0gdGhpcy5hZGQucmVjdGFuZ2xlKFxuICAgICAgICBNYXRoLnJhbmRvbSgpICogdyxcbiAgICAgICAgTWF0aC5yYW5kb20oKSAqIGgsXG4gICAgICAgIDgsXG4gICAgICAgIDgsXG4gICAgICAgIGNvbG9yc1tpICUgY29sb3JzLmxlbmd0aF1cbiAgICAgICkuc2V0RGVwdGgoMzUpO1xuICAgICAgdGhpcy5jb25mZXR0aS5wdXNoKHtcbiAgICAgICAgcmVjdCxcbiAgICAgICAgdng6IC0yNSArIE1hdGgucmFuZG9tKCkgKiA1MCxcbiAgICAgICAgdnk6IDU1ICsgTWF0aC5yYW5kb20oKSAqIDY1LFxuICAgICAgICByb3Q6IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDYsXG4gICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyBDb21wYWN0IGNlbGVicmF0b3J5IHBhcmNobWVudCBjYXJkIHBvc2l0aW9uZWQgY2xlYXIgb2YgdGhlIGNlbnRyYWwgY2h1cmNoXG4gICAgdGhpcy5jYXJkID0gdGhpcy5hZGQuY29udGFpbmVyKHcgLSAxOTYsIDE2Nikuc2V0RGVwdGgoNDApO1xuICAgIGNvbnN0IHBhbmVsID0gdGhpcy5hZGQuZ3JhcGhpY3MoKTtcbiAgICBwYW5lbC5maWxsU3R5bGUoMHgyYTFhMGUsIDAuOSk7XG4gICAgcGFuZWwuZmlsbFJvdW5kZWRSZWN0KC0xNzYsIC0xNDgsIDM1MiwgMjk2LCAxNCk7XG4gICAgcGFuZWwubGluZVN0eWxlKDMuNSwgMHhmZmQ3NmEsIDEpO1xuICAgIHBhbmVsLnN0cm9rZVJvdW5kZWRSZWN0KC0xNzYsIC0xNDgsIDM1MiwgMjk2LCAxNCk7XG5cbiAgICBjb25zdCB0aXRsZSA9IHRoaXMuYWRkLnRleHQoMCwgLTEwOCwgJ1x1MDBBMUZVTkRBQ0lcdTAwRDNOIERFXFxuQ00uIFNBTiBMVUlTIScsIHtcbiAgICAgIGZvbnRGYW1pbHk6ICdTcGVjdHJhbCwgR2VvcmdpYSwgc2VyaWYnLFxuICAgICAgZm9udFNpemU6ICcyM3B4JyxcbiAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgY29sb3I6ICcjZmZkZjhjJyxcbiAgICAgIHN0cm9rZTogJyMxYTBmMDYnLFxuICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA0LFxuICAgICAgYWxpZ246ICdjZW50ZXInLFxuICAgICAgbGluZVNwYWNpbmc6IDIsXG4gICAgfSkuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICBjb25zdCBzdWIgPSB0aGlzLmFkZC50ZXh0KDAsIC01NiwgJ1NhbiBMdWlzLCBBbnRpb3F1aWEgXHUwMEI3IDE4NzUtMTg4MicsIHtcbiAgICAgIGZvbnRGYW1pbHk6ICdTaWxrc2NyZWVuLCBtb25vc3BhY2UnLFxuICAgICAgZm9udFNpemU6ICcxMHB4JyxcbiAgICAgIGNvbG9yOiAnI2E4ZmZiOCcsXG4gICAgfSkuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICBjb25zdCBtc2cgPSB0aGlzLmFkZC50ZXh0KFxuICAgICAgMCxcbiAgICAgIC0xMCxcbiAgICAgIGBcdTAwQTFDb21wbGV0YXN0ZSBsb3MgNSBoaXRvcyBoaXN0XHUwMEYzcmljb3MhXFxuXHUwMEMxbmltbzogJHtjYW1wYWlnbi5yZXNvdXJjZXMudmlkYX0lIFx1MDBCNyBDb21pZGE6ICR7Y2FtcGFpZ24ucmVzb3VyY2VzLmNvbWlkYX0lXFxuSGVycmFtaWVudGFzOiAke2NhbXBhaWduLnJlc291cmNlcy5oZXJyYW1pZW50YXN9JSBcdTAwQjcgUHVudG9zOiAke2NhbXBhaWduLnNjb3JlfWAsXG4gICAgICB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdWYXJlbGFSb3VuZCwgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMTNweCcsXG4gICAgICAgIGNvbG9yOiAnI2Y1ZThkMCcsXG4gICAgICAgIGFsaWduOiAnY2VudGVyJyxcbiAgICAgICAgbGluZVNwYWNpbmc6IDUsXG4gICAgICB9XG4gICAgKS5zZXRPcmlnaW4oMC41KTtcblxuICAgIGNvbnN0IGNyZWRpdCA9IHRoaXMuYWRkLnRleHQoMCwgNTAsICdDcmVhZG8gcG9yIEpvaG4gQ2hhcmNvcycsIHtcbiAgICAgIGZvbnRGYW1pbHk6ICdTaWxrc2NyZWVuLCBtb25vc3BhY2UnLFxuICAgICAgZm9udFNpemU6ICcxMnB4JyxcbiAgICAgIGNvbG9yOiAnI2ZmZDI3YScsXG4gICAgICBzdHJva2U6ICcjMWEwZjA2JyxcbiAgICAgIHN0cm9rZVRoaWNrbmVzczogMyxcbiAgICB9KS5zZXRPcmlnaW4oMC41KTtcblxuICAgIC8vIEJ1dHRvbnNcbiAgICBjb25zdCBtYXBCdG4gPSB0aGlzLmFkZC5yZWN0YW5nbGUoLTgyLCAxMDQsIDE1MiwgNDQsIDB4NGEzMTFjKVxuICAgICAgLnNldFN0cm9rZVN0eWxlKDIuNSwgMHhkOGFiNTgpXG4gICAgICAuc2V0SW50ZXJhY3RpdmUoeyB1c2VIYW5kQ3Vyc29yOiB0cnVlIH0pO1xuICAgIGNvbnN0IG1hcFR4dCA9IHRoaXMuYWRkLnRleHQoLTgyLCAxMDQsICdWRVIgRUwgTUFQQScsIHtcbiAgICAgIGZvbnRGYW1pbHk6ICdTaWxrc2NyZWVuLCBtb25vc3BhY2UnLFxuICAgICAgZm9udFNpemU6ICcxMXB4JyxcbiAgICAgIGNvbG9yOiAnI2ZmZjNkNCcsXG4gICAgfSkuc2V0T3JpZ2luKDAuNSk7XG4gICAgbWFwQnRuLm9uKCdwb2ludGVyZG93bicsICgpID0+IHtcbiAgICAgIGdhbWVBdWRpby5wbGF5U2Z4KCd1aScpO1xuICAgICAgdGhpcy5zY2VuZS5zdGFydCgnTWFwU2NlbmUnKTtcbiAgICB9KTtcblxuICAgIGNvbnN0IHJlcGxheUJ0biA9IHRoaXMuYWRkLnJlY3RhbmdsZSg4MiwgMTA0LCAxNTIsIDQ0LCAweDJkN2EzZSlcbiAgICAgIC5zZXRTdHJva2VTdHlsZSgyLjUsIDB4YThmZmI4KVxuICAgICAgLnNldEludGVyYWN0aXZlKHsgdXNlSGFuZEN1cnNvcjogdHJ1ZSB9KTtcbiAgICBjb25zdCByZXBsYXlUeHQgPSB0aGlzLmFkZC50ZXh0KDgyLCAxMDQsICdKVUdBUiBERSBOVUVWTycsIHtcbiAgICAgIGZvbnRGYW1pbHk6ICdTaWxrc2NyZWVuLCBtb25vc3BhY2UnLFxuICAgICAgZm9udFNpemU6ICcxMHB4JyxcbiAgICAgIGNvbG9yOiAnI2ZmZmZmZicsXG4gICAgfSkuc2V0T3JpZ2luKDAuNSk7XG4gICAgcmVwbGF5QnRuLm9uKCdwb2ludGVyZG93bicsICgpID0+IHtcbiAgICAgIGdhbWVBdWRpby5wbGF5U2Z4KCd1aScpO1xuICAgICAgcmVzZXRDYW1wYWlnbigpO1xuICAgICAgdGhpcy5zY2VuZS5zdGFydCgnTWFwU2NlbmUnKTtcbiAgICB9KTtcblxuICAgIHRoaXMuY2FyZC5hZGQoW3BhbmVsLCB0aXRsZSwgc3ViLCBtc2csIGNyZWRpdCwgbWFwQnRuLCBtYXBUeHQsIHJlcGxheUJ0biwgcmVwbGF5VHh0XSk7XG5cbiAgICB0aGlzLmxheW91dCh3LCBoKTtcbiAgICB0aGlzLm9uUmVzaXplQm91bmQgPSAoKSA9PiB0aGlzLmxheW91dCh0aGlzLnNjYWxlLndpZHRoLCB0aGlzLnNjYWxlLmhlaWdodCk7XG4gICAgdGhpcy5zY2FsZS5vbigncmVzaXplJywgdGhpcy5vblJlc2l6ZUJvdW5kKTtcbiAgICB0aGlzLmV2ZW50cy5vbmNlKCdzaHV0ZG93bicsICgpID0+IHtcbiAgICAgIGlmICh0aGlzLm9uUmVzaXplQm91bmQpIHRoaXMuc2NhbGUub2ZmKCdyZXNpemUnLCB0aGlzLm9uUmVzaXplQm91bmQpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBsYXlvdXQodzogbnVtYmVyLCBoOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCB0ZXhXID0gdGhpcy5iZy53aWR0aCB8fCAyMDQ4O1xuICAgIGNvbnN0IHRleEggPSB0aGlzLmJnLmhlaWdodCB8fCAxMTQzO1xuICAgIGNvbnN0IHNjYWxlQ292ZXIgPSBNYXRoLm1heCh3IC8gdGV4VywgaCAvIHRleEgpO1xuICAgIGNvbnN0IHNjYWxlZEggPSB0ZXhIICogc2NhbGVDb3ZlcjtcbiAgICAvLyBLZWVwIHRoZSB3aGl0ZSBjcm9zcyBhdCB0aGUgdG9wIG9mIHRoZSBjaHVyY2ggaW5zaWRlIHRoZSB2aWV3cG9ydCBvbiB3aWRlL3Nob3J0IHNjcmVlbnNcbiAgICBjb25zdCB5U2hpZnQgPSBzY2FsZWRIID4gaCA/IE1hdGgubWluKDI4LCAoc2NhbGVkSCAtIGgpICogMC4zNikgOiAwO1xuICAgIHRoaXMuYmcuc2V0UG9zaXRpb24odyAvIDIsIGggLyAyICsgeVNoaWZ0KS5zZXRTY2FsZShzY2FsZUNvdmVyKTtcblxuICAgIGNvbnN0IGNhcmRXID0gMzUyO1xuICAgIGNvbnN0IGNhcmRIID0gMjk2O1xuICAgIGlmICh3ID49IDYyMCkge1xuICAgICAgY29uc3QgbWFyZ2luID0gdyA8IDkwMCA/IDEyIDogMjA7XG4gICAgICBjb25zdCBtYXhXID0gdyAqIDAuMjk1O1xuICAgICAgY29uc3QgY2FyZFNjYWxlID0gTWF0aC5taW4oMSwgbWF4VyAvIGNhcmRXLCAoaCAtIG1hcmdpbiAqIDIpIC8gY2FyZEgpO1xuICAgICAgdGhpcy5jYXJkXG4gICAgICAgIC5zZXRQb3NpdGlvbih3IC0gbWFyZ2luIC0gKGNhcmRXICogY2FyZFNjYWxlKSAvIDIsIG1hcmdpbiArIChjYXJkSCAqIGNhcmRTY2FsZSkgLyAyKVxuICAgICAgICAuc2V0U2NhbGUoY2FyZFNjYWxlKTtcbiAgICB9IGVsc2Uge1xuICAgICAgY29uc3QgY2FyZFNjYWxlID0gTWF0aC5taW4oMSwgKHcgLSAyNCkgLyBjYXJkVywgKGggKiAwLjQyKSAvIGNhcmRIKTtcbiAgICAgIHRoaXMuY2FyZFxuICAgICAgICAuc2V0UG9zaXRpb24odyAvIDIsIDE2ICsgKGNhcmRIICogY2FyZFNjYWxlKSAvIDIpXG4gICAgICAgIC5zZXRTY2FsZShjYXJkU2NhbGUpO1xuICAgIH1cblxuICAgIGNvbnN0IGdyb3VuZFkgPSBoICogMC45NDtcbiAgICBjb25zdCBjaGFyVGFyZ2V0SCA9IE1hdGgubWluKDkyLCBNYXRoLm1heCg1OCwgaCAqIDAuMTQ1KSk7XG4gICAgY29uc3Qgc3ByZWFkID0gTWF0aC5taW4oMSwgdyAvIDg2MCk7XG4gICAgY29uc3Qgb2Zmc2V0cyA9IFstMjEwLCAtMTA4LCAwLCAxMDgsIDIxMF07XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCB0aGlzLmNhc3RTcHJpdGVzLmxlbmd0aDsgaSsrKSB7XG4gICAgICBjb25zdCBjID0gdGhpcy5jYXN0U3ByaXRlc1tpXTtcbiAgICAgIGMuYmFzZVkgPSBncm91bmRZO1xuICAgICAgYy5zcC54ID0gdyAvIDIgKyBvZmZzZXRzW2ldICogc3ByZWFkO1xuICAgICAgYy5zcC5zZXRTY2FsZShjaGFyVGFyZ2V0SCAvIE1hdGgubWF4KDEsIGMuc3AuaGVpZ2h0KSk7XG4gICAgfVxuICB9XG5cbiAgdXBkYXRlKF90aW1lOiBudW1iZXIsIGRlbHRhOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBkdCA9IE1hdGgubWluKGRlbHRhLCA1MCkgLyAxMDAwO1xuICAgIHRoaXMuYW5pbVRpbWVyICs9IGR0O1xuICAgIGNvbnN0IHcgPSB0aGlzLnNjYWxlLndpZHRoO1xuICAgIGNvbnN0IGggPSB0aGlzLnNjYWxlLmhlaWdodDtcblxuICAgIC8vIENoZWVyZnVsIGNlbGVicmF0b3J5IGhvcHNcbiAgICBmb3IgKGNvbnN0IGMgb2YgdGhpcy5jYXN0U3ByaXRlcykge1xuICAgICAgYy5zcC55ID0gYy5iYXNlWSAtIE1hdGguYWJzKE1hdGguc2luKHRoaXMuYW5pbVRpbWVyICogNC4yICsgYy5waGFzZSkpICogMTI7XG4gICAgfVxuXG4gICAgLy8gRmFsbGluZyBjb25mZXR0aVxuICAgIGZvciAoY29uc3QgZiBvZiB0aGlzLmNvbmZldHRpKSB7XG4gICAgICBmLnJlY3QueCArPSBmLnZ4ICogZHQ7XG4gICAgICBmLnJlY3QueSArPSBmLnZ5ICogZHQ7XG4gICAgICBmLnJlY3Qucm90YXRpb24gKz0gZi5yb3QgKiBkdDtcbiAgICAgIGlmIChmLnJlY3QueSA+IGggKyAxNikge1xuICAgICAgICBmLnJlY3QueSA9IC0xMjtcbiAgICAgICAgZi5yZWN0LnggPSBNYXRoLnJhbmRvbSgpICogdztcbiAgICAgIH1cbiAgICB9XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7O0FBQUE7QUFBQTtBQUFBLGFBQU8sVUFBVSxXQUFXO0FBQUE7QUFBQTs7O0FDQTVCLE1BQUFBLGlCQUFtQjs7O0FDQW5CLHNCQUFtQjs7O0FDNERuQixNQUFNLDBCQUEwQjtBQUdoQyxNQUFNLG1CQUFtQixvQkFBSSxRQUEyQjtBQUV4RCxXQUFTLGdCQUE4QztBQUNyRCxXQUFRLFdBQStDO0FBQUEsRUFDekQ7QUFFQSxXQUFTLGdCQUNQLFNBQ0EsSUFDWTtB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QUFHLEdBQUcsQ0FBQztBQUN6QyxpQkFBUyxjQUFjO0FBQ3ZCLFlBQUksT0FBTyxNQUFNO0FBQ2YsaUJBQU8sS0FBSyxNQUFNLGtCQUFrQixDQUFDLEdBQUcsR0FBRyxHQUFHLEdBQUcsQ0FBQztBQUFBLFFBQ3BEO0FBQUEsTUFDRjtBQUFBLElBQ0Y7QUFBQSxFQUNGO0FBR0EsTUFBSSxTQUFTLFNBQVMsU0FBUyxNQUFNLE9BQU87QUFDMUMsYUFBUyxNQUFNLE1BQU0sS0FBSyxRQUFRLEVBQUUsTUFBTSxRQUFRO0FBQUEsRUFDcEQsT0FBTztBQUNMLGFBQVM7QUFBQSxFQUNYOyIsCiAgIm5hbWVzIjogWyJpbXBvcnRfcGhhc2VyIiwgIlBoYXNlciIsICJpbXBvcnRfcGhhc2VyIiwgIlBoYXNlciIsICJpbXBvcnRfcGhhc2VyIiwgIlBoYXNlciIsICJpbXBvcnRfcGhhc2VyIiwgIlBoYXNlciIsICJpbXBvcnRfcGhhc2VyIiwgIlBoYXNlciIsICJvdXRlciIsICJpbm5lciIsICJpbXBvcnRfcGhhc2VyIiwgIlBoYXNlciIsICJQaGFzZXIiXQp9Cg==
