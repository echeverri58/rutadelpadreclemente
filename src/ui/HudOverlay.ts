import Phaser from 'phaser';
import { campaign } from '../types';
import { gameAudio } from '../audio';

export interface HudOptions {
  showBackToMap?: boolean;
  onBackToMap?: () => void;
  objectiveLabel?: string;
}

export class HudOverlay {
  private scene: Phaser.Scene;
  private container: Phaser.GameObjects.Container;
  private bgBar: Phaser.GameObjects.Graphics;

  private vidaIcon: Phaser.GameObjects.Image;
  private vidaBarBg: Phaser.GameObjects.Rectangle;
  private vidaBarFill: Phaser.GameObjects.Rectangle;
  private vidaText: Phaser.GameObjects.Text;

  private comidaIcon: Phaser.GameObjects.Image;
  private comidaBarBg: Phaser.GameObjects.Rectangle;
  private comidaBarFill: Phaser.GameObjects.Rectangle;
  private comidaText: Phaser.GameObjects.Text;

  private herrIcon: Phaser.GameObjects.Image;
  private herrBarBg: Phaser.GameObjects.Rectangle;
  private herrBarFill: Phaser.GameObjects.Rectangle;
  private herrText: Phaser.GameObjects.Text;

  private objBg: Phaser.GameObjects.Rectangle;
  private objText: Phaser.GameObjects.Text;

  private muteBtnBg: Phaser.GameObjects.Rectangle;
  private muteBtnText: Phaser.GameObjects.Text;

  private backBtnBg: Phaser.GameObjects.Rectangle | null = null;
  private backBtnText: Phaser.GameObjects.Text | null = null;

  private barMaxW = 78;

  constructor(scene: Phaser.Scene, opts: HudOptions = {}) {
    this.scene = scene;
    this.container = scene.add.container(0, 0).setDepth(500);

    this.bgBar = scene.add.graphics();
    this.container.add(this.bgBar);

    const labelStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '12px',
      color: '#fff8e7',
      stroke: '#24160b',
      strokeThickness: 3,
    };

    // Vida / Ánimo
    this.vidaIcon = scene.add.image(0, 0, 'ui_heart').setOrigin(0.5);
    this.vidaBarBg = scene.add.rectangle(0, 0, this.barMaxW, 12, 0x2b1a10).setOrigin(0, 0.5).setStrokeStyle(2, 0x6b4a2b);
    this.vidaBarFill = scene.add.rectangle(0, 0, this.barMaxW - 2, 8, 0xd9413b).setOrigin(0, 0.5);
    this.vidaText = scene.add.text(0, 0, '90%', labelStyle).setOrigin(0, 0.5);

    // Comida
    this.comidaIcon = scene.add.image(0, 0, 'ui_food').setOrigin(0.5);
    this.comidaBarBg = scene.add.rectangle(0, 0, this.barMaxW, 12, 0x2b1a10).setOrigin(0, 0.5).setStrokeStyle(2, 0x6b4a2b);
    this.comidaBarFill = scene.add.rectangle(0, 0, this.barMaxW - 2, 8, 0xe8a838).setOrigin(0, 0.5);
    this.comidaText = scene.add.text(0, 0, '80%', labelStyle).setOrigin(0, 0.5);

    // Herramientas
    this.herrIcon = scene.add.image(0, 0, 'ui_axe').setOrigin(0.5);
    this.herrBarBg = scene.add.rectangle(0, 0, this.barMaxW, 12, 0x2b1a10).setOrigin(0, 0.5).setStrokeStyle(2, 0x6b4a2b);
    this.herrBarFill = scene.add.rectangle(0, 0, this.barMaxW - 2, 8, 0x5c9ec9).setOrigin(0, 0.5);
    this.herrText = scene.add.text(0, 0, '75%', labelStyle).setOrigin(0, 0.5);

    // Objective pill
    this.objBg = scene.add.rectangle(0, 0, 220, 32, 0x3b2616, 0.94).setOrigin(0.5).setStrokeStyle(2, 0xc89b52);
    this.objText = scene.add.text(0, 0, opts.objectiveLabel || '', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '13px',
      color: '#ffdf8c',
      stroke: '#1e1209',
      strokeThickness: 3,
    }).setOrigin(0.5);

    // Mute button
    this.muteBtnBg = scene.add.rectangle(0, 0, 44, 34, 0x4a311c, 0.95)
      .setOrigin(0.5)
      .setStrokeStyle(2, 0xc89b52)
      .setInteractive({ useHandCursor: true });
    this.muteBtnText = scene.add.text(0, 0, gameAudio.isMuted() ? 'MUTE' : 'SON', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '11px',
      color: '#fff3d4',
    }).setOrigin(0.5);

    this.muteBtnBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event?.stopPropagation();
      const muted = gameAudio.toggleMute();
      this.muteBtnText.setText(muted ? 'MUTE' : 'SON');
      if (!muted) gameAudio.playSfx('ui');
    });

    this.container.add([
      this.vidaIcon, this.vidaBarBg, this.vidaBarFill, this.vidaText,
      this.comidaIcon, this.comidaBarBg, this.comidaBarFill, this.comidaText,
      this.herrIcon, this.herrBarBg, this.herrBarFill, this.herrText,
      this.objBg, this.objText,
      this.muteBtnBg, this.muteBtnText,
    ]);

    if (opts.showBackToMap && opts.onBackToMap) {
      const cb = opts.onBackToMap;
      this.backBtnBg = scene.add.rectangle(0, 0, 74, 34, 0x5c361d, 0.95)
        .setOrigin(0.5)
        .setStrokeStyle(2, 0xd9ad62)
        .setInteractive({ useHandCursor: true });
      this.backBtnText = scene.add.text(0, 0, 'MAPA', {
        fontFamily: 'Silkscreen, monospace',
        fontSize: '12px',
        color: '#fff3d4',
      }).setOrigin(0.5);
      this.backBtnBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event?.stopPropagation();
        gameAudio.playSfx('ui');
        cb();
      });
      this.container.add([this.backBtnBg, this.backBtnText]);
    }

    this.container.setScrollFactor(0, 0, true);
    this.refreshValues();
    this.layout(scene.scale.width, scene.scale.height);
  }

  setObjective(text: string): void {
    this.objText.setText(text);
    const show = text.length > 0;
    this.objBg.setVisible(show);
    this.objText.setVisible(show);
    if (show) {
      this.objBg.setSize(Math.max(170, this.objText.width + 26), 30);
    }
  }

  refreshValues(): void {
    const { vida, comida, herramientas } = campaign.resources;
    this.vidaBarFill.width = Math.max(0, ((this.barMaxW - 2) * vida) / 100);
    this.comidaBarFill.width = Math.max(0, ((this.barMaxW - 2) * comida) / 100);
    this.herrBarFill.width = Math.max(0, ((this.barMaxW - 2) * herramientas) / 100);

    this.vidaText.setText(`${vida}%`);
    this.comidaText.setText(`${comida}%`);
    this.herrText.setText(`${herramientas}%`);
    this.muteBtnText.setText(gameAudio.isMuted() ? 'MUTE' : 'SON');
  }

  layout(w: number, _h: number): void {
    const compact = w < 900;
    const barH = compact ? 44 : 50;
    const topY = barH / 2;

    this.bgBar.clear();
    this.bgBar.fillStyle(0x23160c, 0.9);
    this.bgBar.fillRect(0, 0, w, barH);
    this.bgBar.lineStyle(2, 0xc89b52, 0.9);
    this.bgBar.lineBetween(0, barH, w, barH);

    const iconSize = compact ? 24 : 28;
    this.barMaxW = compact ? 58 : 82;
    const stepX = compact ? 132 : 168;
    // Leave subtle left margin so top-left host button stays clear on phones
    const startX = compact ? 56 : 24;

    const placeMeter = (
      idx: number,
      icon: Phaser.GameObjects.Image,
      bg: Phaser.GameObjects.Rectangle,
      fill: Phaser.GameObjects.Rectangle,
      txt: Phaser.GameObjects.Text
    ) => {
      const bx = startX + idx * stepX;
      icon.setPosition(bx + iconSize / 2, topY);
      icon.setDisplaySize(iconSize, iconSize);
      bg.setPosition(bx + iconSize + 6, topY);
      bg.setSize(this.barMaxW, 12);
      fill.setPosition(bx + iconSize + 7, topY);
      txt.setPosition(bx + iconSize + this.barMaxW + 11, topY);
      txt.setFontSize(compact ? '11px' : '12px');
    };

    placeMeter(0, this.vidaIcon, this.vidaBarBg, this.vidaBarFill, this.vidaText);
    placeMeter(1, this.comidaIcon, this.comidaBarBg, this.comidaBarFill, this.comidaText);
    placeMeter(2, this.herrIcon, this.herrBarBg, this.herrBarFill, this.herrText);

    // Right side buttons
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

    // Objective pill sits cleanly between meters and right buttons (or below bar if narrow)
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

  destroy(): void {
    this.container.destroy(true);
  }
}
