import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { TitleScene } from './scenes/TitleScene';
import { IntroScene } from './scenes/IntroScene';
import { MapScene } from './scenes/MapScene';
import { LevelScene } from './scenes/LevelScene';
import { SanLuisFinaleScene } from './scenes/SanLuisFinaleScene';
import { campaign, type LevelId } from './types';

function bootGame(): void {
  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: 'game-container',
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#1a130c',
    pixelArt: true,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.NO_CENTER,
    },
    input: {
      activePointers: 3,
    },
    scene: [BootScene, TitleScene, IntroScene, MapScene, LevelScene, SanLuisFinaleScene],
  };

  const game = new Phaser.Game(config);

  // Handle WebGL context loss gracefully
  game.events.once('ready', () => {
    const canvas = game.canvas;
    if (canvas) {
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
      });
    }
  });

  // Expose deterministic debug & playtest handle
  window.game = {
    state: {
      screen: 'title',
      score: campaign.score,
      lives: campaign.resources.vida,
      level: 0,
      completedLevels: [...campaign.completedLevels],
      resources: { ...campaign.resources },
      player: null,
    },
    sim(seconds: number): void {
      const steps = Math.max(1, Math.round(seconds * 60));
      const stepMs = 1000 / 60;
      for (let i = 0; i < steps; i++) {
        game.step(performance.now() + i * stepMs, stepMs);
      }
    },
    pause(): void {
      game.loop.sleep();
    },
    resume(): void {
      game.loop.wake();
    },
    enterLevel(levelId: LevelId): void {
      if (levelId === 6) {
        game.scene.scenes.forEach((s) => {
          if (s.scene.isActive()) s.scene.start('SanLuisFinaleScene');
        });
      } else {
        game.scene.scenes.forEach((s) => {
          if (s.scene.isActive()) s.scene.start('LevelScene', { levelId });
        });
      }
    },
    completeCurrentLevel(): void {
      const lvl = game.scene.getScene('LevelScene') as LevelScene | null;
      if (lvl && lvl.scene.isActive()) {
        lvl.forceComplete();
      }
    },
    unlockAll(): void {
      campaign.completedLevels = [1, 2, 3, 4, 5];
      campaign.currentNode = 6;
      if (window.game) {
        window.game.state.completedLevels = [1, 2, 3, 4, 5];
      }
    },
  };
}

// Wait for bundled OFL fonts before rendering canvas text
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(bootGame).catch(bootGame);
} else {
  bootGame();
}
