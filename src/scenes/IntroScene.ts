import Phaser from 'phaser';
import { gameAudio } from '../audio';
import { campaign } from '../types';

interface IntroPageConfig {
  badge: string;
  title: string;
  body: string;
  poseKey: string;
}

const INTRO_PAGES: IntroPageConfig[] = [
  {
    badge: 'CRÓNICA DE LA EXPEDICIÓN · 1875 - 1882',
    title: 'El inicio de San Luis (1875 - 1882)',
    body:
      '«¡Bienvenidos, viajeros! En 1875 partimos por las montañas y ríos de Antioquia con el sueño de fundar un nuevo hogar: el pueblo de San Luis.\n\nNo camino solo: junto a mí marchan valientes pioneros listos para abrir trocha entre la selva, los ríos y la neblina.»',
    poseKey: 'clemente_staff',
  },
  {
    badge: 'CÓMO JUGAR · EL MAPA Y LOS RECURSOS',
    title: 'Recorre la ruta y cuida a la expedición',
    body:
      '«Sigue el camino punteado en el mapa para visitar los 5 hitos históricos, desde Buenos Aires hasta El Prodigio. Al completarlos todos, desbloquearás la fundación de CM. San Luis.»',
    poseKey: 'clemente_idle',
  },
  {
    badge: 'CÓMO JUGAR · LOS MINIJUEGOS',
    title: 'Supera cada desafío histórico',
    body:
      '«En cada lugar vivirás una aventura distinta: reunir provisiones, despejar derrumbes con el hacha del Maestro Pedro, cruzar ríos, construir un puente y buscar plantas medicinales.»',
    poseKey: 'clemente_wave',
  },
];

export class IntroScene extends Phaser.Scene {
  private pageIndex = 0;
  private _finishing = false;
  private animTimer = 0;

  private mapBg!: Phaser.GameObjects.Image;
  private veil!: Phaser.GameObjects.Rectangle;
  private cardContainer!: Phaser.GameObjects.Container;

  private badgeText!: Phaser.GameObjects.Text;
  private titleText!: Phaser.GameObjects.Text;
  private bodyText!: Phaser.GameObjects.Text;
  private clementePose!: Phaser.GameObjects.Image;

  private pageVisuals: Phaser.GameObjects.Container[] = [];
  private pageDots: Phaser.GameObjects.Arc[] = [];
  private pageCounterText!: Phaser.GameObjects.Text;

  private backBtnBg!: Phaser.GameObjects.Rectangle;
  private backBtnText!: Phaser.GameObjects.Text;
  private nextBtnBg!: Phaser.GameObjects.Rectangle;
  private nextBtnText!: Phaser.GameObjects.Text;

  private onResizeBound?: () => void;

  constructor() {
    super('IntroScene');
  }

  init(): void {
    this.pageIndex = 0;
    this._finishing = false;
    this.animTimer = 0;
    this.pageVisuals = [];
    this.pageDots = [];
  }

  create(): void {
    if (window.game) {
      window.game.state.screen = 'intro';
      window.game.state.level = 0;
      window.game.state.score = campaign.score;
      window.game.state.lives = campaign.resources.vida;
      window.game.state.player = null;
    }

    const w = this.scale.width;
    const h = this.scale.height;

    // Live illustrated map backdrop with warm dark veil
    this.mapBg = this.add.image(w / 2, h / 2, 'mapa_san_luis').setOrigin(0.5);
    this.veil = this.add.rectangle(w / 2, h / 2, w, h, 0x181008, 0.68);

    // Main parchment/wood card container (design size: 760 x 416)
    this.cardContainer = this.add.container(w / 2, h / 2);

    const panelBg = this.add.graphics();
    panelBg.fillStyle(0x2c1c0f, 0.96);
    panelBg.fillRoundedRect(-380, -208, 760, 416, 14);
    panelBg.lineStyle(4, 0xd8ab58, 1);
    panelBg.strokeRoundedRect(-380, -208, 760, 416, 14);
    panelBg.lineStyle(2, 0x7a5128, 0.9);
    panelBg.strokeRoundedRect(-370, -198, 740, 396, 10);

    // Top & bottom divider rules
    panelBg.lineStyle(1.5, 0x8a6133, 0.85);
    panelBg.lineBetween(-352, -148, 352, -148);
    panelBg.lineBetween(-352, 134, 352, 134);

    // Header icons & badge
    const crossL = this.add.image(-338, -174, 'ui_cross').setDisplaySize(26, 30);
    const compassR = this.add.image(338, -174, 'ui_compass').setDisplaySize(30, 30);
    this.badgeText = this.add.text(0, -174, '', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '13px',
      color: '#ffd27a',
      stroke: '#1a0f06',
      strokeThickness: 3,
    }).setOrigin(0.5);

    // Left column: Padre Clemente portrait + animated full-body sprite
    const leftFrame = this.add.graphics();
    leftFrame.fillStyle(0x20130a, 0.92);
    leftFrame.fillRoundedRect(-354, -134, 158, 254, 10);
    leftFrame.lineStyle(2, 0xa87c3e, 0.95);
    leftFrame.strokeRoundedRect(-354, -134, 158, 254, 10);

    const portraitFrame = this.add.rectangle(-275, -76, 94, 94, 0x3b2615)
      .setStrokeStyle(2.5, 0xe8bc66);
    const portraitImg = this.add.image(-275, -76, 'portrait_clemente').setDisplaySize(86, 86);

    const speakerNameBg = this.add.rectangle(-275, -18, 142, 22, 0x3b2413)
      .setStrokeStyle(1.5, 0xc89b52);
    const speakerName = this.add.text(-275, -18, 'PADRE CLEMENTE', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '10px',
      color: '#ffdf8c',
    }).setOrigin(0.5);

    const poseShadow = this.add.ellipse(-275, 102, 54, 14, 0x000000, 0.42);
    this.clementePose = this.add.image(-275, 102, 'clemente_staff').setOrigin(0.5, 1);
    this.scalePoseSprite();

    // Right column: Title + dialogue text
    this.titleText = this.add.text(-178, -130, '', {
      fontFamily: 'Spectral, Georgia, serif',
      fontSize: '23px',
      fontStyle: 'bold',
      color: '#ffdf8c',
      stroke: '#1a0f06',
      strokeThickness: 4,
    }).setOrigin(0, 0);

    this.bodyText = this.add.text(-178, -96, '', {
      fontFamily: 'VarelaRound, sans-serif',
      fontSize: '15px',
      color: '#f5e8d0',
      wordWrap: { width: 526 },
      lineSpacing: 4,
    }).setOrigin(0, 0);

    this.cardContainer.add([
      panelBg, crossL, compassR, this.badgeText,
      leftFrame, portraitFrame, portraitImg, speakerNameBg, speakerName, poseShadow, this.clementePose,
      this.titleText, this.bodyText,
    ]);

    // Build per-page illustrated lower panels
    this.buildPage1Visuals();
    this.buildPage2Visuals();
    this.buildPage3Visuals();

    // Bottom navigation controls
    this.buildNavBar();

    // Keyboard navigation
    this.input.keyboard?.on('keydown-SPACE', () => this.nextPage());
    this.input.keyboard?.on('keydown-ENTER', () => this.nextPage());
    this.input.keyboard?.on('keydown-RIGHT', () => this.nextPage());
    this.input.keyboard?.on('keydown-LEFT', () => this.prevPage());
    this.input.keyboard?.on('keydown-ESC', () => this.goToMap());

    this.renderPage();
    this.layout(w, h);

    this.onResizeBound = () => this.layout(this.scale.width, this.scale.height);
    this.scale.on('resize', this.onResizeBound);
    this.events.once('shutdown', () => {
      if (this.onResizeBound) this.scale.off('resize', this.onResizeBound);
    });
  }

  private scalePoseSprite(): void {
    const targetH = 96;
    const h = Math.max(1, this.clementePose.height);
    this.clementePose.setScale(targetH / h);
  }

  private buildPage1Visuals(): void {
    const c = this.add.container(0, 0);
    const companions = [
      { key: 'portrait_joaquin', name: 'Don Joaquín', role: 'Guía y arriero' },
      { key: 'portrait_mercedes', name: 'Doña Mercedes', role: 'Curandera' },
      { key: 'portrait_pedro', name: 'Maestro Pedro', role: 'Carpintero' },
      { key: 'portrait_mateo', name: 'Mateo y perro', role: 'Explorador' },
    ];

    const startX = -114;
    const stepX = 133;
    const y = 66;

    for (let i = 0; i < companions.length; i++) {
      const comp = companions[i];
      const cx = startX + i * stepX;
      const box = this.add.rectangle(cx, y, 124, 100, 0x20130a, 0.92)
        .setStrokeStyle(1.5, 0x9c723b);
      const pic = this.add.image(cx, y - 18, comp.key).setDisplaySize(50, 50);
      const nm = this.add.text(cx, y + 20, comp.name, {
        fontFamily: 'Silkscreen, monospace',
        fontSize: '9px',
        color: '#ffe099',
      }).setOrigin(0.5);
      const rl = this.add.text(cx, y + 36, comp.role, {
        fontFamily: 'VarelaRound, sans-serif',
        fontSize: '11px',
        color: '#d8c5a8',
      }).setOrigin(0.5);
      c.add([box, pic, nm, rl]);
    }

    this.cardContainer.add(c);
    this.pageVisuals.push(c);
  }

  private buildPage2Visuals(): void {
    const c = this.add.container(0, 0);
    const cards = [
      {
        icons: ['ui_compass'],
        heading: 'MOVERSE EN MAPA',
        desc: 'Usa Flechas, WASD o toca / haz clic en la ruta o un hito.',
      },
      {
        icons: ['ui_pin'],
        heading: 'ENTRAR AL HITO',
        desc: 'Acércate a un lugar libre y pulsa Espacio, Enter o «¡ENTRAR!».',
      },
      {
        icons: ['ui_heart', 'ui_food', 'ui_axe'],
        heading: '3 RECURSOS',
        desc: 'Cuida tu Vida/Ánimo, la Comida y las Herramientas.',
      },
    ];

    const startX = -90;
    const stepX = 176;
    const y = 56;

    for (let i = 0; i < cards.length; i++) {
      const item = cards[i];
      const cx = startX + i * stepX;
      const box = this.add.rectangle(cx, y, 166, 118, 0x20130a, 0.92)
        .setStrokeStyle(1.5, 0x9c723b);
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
        fontFamily: 'Silkscreen, monospace',
        fontSize: '10px',
        color: '#ffd27a',
      }).setOrigin(0.5);

      const ds = this.add.text(cx, y + 28, item.desc, {
        fontFamily: 'VarelaRound, sans-serif',
        fontSize: '12px',
        color: '#efe0c6',
        align: 'center',
        wordWrap: { width: 152 },
        lineSpacing: 2,
      }).setOrigin(0.5);

      c.add([hd, ds]);
    }

    this.cardContainer.add(c);
    this.pageVisuals.push(c);
  }

  private buildPage3Visuals(): void {
    const c = this.add.container(0, 0);
    const cards = [
      {
        icon: 'pedro_axe',
        heading: 'TECLADO',
        desc: '← → / A D caminar · ↑ / W saltar · Espacio saltar, hacha o construir.',
      },
      {
        icon: 'ui_axe',
        heading: 'PANTALLA TÁCTIL',
        desc: 'Usa los botones en pantalla: ◀ ▶ caminar, ⬆ saltar y 🪓 hacha.',
      },
      {
        icon: 'ui_flag',
        heading: 'META: SAN LUIS',
        desc: 'Supera los 5 hitos para celebrar la fundación de CM. San Luis.',
      },
    ];

    const startX = -90;
    const stepX = 176;
    const y = 56;

    for (let i = 0; i < cards.length; i++) {
      const item = cards[i];
      const cx = startX + i * stepX;
      const box = this.add.rectangle(cx, y, 166, 118, 0x20130a, 0.92)
        .setStrokeStyle(1.5, 0x9c723b);
      const iconImg = this.add.image(cx, y - 34, item.icon);
      const scale = 34 / Math.max(1, iconImg.height, iconImg.width);
      iconImg.setScale(scale);

      const hd = this.add.text(cx, y - 6, item.heading, {
        fontFamily: 'Silkscreen, monospace',
        fontSize: '10px',
        color: '#ffd27a',
      }).setOrigin(0.5);

      const ds = this.add.text(cx, y + 28, item.desc, {
        fontFamily: 'VarelaRound, sans-serif',
        fontSize: '12px',
        color: '#efe0c6',
        align: 'center',
        wordWrap: { width: 152 },
        lineSpacing: 2,
      }).setOrigin(0.5);

      c.add([box, iconImg, hd, ds]);
    }

    this.cardContainer.add(c);
    this.pageVisuals.push(c);
  }

  private buildNavBar(): void {
    const navY = 166;

    // Skip button (left)
    const skipBtnBg = this.add.rectangle(-296, navY, 116, 42, 0x432b18, 0.96)
      .setStrokeStyle(2, 0x9c723b)
      .setInteractive({ useHandCursor: true });
    const skipBtnText = this.add.text(-296, navY, 'SALTAR', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '12px',
      color: '#e5d1b0',
    }).setOrigin(0.5);

    skipBtnBg.on('pointerover', () => skipBtnBg.setFillStyle(0x573820));
    skipBtnBg.on('pointerout', () => skipBtnBg.setFillStyle(0x432b18));
    skipBtnBg.on('pointerdown', () => this.goToMap());

    // Back button (mid-left, shown on pages 2-3)
    this.backBtnBg = this.add.rectangle(-166, navY, 112, 42, 0x4a311c, 0.96)
      .setStrokeStyle(2, 0xc89b52)
      .setInteractive({ useHandCursor: true });
    this.backBtnText = this.add.text(-166, navY, '◀ ATRÁS', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '12px',
      color: '#fff3d4',
    }).setOrigin(0.5);

    this.backBtnBg.on('pointerover', () => this.backBtnBg.setFillStyle(0x634226));
    this.backBtnBg.on('pointerout', () => this.backBtnBg.setFillStyle(0x4a311c));
    this.backBtnBg.on('pointerdown', () => this.prevPage());

    // Page indicator dots + counter (center)
    for (let i = 0; i < INTRO_PAGES.length; i++) {
      const dot = this.add.circle(-16 + i * 24, navY - 8, 6, 0x6b4e2e)
        .setStrokeStyle(1.5, 0xd8ab58);
      this.pageDots.push(dot);
      this.cardContainer.add(dot);
    }

    this.pageCounterText = this.add.text(8, navY + 11, '1 / 3', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '11px',
      color: '#d9c19c',
    }).setOrigin(0.5);

    // Primary Next / Go to Map button (right)
    this.nextBtnBg = this.add.rectangle(262, navY, 180, 46, 0x9b4d1f, 1)
      .setStrokeStyle(3, 0xffd778)
      .setInteractive({ useHandCursor: true });
    this.nextBtnText = this.add.text(262, navY, 'SIGUIENTE ▶', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '14px',
      color: '#fff9e6',
      stroke: '#261105',
      strokeThickness: 3,
    }).setOrigin(0.5);

    this.nextBtnBg.on('pointerover', () => {
      const isLast = this.pageIndex >= INTRO_PAGES.length - 1;
      this.nextBtnBg.setFillStyle(isLast ? 0x37944b : 0xba5f26);
      this.nextBtnBg.setScale(1.03);
      this.nextBtnText.setScale(1.03);
    });
    this.nextBtnBg.on('pointerout', () => {
      const isLast = this.pageIndex >= INTRO_PAGES.length - 1;
      this.nextBtnBg.setFillStyle(isLast ? 0x2d7a3e : 0x9b4d1f);
      this.nextBtnBg.setScale(1);
      this.nextBtnText.setScale(1);
    });
    this.nextBtnBg.on('pointerdown', () => this.nextPage());

    this.cardContainer.add([
      skipBtnBg, skipBtnText,
      this.backBtnBg, this.backBtnText,
      this.pageCounterText,
      this.nextBtnBg, this.nextBtnText,
    ]);
  }

  private renderPage(): void {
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
      this.pageDots[i].setFillStyle(active ? 0xffd76a : 0x5c4228);
      this.pageDots[i].setScale(active ? 1.2 : 1);
    }

    this.pageCounterText.setText(`${this.pageIndex + 1} / ${INTRO_PAGES.length}`);

    this.backBtnBg.setVisible(!isFirst);
    this.backBtnText.setVisible(!isFirst);

    this.nextBtnBg.setFillStyle(isLast ? 0x2d7a3e : 0x9b4d1f);
    this.nextBtnBg.setStrokeStyle(3, isLast ? 0xa8ffb8 : 0xffd778);
    this.nextBtnText.setText(isLast ? '¡IR AL MAPA!' : 'SIGUIENTE ▶');
  }

  private nextPage(): void {
    if (this._finishing) return;
    gameAudio.unlockAndStartBgm();
    gameAudio.playSfx('ui');
    if (this.pageIndex < INTRO_PAGES.length - 1) {
      this.pageIndex += 1;
      this.renderPage();
    } else {
      this.goToMap();
    }
  }

  private prevPage(): void {
    if (this._finishing) return;
    if (this.pageIndex > 0) {
      gameAudio.playSfx('ui');
      this.pageIndex -= 1;
      this.renderPage();
    }
  }

  private goToMap(): void {
    if (this._finishing) return;
    this._finishing = true;
    gameAudio.unlockAndStartBgm();
    gameAudio.playSfx('ui');
    this.scene.start('MapScene');
  }

  private layout(w: number, h: number): void {
    const scaleCover = Math.max(w / 1920, h / 1252) * 1.06;
    this.mapBg.setPosition(w / 2, h / 2).setScale(scaleCover);
    this.veil.setPosition(w / 2, h / 2).setSize(w, h);

    // Keep full card comfortably inside desktop, editor pane, and mobile landscape (844x390)
    const padX = w < 900 ? 20 : 36;
    const padY = h < 450 ? 16 : 32;
    const cardScale = Math.min(1, (w - padX) / 760, (h - padY) / 416);
    this.cardContainer.setPosition(w / 2, h / 2).setScale(cardScale);
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    this.animTimer += dt;

    // Gentle parallax drift of map backdrop
    this.mapBg.x = this.scale.width / 2 + Math.sin(this.animTimer * 0.3) * 14;
    this.mapBg.y = this.scale.height / 2 + Math.cos(this.animTimer * 0.22) * 8;

    // Subtle idle bob on Padre Clemente's full-body sprite
    this.clementePose.y = 102 - Math.abs(Math.sin(this.animTimer * 3.2)) * 3.5;
  }
}
