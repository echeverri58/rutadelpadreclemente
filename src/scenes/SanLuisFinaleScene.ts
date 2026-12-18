import Phaser from 'phaser';
import { campaign, resetCampaign } from '../types';
import { gameAudio } from '../audio';

export class SanLuisFinaleScene extends Phaser.Scene {
  private bg!: Phaser.GameObjects.Image;
  private card!: Phaser.GameObjects.Container;
  private castSprites: Array<{ sp: Phaser.GameObjects.Image; baseY: number; phase: number }> = [];
  private confetti: Array<{ rect: Phaser.GameObjects.Rectangle; vx: number; vy: number; rot: number }> = [];
  private animTimer = 0;
  private onResizeBound?: () => void;

  constructor() {
    super('SanLuisFinaleScene');
  }

  init(): void {
    this.castSprites = [];
    this.confetti = [];
    this.animTimer = 0;
  }

  create(): void {
    if (window.game) {
      window.game.state.screen = 'victory';
      window.game.state.level = 6;
      window.game.state.score = campaign.score;
      window.game.state.lives = campaign.resources.vida;
    }

    gameAudio.playSfx('victory');

    const w = this.scale.width;
    const h = this.scale.height;

    // Sunny celebratory colonial plaza of San Luis
    this.bg = this.add.image(w / 2, h / 2, 'bg_san_luis_plaza').setOrigin(0.5);

    // Gather all 5 characters celebrating in the plaza in front of the church
    const groundY = h * 0.94;
    const castDefs = [
      { key: 'joaquin_idle', xOff: -220 },
      { key: 'mercedes_idle', xOff: -115 },
      { key: 'clemente_wave', xOff: 0 },
      { key: 'pedro_idle', xOff: 115 },
      { key: 'mateo_idle', xOff: 225 },
    ];

    for (let i = 0; i < castDefs.length; i++) {
      const d = castDefs[i];
      const sp = this.add.image(w / 2 + d.xOff, groundY, d.key).setOrigin(0.5, 1).setDepth(20);
      this.castSprites.push({ sp, baseY: groundY, phase: i * 0.9 });
    }

    // Festive confetti petals
    const colors = [0xffd76a, 0x5be37d, 0xff705c, 0x70c7ff, 0xfff5d6];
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
        rot: (Math.random() - 0.5) * 6,
      });
    }

    // Compact celebratory parchment card positioned clear of the central church
    this.card = this.add.container(w - 196, 166).setDepth(40);
    const panel = this.add.graphics();
    panel.fillStyle(0x2a1a0e, 0.9);
    panel.fillRoundedRect(-176, -148, 352, 296, 14);
    panel.lineStyle(3.5, 0xffd76a, 1);
    panel.strokeRoundedRect(-176, -148, 352, 296, 14);

    const title = this.add.text(0, -108, '¡FUNDACIÓN DE\nCM. SAN LUIS!', {
      fontFamily: 'Spectral, Georgia, serif',
      fontSize: '23px',
      fontStyle: 'bold',
      color: '#ffdf8c',
      stroke: '#1a0f06',
      strokeThickness: 4,
      align: 'center',
      lineSpacing: 2,
    }).setOrigin(0.5);

    const sub = this.add.text(0, -56, 'San Luis, Antioquia · 1875-1882', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '10px',
      color: '#a8ffb8',
    }).setOrigin(0.5);

    const msg = this.add.text(
      0,
      -10,
      `¡Completaste los 5 hitos históricos!\nÁnimo: ${campaign.resources.vida}% · Comida: ${campaign.resources.comida}%\nHerramientas: ${campaign.resources.herramientas}% · Puntos: ${campaign.score}`,
      {
        fontFamily: 'VarelaRound, sans-serif',
        fontSize: '13px',
        color: '#f5e8d0',
        align: 'center',
        lineSpacing: 5,
      }
    ).setOrigin(0.5);

    const credit = this.add.text(0, 50, 'Creado por John Charcos', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '12px',
      color: '#ffd27a',
      stroke: '#1a0f06',
      strokeThickness: 3,
    }).setOrigin(0.5);

    // Buttons
    const mapBtn = this.add.rectangle(-82, 104, 152, 44, 0x4a311c)
      .setStrokeStyle(2.5, 0xd8ab58)
      .setInteractive({ useHandCursor: true });
    const mapTxt = this.add.text(-82, 104, 'VER EL MAPA', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '11px',
      color: '#fff3d4',
    }).setOrigin(0.5);
    mapBtn.on('pointerdown', () => {
      gameAudio.playSfx('ui');
      this.scene.start('MapScene');
    });

    const replayBtn = this.add.rectangle(82, 104, 152, 44, 0x2d7a3e)
      .setStrokeStyle(2.5, 0xa8ffb8)
      .setInteractive({ useHandCursor: true });
    const replayTxt = this.add.text(82, 104, 'JUGAR DE NUEVO', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '10px',
      color: '#ffffff',
    }).setOrigin(0.5);
    replayBtn.on('pointerdown', () => {
      gameAudio.playSfx('ui');
      resetCampaign();
      this.scene.start('MapScene');
    });

    this.card.add([panel, title, sub, msg, credit, mapBtn, mapTxt, replayBtn, replayTxt]);

    this.layout(w, h);
    this.onResizeBound = () => this.layout(this.scale.width, this.scale.height);
    this.scale.on('resize', this.onResizeBound);
    this.events.once('shutdown', () => {
      if (this.onResizeBound) this.scale.off('resize', this.onResizeBound);
    });
  }

  private layout(w: number, h: number): void {
    const texW = this.bg.width || 2048;
    const texH = this.bg.height || 1143;
    const scaleCover = Math.max(w / texW, h / texH);
    const scaledH = texH * scaleCover;
    // Keep the white cross at the top of the church inside the viewport on wide/short screens
    const yShift = scaledH > h ? Math.min(28, (scaledH - h) * 0.36) : 0;
    this.bg.setPosition(w / 2, h / 2 + yShift).setScale(scaleCover);

    const cardW = 352;
    const cardH = 296;
    if (w >= 620) {
      const margin = w < 900 ? 12 : 20;
      const maxW = w * 0.295;
      const cardScale = Math.min(1, maxW / cardW, (h - margin * 2) / cardH);
      this.card
        .setPosition(w - margin - (cardW * cardScale) / 2, margin + (cardH * cardScale) / 2)
        .setScale(cardScale);
    } else {
      const cardScale = Math.min(1, (w - 24) / cardW, (h * 0.42) / cardH);
      this.card
        .setPosition(w / 2, 16 + (cardH * cardScale) / 2)
        .setScale(cardScale);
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

  update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    this.animTimer += dt;
    const w = this.scale.width;
    const h = this.scale.height;

    // Cheerful celebratory hops
    for (const c of this.castSprites) {
      c.sp.y = c.baseY - Math.abs(Math.sin(this.animTimer * 4.2 + c.phase)) * 12;
    }

    // Falling confetti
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
}
