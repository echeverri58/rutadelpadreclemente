import Phaser from 'phaser';
import { gameAudio } from '../audio';
import { campaign } from '../types';

export class TitleScene extends Phaser.Scene {
  private _starting = false;
  private mapBg!: Phaser.GameObjects.Image;
  private veil!: Phaser.GameObjects.Rectangle;
  private cardContainer!: Phaser.GameObjects.Container;
  private paradeContainer!: Phaser.GameObjects.Container;
  private walkers: Array<{ sprite: Phaser.GameObjects.Image; keys: string[]; baseOffset: number }> = [];
  private animTimer = 0;
  private onResizeBound?: () => void;

  constructor() {
    super('TitleScene');
  }

  init(): void {
    this._starting = false;
    this.walkers = [];
    this.animTimer = 0;
  }

  create(): void {
    if (window.game) {
      window.game.state.screen = 'title';
      window.game.state.level = 0;
      window.game.state.player = null;
    }

    const w = this.scale.width;
    const h = this.scale.height;

    // Live illustrated map backdrop
    this.mapBg = this.add.image(w / 2, h / 2, 'mapa_san_luis').setOrigin(0.5);
    this.veil = this.add.rectangle(w / 2, h / 2, w, h, 0x1a1108, 0.56);

    // Center parchment title banner
    this.cardContainer = this.add.container(w / 2, h * 0.43);

    const panelBg = this.add.graphics();
    panelBg.fillStyle(0x2c1c0f, 0.92);
    panelBg.fillRoundedRect(-300, -145, 600, 290, 14);
    panelBg.lineStyle(4, 0xd8ab58, 1);
    panelBg.strokeRoundedRect(-300, -145, 600, 290, 14);
    panelBg.lineStyle(2, 0x7a5128, 0.9);
    panelBg.strokeRoundedRect(-290, -135, 580, 270, 10);

    const compassL = this.add.image(-245, -92, 'ui_compass').setDisplaySize(40, 40);
    const crossR = this.add.image(245, -92, 'ui_cross').setDisplaySize(34, 40);

    const title = this.add.text(0, -90, 'LA RUTA DEL\nPADRE CLEMENTE', {
      fontFamily: 'Spectral, Georgia, serif',
      fontSize: '36px',
      fontStyle: 'bold',
      color: '#ffdf8c',
      align: 'center',
      stroke: '#1a0f06',
      strokeThickness: 6,
      lineSpacing: 2,
    }).setOrigin(0.5);

    const subtitle = this.add.text(0, -24, 'San Luis, Antioquia  ·  1875 - 1882', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '14px',
      color: '#f3dec0',
      stroke: '#1a0f06',
      strokeThickness: 3,
    }).setOrigin(0.5);

    const desc = this.add.text(0, 12, 'Recorre el mapa histórico, supera los 5 desafíos\ny funda la plaza de San Luis.', {
      fontFamily: 'VarelaRound, sans-serif',
      fontSize: '15px',
      color: '#e8d5b7',
      align: 'center',
    }).setOrigin(0.5);

    // Start Button
    const btnBg = this.add.rectangle(0, 74, 260, 52, 0x9b4d1f, 1)
      .setStrokeStyle(3, 0xffd778)
      .setInteractive({ useHandCursor: true });
    const btnText = this.add.text(0, 74, '¡COMENZAR AVENTURA!', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '15px',
      color: '#fff9e6',
      stroke: '#2a1205',
      strokeThickness: 3,
    }).setOrigin(0.5);

    btnBg.on('pointerover', () => {
      btnBg.setFillStyle(0xba5f26);
      btnBg.setScale(1.04);
      btnText.setScale(1.04);
    });
    btnBg.on('pointerout', () => {
      btnBg.setFillStyle(0x9b4d1f);
      btnBg.setScale(1);
      btnText.setScale(1);
    });
    btnBg.on('pointerdown', () => this.startGame());

    const credit = this.add.text(0, 122, 'Creado por John Charcos', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '13px',
      color: '#ffd27a',
      stroke: '#1a0f06',
      strokeThickness: 3,
    }).setOrigin(0.5);

    this.cardContainer.add([panelBg, compassL, crossR, title, subtitle, desc, btnBg, btnText, credit]);

    // Animated expedition parade along the bottom
    this.paradeContainer = this.add.container(w / 2, h - 54);
    const strip = this.add.rectangle(0, 16, 1600, 64, 0x22150b, 0.85).setStrokeStyle(2, 0x8f6635);
    this.paradeContainer.add(strip);

    const cast = [
      { keys: ['clemente_walk1', 'clemente_walk2'], offset: -180 },
      { keys: ['joaquin_walk1', 'joaquin_walk2'], offset: -90 },
      { keys: ['mercedes_walk1', 'mercedes_walk2'], offset: 0 },
      { keys: ['pedro_walk1', 'pedro_walk2'], offset: 90 },
      { keys: ['mateo_idle', 'mateo_walk2'], offset: 185 },
    ];
    for (const c of cast) {
      const sp = this.add.image(c.offset, 28, c.keys[0]).setOrigin(0.5, 1);
      const scale = 68 / Math.max(1, sp.height);
      sp.setScale(scale);
      this.paradeContainer.add(sp);
      this.walkers.push({ sprite: sp, keys: c.keys, baseOffset: c.offset });
    }

    // Keyboard start
    this.input.keyboard?.on('keydown-SPACE', () => this.startGame());
    this.input.keyboard?.on('keydown-ENTER', () => this.startGame());

    this.layout(w, h);
    this.onResizeBound = () => this.layout(this.scale.width, this.scale.height);
    this.scale.on('resize', this.onResizeBound);
    this.events.once('shutdown', () => {
      if (this.onResizeBound) this.scale.off('resize', this.onResizeBound);
    });
  }

  private layout(w: number, h: number): void {
    const scaleCover = Math.max(w / 1920, h / 1252) * 1.06;
    this.mapBg.setPosition(w / 2, h / 2).setScale(scaleCover);
    this.veil.setPosition(w / 2, h / 2).setSize(w, h);

    // Scale card gracefully on compact mobile landscape (844x390)
    const cardScale = Math.min(1, (w - 32) / 620, (h - 90) / 310);
    this.cardContainer.setPosition(w / 2, h * (h < 450 ? 0.42 : 0.43)).setScale(cardScale);

    const paradeScale = Math.min(1, h < 450 ? 0.72 : 1);
    this.paradeContainer.setPosition(w / 2, h - (h < 450 ? 34 : 48)).setScale(paradeScale);
  }

  private startGame(): void {
    if (this._starting) return;
    this._starting = true;
    gameAudio.unlockAndStartBgm();
    gameAudio.playSfx('ui');
    if (window.game) {
      window.game.state.score = campaign.score;
      window.game.state.lives = campaign.resources.vida;
    }
    this.scene.start('IntroScene');
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    this.animTimer += dt;

    // Gentle parallax drift of map
    this.mapBg.x = this.scale.width / 2 + Math.sin(this.animTimer * 0.35) * 18;
    this.mapBg.y = this.scale.height / 2 + Math.cos(this.animTimer * 0.25) * 10;

    // Animate marching party
    const frameIdx = Math.floor(this.animTimer * 4.5) % 2;
    for (let i = 0; i < this.walkers.length; i++) {
      const w = this.walkers[i];
      w.sprite.setTexture(w.keys[frameIdx]);
      w.sprite.y = 28 - Math.abs(Math.sin(this.animTimer * 7 + i * 0.9)) * 4;
    }
  }
}
