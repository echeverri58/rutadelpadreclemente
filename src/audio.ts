import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

const TRACKS: Record<string, string> = {
  bgm_ruta: 'assets/audio/bgm_ruta.mp3',
  step: 'assets/audio/sfx_step.wav',
  pickup: 'assets/audio/sfx_pickup.wav',
  chop: 'assets/audio/sfx_chop.wav',
  jump: 'assets/audio/sfx_jump.wav',
  splash: 'assets/audio/sfx_splash.wav',
  build: 'assets/audio/sfx_build.wav',
  hurt: 'assets/audio/sfx_hurt.wav',
  ui: 'assets/audio/sfx_ui.wav',
  victory: 'assets/audio/sfx_victory.wav',
};

class GameAudio {
  private mgr: AudioManager;
  private loaded = false;
  private loadingPromise: Promise<void> | null = null;
  private bgmStarted = false;

  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.42,
      sfxVolume: 0.72,
      muteStorageKey: 'ruta_padre_clemente_mute',
      defaultSfxMinGapMs: 55,
    });
  }

  async ensureLoaded(): Promise<void> {
    if (this.loaded) return;
    if (!this.loadingPromise) {
      this.loadingPromise = this.mgr.load(TRACKS).then(() => {
        this.loaded = true;
      });
    }
    return this.loadingPromise;
  }

  unlockAndStartBgm(): void {
    this.mgr.unlock();
    this.ensureLoaded().then(() => {
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.mgr.playBgm('bgm_ruta', { loop: true, volume: 0.42, fadeMs: 600 });
      }
    });
  }

  playSfx(name: keyof typeof TRACKS, opts?: { volume?: number; rate?: number; jitter?: number }): void {
    if (!this.loaded) return;
    this.mgr.playSfx(name, opts);
  }

  toggleMute(): boolean {
    const muted = this.mgr.toggleMute();
    return muted;
  }

  isMuted(): boolean {
    return this.mgr.isMuted();
  }
}

export const gameAudio = new GameAudio();
