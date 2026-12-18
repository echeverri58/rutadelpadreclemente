import Phaser from 'phaser';
import { campaign, clampResource, markLevelComplete, type LevelId } from '../types';
import { getNodeById } from '../data/mapData';
import { HudOverlay } from '../ui/HudOverlay';
import { gameAudio } from '../audio';

interface PickupItem {
  sprite: Phaser.GameObjects.Image;
  halo: Phaser.GameObjects.Arc;
  kind: 'food' | 'tool' | 'plank' | 'herb';
  vx: number;
  vy: number;
  baseY: number;
  life: number;
  collected: boolean;
}

interface ObstacleObj {
  sprite: Phaser.GameObjects.Image;
  hp: number;
  maxHp: number;
  kind: 'log' | 'rock' | 'rolling' | 'bat' | 'surge';
  vx: number;
  baseY: number;
  phase: number;
  hpBar?: Phaser.GameObjects.Rectangle;
}

interface PlatformObj {
  sprite: Phaser.GameObjects.Image;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'bank' | 'stone' | 'floatlog';
  vx: number;
  minX: number;
  maxX: number;
}

export class LevelScene extends Phaser.Scene {
  private levelId: LevelId = 1;
  private hud!: HudOverlay;

  private worldW = 1280;
  private groundY = 560;

  private bgImage!: Phaser.GameObjects.Image;
  private groundStrip!: Phaser.GameObjects.Graphics;
  private weatherGfx!: Phaser.GameObjects.Graphics;

  // Player state
  private player!: Phaser.GameObjects.Image;
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private px = 140;
  private py = 560;
  private vx = 0;
  private vy = 0;
  private onGround = true;
  private facing = 1;
  private invulnTimer = 0;
  private actionTimer = 0;
  private animTimer = 0;
  private stepTimer = 0;

  // Level-specific entities & progress
  private pickups: PickupItem[] = [];
  private obstacles: ObstacleObj[] = [];
  private platforms: PlatformObj[] = [];
  private bridgePlanks: Phaser.GameObjects.Image[] = [];
  private npcClemente?: Phaser.GameObjects.Image;
  private npcJoaquin?: Phaser.GameObjects.Image;
  private npcMercedes?: Phaser.GameObjects.Image;
  private carryIndicator?: Phaser.GameObjects.Container;
  private carryIcon?: Phaser.GameObjects.Image;
  private carryCountText?: Phaser.GameObjects.Text;
  private goalFlag?: Phaser.GameObjects.Image;

  private progress = 0;
  private targetProgress = 10;
  private carriedCount = 0;
  private timeLeft = 45;
  private spawnTimer = 0;
  private hazardTimer = 0;
  private lastSafeX = 120;
  private lastSafeY = 500;
  private bridgeCrossing = false;

  // Weather particles
  private weatherDrops: Array<{ x: number; y: number; speed: number; len: number }> = [];
  private lightningAlpha = 0;

  // Level 3 animated waterfall (Río Dormilón)
  private waterfallGfx?: Phaser.GameObjects.Graphics;
  private waterfallStreaks: Array<{
    side: 'left' | 'right';
    lane: number;
    t: number;
    speed: number;
    len: number;
    width: number;
    color: number;
    alpha: number;
  }> = [];
  private waterfallMist: Array<{
    u: number;
    v: number;
    vu: number;
    vv: number;
    life: number;
    maxLife: number;
    size: number;
    kind: 'splash' | 'mist';
  }> = [];
  private waterfallRipples: Array<{
    u: number;
    v: number;
    phase: number;
    speed: number;
    width: number;
  }> = [];

  // State overlays
  private finished = false;
  private failed = false;
  private introBanner?: Phaser.GameObjects.Container;
  private endOverlay?: Phaser.GameObjects.Container;

  // Input
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: { W: Phaser.Input.Keyboard.Key; A: Phaser.Input.Keyboard.Key; S: Phaser.Input.Keyboard.Key; D: Phaser.Input.Keyboard.Key };
  private spaceKey!: Phaser.Input.Keyboard.Key;
  private touchLeft = false;
  private touchRight = false;
  private touchJumpJust = false;
  private touchActionJust = false;
  private touchContainer!: Phaser.GameObjects.Container;
  private onResizeBound?: () => void;

  constructor() {
    super('LevelScene');
  }

  init(data: { levelId?: LevelId }): void {
    this.levelId = (data?.levelId || 1) as LevelId;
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
    this.waterfallGfx = undefined;
    this.waterfallStreaks = [];
    this.waterfallMist = [];
    this.waterfallRipples = [];
    this.touchLeft = false;
    this.touchRight = false;
    this.touchJumpJust = false;
    this.touchActionJust = false;
    this.npcClemente = undefined;
    this.npcJoaquin = undefined;
    this.npcMercedes = undefined;
    this.goalFlag = undefined;
    this.carryIndicator = undefined;
    this.endOverlay = undefined;

    // Ensure player enters with healthy Vida if previously depleted
    if (campaign.resources.vida < 35) {
      campaign.resources.vida = 75;
    }
  }

  create(): void {
    const w = this.scale.width;
    const h = this.scale.height;

    this.groundY = Math.round(h * 0.80);
    this.worldW = this.levelId === 3 ? 2250 : this.levelId === 5 ? 2100 : Math.max(1280, w);

    if (window.game) {
      window.game.state.screen = 'playing';
      window.game.state.level = this.levelId;
      window.game.state.score = campaign.score;
      window.game.state.lives = campaign.resources.vida;
    }

    // Background image
    const bgMap: Record<number, string> = {
      1: 'bg_buenos_aires',
      2: 'bg_la_tebaida',
      3: 'bg_el_cruce',
      4: 'bg_la_josefina',
      5: 'bg_el_prodigio',
    };
    this.bgImage = this.add.image(this.worldW / 2, h / 2, bgMap[this.levelId] || 'bg_buenos_aires')
      .setOrigin(0.5)
      .setDepth(0);
    if (this.levelId === 3) {
      this.layoutLevel3Background(w, h);
      this.waterfallGfx = this.add.graphics().setDepth(2).setScrollFactor(0.35, 1);
      this.initLevel3Waterfall();
    } else {
      const bgScale = Math.max(this.worldW / 2048, h / 1024);
      this.bgImage.setScale(bgScale);
    }

    // Subtle ground / river playfield reinforcement
    this.groundStrip = this.add.graphics().setDepth(4);
    this.drawTerrainOverlay(h);

    // Weather overlay graphics (screen-space)
    this.weatherGfx = this.add.graphics().setDepth(200).setScrollFactor(0);
    this.initWeather(w, h);

    // Camera bounds
    this.cameras.main.setBounds(0, 0, this.worldW, h);

    // Player shadow & sprite
    this.px = this.levelId === 4 ? 220 : 120;
    this.py = this.groundY;
    this.vx = 0;
    this.vy = 0;
    this.onGround = true;
    this.facing = 1;

    this.playerShadow = this.add.ellipse(this.px, this.py + 2, 46, 12, 0x000000, 0.36).setDepth(18);
    this.player = this.add.image(this.px, this.py, this.getHeroIdleKey()).setOrigin(0.5, 1).setDepth(25);
    this.syncHeroScale();

    // Level-specific setup
    this.setupLevelContent(h);

    // Camera follow for wide levels (3 & 5)
    if (this.worldW > w) {
      this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    }

    // HUD
    this.hud = new HudOverlay(this, {
      showBackToMap: true,
      onBackToMap: () => this.scene.start('MapScene'),
      objectiveLabel: this.getObjectiveString(),
    });

    // Touch/Click on-screen controls
    this.createTouchControls(w, h);

    // Brief non-blocking intro banner at top-center (auto-fades in 3.2s)
    this.createIntroBanner(w);

    // Keyboard
    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      };
      this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    }

    // Resize listener
    this.onResizeBound = () => this.handleResize(this.scale.width, this.scale.height);
    this.scale.on('resize', this.onResizeBound);
    this.events.once('shutdown', () => {
      if (this.onResizeBound) this.scale.off('resize', this.onResizeBound);
      this.hud.destroy();
    });
  }

  private getHeroIdleKey(): string {
    if (this.levelId === 1 || this.levelId === 5) return 'mateo_idle';
    if (this.levelId === 2 || this.levelId === 4) return 'pedro_idle';
    return 'joaquin_idle';
  }

  private syncHeroScale(): void {
    const targetH = 82;
    const texH = Math.max(1, this.player.height);
    this.player.setScale(targetH / texH);
  }

  private drawTerrainOverlay(h: number): void {
    this.groundStrip.clear();
    if (this.levelId === 3) {
      // River Dormilón water bed with banks on left & right
      this.groundStrip.fillStyle(0x165a72, 0.72);
      this.groundStrip.fillRect(190, this.groundY - 4, this.worldW - 380, h - this.groundY + 12);
      // Left & right rocky banks
      this.groundStrip.fillStyle(0x4b3824, 0.92);
      this.groundStrip.fillRect(0, this.groundY - 12, 200, h - this.groundY + 20);
      this.groundStrip.fillRect(this.worldW - 200, this.groundY - 12, 200, h - this.groundY + 20);
      this.groundStrip.fillStyle(0x3a6b35, 0.95);
      this.groundStrip.fillRect(0, this.groundY - 16, 200, 10);
      this.groundStrip.fillRect(this.worldW - 200, this.groundY - 16, 200, 10);
    } else if (this.levelId === 4) {
      // Río Samaná: left riverbank (0..58% width), wide river (58%..88%), right bank (88%..100%)
      const riverLeft = Math.round(this.worldW * 0.54);
      const riverRight = Math.round(this.worldW * 0.87);
      this.groundStrip.fillStyle(0x523b25, 0.88);
      this.groundStrip.fillRect(0, this.groundY - 6, riverLeft, h - this.groundY + 14);
      this.groundStrip.fillStyle(0x3d6e36, 0.9);
      this.groundStrip.fillRect(0, this.groundY - 10, riverLeft, 8);

      // River water
      this.groundStrip.fillStyle(0x146582, 0.78);
      this.groundStrip.fillRect(riverLeft, this.groundY - 2, riverRight - riverLeft, h - this.groundY + 10);

      // Far right bank
      this.groundStrip.fillStyle(0x523b25, 0.88);
      this.groundStrip.fillRect(riverRight, this.groundY - 6, this.worldW - riverRight, h - this.groundY + 14);
      this.groundStrip.fillStyle(0x3d6e36, 0.9);
      this.groundStrip.fillRect(riverRight, this.groundY - 10, this.worldW - riverRight, 8);
    } else {
      // Dirt/stone trail
      const col = this.levelId === 5 ? 0x3b302a : 0x563d26;
      this.groundStrip.fillStyle(col, 0.72);
      this.groundStrip.fillRect(0, this.groundY - 4, this.worldW, h - this.groundY + 10);
      this.groundStrip.lineStyle(3, 0x2d1e11, 0.8);
      this.groundStrip.lineBetween(0, this.groundY - 4, this.worldW, this.groundY - 4);
    }
  }

  private initWeather(w: number, h: number): void {
    const count = this.levelId === 3 ? 90 : this.levelId === 1 ? 24 : this.levelId === 2 ? 42 : 0;
    for (let i = 0; i < count; i++) {
      this.weatherDrops.push({
        x: Math.random() * w,
        y: Math.random() * h,
        speed: this.levelId === 1 ? 28 + Math.random() * 22 : 420 + Math.random() * 220,
        len: this.levelId === 1 ? 90 + Math.random() * 120 : 16 + Math.random() * 14,
      });
    }
  }

  private setupLevelContent(_h: number): void {
    if (this.levelId === 1) {
      // BUENOS AIRES: Collect 12 provisions in 45s
      this.targetProgress = 12;
      this.timeLeft = 45;
      for (let i = 0; i < 4; i++) {
        this.spawnBuenosAiresItem(240 + i * 220);
      }
    } else if (this.levelId === 2) {
      // LA TEBAIDA: Clear 8 landslide logs/rocks while dodging rolling boulders
      this.targetProgress = 8;
      this.timeLeft = 60;
      this.spawnTebaidaObstacle(420);
      this.spawnTebaidaObstacle(720);
      this.spawnTebaidaObstacle(1020);
    } else if (this.levelId === 3) {
      // EL CRUCE: River Dormilón platforming across stones & floating logs
      this.targetProgress = 100;
      this.timeLeft = 65;
      this.py = this.groundY - 14;
      this.lastSafeX = 110;
      this.lastSafeY = this.groundY - 14;

      // Stepping stones and drifting logs across 200 .. worldW-200
      const specs: Array<{ x: number; yOff: number; kind: 'stone' | 'floatlog'; vx: number; range: number }> = [
        { x: 270, yOff: -6, kind: 'stone', vx: 0, range: 0 },
        { x: 430, yOff: -12, kind: 'floatlog', vx: 55, range: 60 },
        { x: 620, yOff: -4, kind: 'stone', vx: 0, range: 0 },
        { x: 800, yOff: -14, kind: 'floatlog', vx: -65, range: 70 },
        { x: 990, yOff: -8, kind: 'stone', vx: 0, range: 0 },
        { x: 1170, yOff: -12, kind: 'floatlog', vx: 70, range: 75 },
        { x: 1360, yOff: -6, kind: 'stone', vx: 0, range: 0 },
        { x: 1540, yOff: -16, kind: 'floatlog', vx: -72, range: 75 },
        { x: 1730, yOff: -8, kind: 'stone', vx: 0, range: 0 },
        { x: 1910, yOff: -10, kind: 'floatlog', vx: 60, range: 60 },
      ];

      for (const s of specs) {
        const key = s.kind === 'stone' ? 'boulder_rock' : 'fallen_log';
        const sp = this.add.image(s.x, this.groundY + s.yOff, key).setOrigin(0.5, 0.35).setDepth(12);
        if (s.kind === 'stone') {
          sp.setDisplaySize(96, 56);
        } else {
          sp.setDisplaySize(128, 44);
        }
        this.platforms.push({
          sprite: sp,
          x: s.x,
          y: this.groundY + s.yOff - 10,
          w: s.kind === 'stone' ? 92 : 122,
          h: 28,
          kind: s.kind,
          vx: s.vx,
          minX: s.x - s.range,
          maxX: s.x + s.range,
        });
      }

      // Goal flag on right bank
      this.goalFlag = this.add.image(this.worldW - 95, this.groundY - 14, 'ui_flag')
        .setOrigin(0.5, 1)
        .setDisplaySize(54, 62)
        .setDepth(16);
    } else if (this.levelId === 4) {
      // LA JOSEFINA: Gather 6 floating planks and build bridge across Río Samaná
      this.targetProgress = 6;
      this.timeLeft = 65;

      // Padre Clemente & Don Joaquín waiting on left bank
      this.npcClemente = this.add.image(68, this.groundY - 4, 'clemente_staff').setOrigin(0.5, 1).setDepth(20);
      this.npcClemente.setScale(80 / Math.max(1, this.npcClemente.height));
      this.npcJoaquin = this.add.image(132, this.groundY - 4, 'joaquin_idle').setOrigin(0.5, 1).setDepth(20);
      this.npcJoaquin.setScale(80 / Math.max(1, this.npcJoaquin.height));

      // Bridge anchor marker
      const riverLeft = Math.round(this.worldW * 0.54);
      this.add.text(riverLeft + 4, this.groundY - 72, '⬇ PUENTE', {
        fontFamily: 'Silkscreen, monospace',
        fontSize: '12px',
        color: '#ffdf8c',
        stroke: '#1a0f06',
        strokeThickness: 3,
      }).setOrigin(0.5).setDepth(22);

      // Carry indicator above player
      this.createCarryIndicator('item_planks');

      // Initial planks along riverbank
      this.spawnJosefinaPlank(290);
      this.spawnJosefinaPlank(440);
    } else if (this.levelId === 5) {
      // EL PRODIGIO: Cavern exploration, gather 6 medicinal herbs & return to Doña Mercedes
      this.targetProgress = 6;
      this.timeLeft = 75;

      // Doña Mercedes camp on the left
      this.npcMercedes = this.add.image(96, this.groundY - 2, 'mercedes_brew').setOrigin(0.5, 1).setDepth(20);
      this.npcMercedes.setScale(84 / Math.max(1, this.npcMercedes.height));
      this.add.text(96, this.groundY - 96, 'CAMPAMENTO\nDOÑA MERCEDES', {
        fontFamily: 'Silkscreen, monospace',
        fontSize: '10px',
        color: '#a8ffb8',
        align: 'center',
        stroke: '#1a0f06',
        strokeThickness: 3,
      }).setOrigin(0.5).setDepth(22);

      this.createCarryIndicator('medicinal_plant');

      // Spawn 6 medicinal plants throughout the cavern
      const herbXs = [520, 820, 1120, 1400, 1680, 1920];
      for (const hx of herbXs) {
        const halo = this.add.circle(hx, this.groundY - 24, 24, 0x8dff70, 0.25).setDepth(14);
        const sp = this.add.image(hx, this.groundY - 2, 'medicinal_plant').setOrigin(0.5, 1).setDisplaySize(54, 54).setDepth(16);
        this.pickups.push({
          sprite: sp,
          halo,
          kind: 'herb',
          vx: 0,
          vy: 0,
          baseY: this.groundY - 2,
          life: 999,
          collected: false,
        });
      }

      // Spawn patrolling cave bats
      const batXs = [640, 1020, 1340, 1640, 1860];
      for (let i = 0; i < batXs.length; i++) {
        const sp = this.add.image(batXs[i], this.groundY - 125, 'bat_cave').setDisplaySize(66, 48).setDepth(22);
        this.obstacles.push({
          sprite: sp,
          hp: 1,
          maxHp: 1,
          kind: 'bat',
          vx: i % 2 === 0 ? -95 : 95,
          baseY: this.groundY - 115 - (i % 2) * 35,
          phase: i * 1.4,
        });
      }
    }
  }

  private createCarryIndicator(iconKey: string): void {
    this.carryIndicator = this.add.container(this.px, this.py - 96).setDepth(40).setVisible(false);
    const pill = this.add.rectangle(0, 0, 56, 26, 0x24160b, 0.9).setStrokeStyle(2, 0xffd76a);
    this.carryIcon = this.add.image(-12, 0, iconKey).setDisplaySize(20, 20);
    this.carryCountText = this.add.text(12, 0, 'x1', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '12px',
      color: '#ffdf8c',
    }).setOrigin(0.5);
    this.carryIndicator.add([pill, this.carryIcon, this.carryCountText]);
  }

  private createIntroBanner(w: number): void {
    const info = getNodeById(this.levelId);
    const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
    const hint = isTouch ? info.controlsHintTouch : info.controlsHintDesktop;

    this.introBanner = this.add.container(w / 2, 108).setDepth(300).setScrollFactor(0, 0, true);
    const bg = this.add.rectangle(0, 0, Math.min(w - 32, 540), 74, 0x24160b, 0.92).setStrokeStyle(2.5, 0xd8ab58);
    const t1 = this.add.text(0, -16, `${info.name} — ${info.heroName}`, {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '13px',
      color: '#ffdf8c',
    }).setOrigin(0.5);
    const t2 = this.add.text(0, 6, info.goalText, {
      fontFamily: 'VarelaRound, sans-serif',
      fontSize: '12px',
      color: '#f5e8d0',
      align: 'center',
      wordWrap: { width: Math.min(w - 64, 500) },
    }).setOrigin(0.5);
    const t3 = this.add.text(0, 26, hint, {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '10px',
      color: '#c8d6a0',
    }).setOrigin(0.5);

    this.introBanner.add([bg, t1, t2, t3]);
    this.introBanner.setScrollFactor(0, 0, true);

    this.time.delayedCall(3400, () => {
      if (this.introBanner) {
        this.tweens.add({
          targets: this.introBanner,
          alpha: 0,
          duration: 450,
          onComplete: () => this.introBanner?.destroy(),
        });
      }
    });
  }

  private createTouchControls(w: number, h: number): void {
    this.touchContainer = this.add.container(0, 0).setDepth(400);

    const makeBtn = (x: number, y: number, label: string, fill: number, onDown: () => void, onUp?: () => void, iconKey?: string) => {
      const bg = this.add.circle(x, y, 30, fill, 0.86)
        .setStrokeStyle(3, 0xd8ab58)
        .setInteractive({ useHandCursor: true })
        .setScrollFactor(0);

      let inner: Phaser.GameObjects.GameObject;
      if (iconKey) {
        inner = this.add.image(x, y, iconKey).setDisplaySize(30, 30).setScrollFactor(0);
      } else {
        inner = this.add.text(x, y, label, {
          fontFamily: 'VarelaRound, sans-serif',
          fontSize: '24px',
          fontStyle: 'bold',
          color: '#fff8e6',
        }).setOrigin(0.5).setScrollFactor(0);
      }

      bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event?.stopPropagation();
        bg.setScale(0.92);
        onDown();
      });
      const release = () => {
        bg.setScale(1);
        onUp?.();
      };
      bg.on('pointerup', release);
      bg.on('pointerout', release);

      this.touchContainer.add([bg, inner]);
      return { bg, inner };
    };

    const yPos = h - 46;
    makeBtn(48, yPos, '◄', 0x3b2413, () => { this.touchLeft = true; }, () => { this.touchLeft = false; });
    makeBtn(122, yPos, '►', 0x3b2413, () => { this.touchRight = true; }, () => { this.touchRight = false; });

    if (this.levelId === 2) {
      makeBtn(w - 122, yPos, '▲', 0x2d5e3a, () => { this.touchJumpJust = true; });
      makeBtn(w - 48, yPos, '', 0x9b431c, () => { this.touchActionJust = true; }, undefined, 'ui_axe');
    } else {
      makeBtn(w - 52, yPos, '▲', 0x2d5e3a, () => { this.touchJumpJust = true; this.touchActionJust = true; });
    }

    this.touchContainer.setScrollFactor(0, 0, true);
  }

  private handleResize(w: number, h: number): void {
    this.hud.layout(w, h);
    this.touchContainer.destroy(true);
    this.createTouchControls(w, h);
    this.cameras.main.setBounds(0, 0, this.worldW, h);
    if (this.levelId === 3 && this.bgImage) {
      this.layoutLevel3Background(w, h);
    }
  }

  private getObjectiveString(): string {
    const t = Math.max(0, Math.ceil(this.timeLeft));
    if (this.levelId === 1) return `Provisiones: ${this.progress}/${this.targetProgress} · ${t}s`;
    if (this.levelId === 2) return `Derrumbe: ${this.progress}/${this.targetProgress}`;
    if (this.levelId === 3) {
      const pct = Math.min(100, Math.round((this.px / (this.worldW - 140)) * 100));
      return `Río Dormilón: ${pct}%`;
    }
    if (this.levelId === 4) return `Puente Samaná: ${this.progress}/${this.targetProgress}`;
    return `Plantas: ${this.progress}/${this.targetProgress} (Llevas: ${this.carriedCount})`;
  }

  private spawnBuenosAiresItem(x?: number): void {
    const ix = x ?? Phaser.Math.Between(110, this.worldW - 110);
    const roll = Math.random();
    const kind: 'food' | 'tool' = roll < 0.65 ? 'food' : 'tool';
    const key = kind === 'food' ? (Math.random() < 0.6 ? 'item_sack' : 'ui_food') : (Math.random() < 0.5 ? 'item_toolbox' : 'item_satchel');
    const y = this.groundY - Phaser.Math.Between(14, 96);

    const halo = this.add.circle(ix, y - 16, 24, kind === 'food' ? 0xffd76a : 0x70c7ff, 0.28).setDepth(14);
    const sp = this.add.image(ix, y, key).setOrigin(0.5, 1).setDisplaySize(44, 44).setDepth(16);
    this.pickups.push({
      sprite: sp,
      halo,
      kind,
      vx: 0,
      vy: 0,
      baseY: y,
      life: 9.5,
      collected: false,
    });
  }

  private spawnTebaidaObstacle(x?: number): void {
    const ox = x ?? Phaser.Math.Between(280, this.worldW - 120);
    const isLog = Math.random() < 0.55;
    const sp = this.add.image(ox, this.groundY, isLog ? 'fallen_log' : 'boulder_rock')
      .setOrigin(0.5, 1)
      .setDisplaySize(isLog ? 96 : 70, isLog ? 54 : 66)
      .setDepth(17);
    const hpBar = this.add.rectangle(ox, this.groundY - 72, 48, 7, 0x5be37d).setStrokeStyle(1, 0x1a0f06).setDepth(19);
    this.obstacles.push({
      sprite: sp,
      hp: 2,
      maxHp: 2,
      kind: isLog ? 'log' : 'rock',
      vx: 0,
      baseY: this.groundY,
      phase: 0,
      hpBar,
    });
  }

  private spawnJosefinaPlank(x?: number): void {
    const riverLeft = Math.round(this.worldW * 0.54);
    const px = x ?? Phaser.Math.Between(190, riverLeft - 60);
    const y = this.groundY - 8;
    const halo = this.add.circle(px, y - 14, 24, 0xffd76a, 0.3).setDepth(14);
    const sp = this.add.image(px, y, 'item_planks').setOrigin(0.5, 1).setDisplaySize(50, 42).setDepth(16);
    this.pickups.push({
      sprite: sp,
      halo,
      kind: 'plank',
      vx: 0,
      vy: 0,
      baseY: y,
      life: 16,
      collected: false,
    });
  }

  private damagePlayer(amount: number, msg?: string): void {
    if (this.invulnTimer > 0 || this.finished || this.failed) return;
    this.invulnTimer = 1.1;
    campaign.resources.vida = clampResource(campaign.resources.vida - amount);
    this.hud.refreshValues();
    gameAudio.playSfx('hurt');
    this.cameras.main.shake(150, 0.008);
    this.player.setTint(0xff5555).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(180, () => {
      if (this.player?.active) this.player.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    });
    if (msg) this.spawnFloatingText(this.px, this.py - 88, msg, '#ff8e72');

    if (campaign.resources.vida <= 0) {
      this.showRetryOverlay('¡La expedición necesita un respiro!');
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color = '#ffdf8c'): void {
    const t = this.add.text(x, y, text, {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '13px',
      color,
      stroke: '#1a0f06',
      strokeThickness: 3,
    }).setOrigin(0.5).setDepth(90);
    this.tweens.add({
      targets: t,
      y: y - 42,
      alpha: 0,
      duration: 850,
      onComplete: () => t.destroy(),
    });
  }

  private spawnBurst(x: number, y: number, color: number, count = 8): void {
    for (let i = 0; i < count; i++) {
      const p = this.add.rectangle(x, y, 7, 7, color).setDepth(85);
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const dist = 26 + Math.random() * 34;
      this.tweens.add({
        targets: p,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist - 12,
        alpha: 0,
        scale: 0.2,
        duration: 420,
        onComplete: () => p.destroy(),
      });
    }
  }

  public forceComplete(): void {
    if (this.finished) return;
    this.completeLevel();
  }

  private completeLevel(): void {
    if (this.finished) return;
    this.finished = true;
    gameAudio.playSfx('victory');

    // Reward resources & mark level done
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
    const panel = this.add.rectangle(0, 0, 440, 210, 0x26170b, 0.95).setStrokeStyle(3, 0x62e37d);
    const title = this.add.text(0, -64, `¡${info.shortName.toUpperCase()} SUPERADO!`, {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '18px',
      color: '#8effa4',
      stroke: '#140b05',
      strokeThickness: 4,
    }).setOrigin(0.5);

    const sub = this.add.text(0, -16, 'La expedición avanza hacia San Luis.\n+15 Ánimo · +10 Comida · +10 Herramientas', {
      fontFamily: 'VarelaRound, sans-serif',
      fontSize: '15px',
      color: '#f5e8d0',
      align: 'center',
    }).setOrigin(0.5);

    const btnBg = this.add.rectangle(0, 56, 230, 48, 0x2d7a3e)
      .setStrokeStyle(3, 0xa8ffb8)
      .setInteractive({ useHandCursor: true })
      .setScrollFactor(0);
    const btnTxt = this.add.text(0, 56, 'VOLVER AL MAPA', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '14px',
      color: '#ffffff',
    }).setOrigin(0.5).setScrollFactor(0);

    btnBg.on('pointerdown', () => {
      gameAudio.playSfx('ui');
      this.scene.start('MapScene');
    });

    this.endOverlay.add([panel, title, sub, btnBg, btnTxt]);
    this.endOverlay.setScrollFactor(0, 0, true);
  }

  private showRetryOverlay(reason: string): void {
    if (this.failed || this.finished) return;
    this.failed = true;
    const w = this.scale.width;
    const h = this.scale.height;

    this.endOverlay = this.add.container(w / 2, h / 2).setDepth(600).setScrollFactor(0, 0, true);
    const panel = this.add.rectangle(0, 0, 420, 195, 0x2a140d, 0.95).setStrokeStyle(3, 0xe87354);
    const title = this.add.text(0, -54, '¡CASI LO LOGRAS!', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '18px',
      color: '#ffb096',
    }).setOrigin(0.5);
    const sub = this.add.text(0, -14, reason, {
      fontFamily: 'VarelaRound, sans-serif',
      fontSize: '15px',
      color: '#f5e8d0',
      align: 'center',
    }).setOrigin(0.5);

    const retryBg = this.add.rectangle(-86, 52, 152, 44, 0x9b4d1f)
      .setStrokeStyle(2.5, 0xffd778)
      .setInteractive({ useHandCursor: true })
      .setScrollFactor(0);
    const retryTxt = this.add.text(-86, 52, 'REINTENTAR', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '13px',
      color: '#ffffff',
    }).setOrigin(0.5).setScrollFactor(0);
    retryBg.on('pointerdown', () => {
      campaign.resources.vida = 80;
      gameAudio.playSfx('ui');
      this.scene.restart({ levelId: this.levelId });
    });

    const mapBg = this.add.rectangle(86, 52, 140, 44, 0x4a311c)
      .setStrokeStyle(2.5, 0xc89b52)
      .setInteractive({ useHandCursor: true })
      .setScrollFactor(0);
    const mapTxt = this.add.text(86, 52, 'IR AL MAPA', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '13px',
      color: '#fff3d4',
    }).setOrigin(0.5).setScrollFactor(0);
    mapBg.on('pointerdown', () => {
      campaign.resources.vida = 75;
      gameAudio.playSfx('ui');
      this.scene.start('MapScene');
    });

    this.endOverlay.add([panel, title, sub, retryBg, retryTxt, mapBg, mapTxt]);
    this.endOverlay.setScrollFactor(0, 0, true);
  }

  private performAxeSwing(): void {
    if (this.actionTimer > 0) return;
    this.actionTimer = 0.28;
    gameAudio.playSfx('chop');
    this.player.setTexture('pedro_axe');
    this.syncHeroScale();

    // Hit nearby logs/rocks in front of Pedro
    const hitX = this.px + this.facing * 52;
    let hitAny = false;
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const ob = this.obstacles[i];
      if (ob.kind !== 'log' && ob.kind !== 'rock') continue;
      if (Math.abs(ob.sprite.x - hitX) < 76) {
        hitAny = true;
        ob.hp -= 1;
        this.spawnBurst(ob.sprite.x, ob.sprite.y - 26, ob.kind === 'log' ? 0xb8763c : 0x9ca3a8, 7);
        this.cameras.main.shake(90, 0.005);
        if (ob.hpBar) ob.hpBar.width = Math.max(0, 48 * (ob.hp / ob.maxHp));
        if (ob.hp <= 0) {
          ob.sprite.destroy();
          ob.hpBar?.destroy();
          this.obstacles.splice(i, 1);
          this.progress += 1;
          campaign.score += 40;
          this.spawnFloatingText(hitX, this.py - 84, `¡DESPEJADO! ${this.progress}/${this.targetProgress}`, '#8effa4');
          if (this.progress >= this.targetProgress) {
            this.completeLevel();
            return;
          }
        }
        break;
      }
    }
    if (!hitAny) {
      this.spawnBurst(hitX, this.py - 36, 0xffe4a0, 4);
    }
  }

  private placeBridgePlank(): void {
    if (this.carriedCount <= 0) return;
    this.carriedCount -= 1;
    this.progress += 1;
    this.actionTimer = 0.35;
    gameAudio.playSfx('build');
    this.player.setTexture('pedro_hammer');
    this.syncHeroScale();

    const riverLeft = Math.round(this.worldW * 0.54);
    const riverRight = Math.round(this.worldW * 0.87);
    const segW = (riverRight - riverLeft) / this.targetProgress;
    const bx = riverLeft + (this.progress - 0.5) * segW;

    const plank = this.add.image(bx, this.groundY - 4, 'item_planks')
      .setOrigin(0.5, 0.5)
      .setDisplaySize(segW + 10, 22)
      .setDepth(15);
    this.bridgePlanks.push(plank);
    this.spawnBurst(bx, this.groundY - 12, 0xe8b551, 8);
    this.spawnFloatingText(bx, this.groundY - 56, `Puente ${this.progress}/${this.targetProgress}`, '#ffdf8c');

    if (this.progress >= this.targetProgress) {
      // Trigger celebratory crossing with Padre Clemente & Don Joaquín!
      this.bridgeCrossing = true;
      this.spawnFloatingText(riverLeft + 90, this.groundY - 96, '¡PUENTE LISTO! ¡CRUZAMOS!', '#8effa4');
    }
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    this.animTimer += dt;
    this.updateWeather(dt);
    if (this.levelId === 3) {
      this.updateLevel3Waterfall(dt);
    }

    if (this.finished || this.failed) {
      if (Phaser.Input.Keyboard.JustDown(this.spaceKey)) {
        if (this.finished) this.scene.start('MapScene');
        else this.scene.restart({ levelId: this.levelId });
      }
      return;
    }

    // Bridge victory march sequence in Level 4
    if (this.bridgeCrossing) {
      const targetX = this.worldW - 64;
      this.px += 195 * dt;
      if (this.npcClemente) this.npcClemente.x = Math.min(targetX - 88, this.npcClemente.x + 195 * dt);
      if (this.npcJoaquin) this.npcJoaquin.x = Math.min(targetX - 44, this.npcJoaquin.x + 195 * dt);
      const fr = Math.floor(this.animTimer * 8) % 2;
      this.player.setPosition(this.px, this.groundY).setFlipX(false).setTexture(fr === 0 ? 'pedro_walk1' : 'pedro_walk2');
      this.syncHeroScale();
      this.playerShadow.setPosition(this.px, this.groundY + 2);
      if (this.px >= targetX) {
        this.completeLevel();
      }
      return;
    }

    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.actionTimer > 0) this.actionTimer -= dt;

    // Timer for Level 1
    if (this.levelId === 1) {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        this.showRetryOverlay('¡Se acabó el tiempo en la montaña!');
        return;
      }
    }

    // Movement input
    const left = !!(this.cursors?.left.isDown || this.wasd?.A.isDown || this.touchLeft);
    const right = !!(this.cursors?.right.isDown || this.wasd?.D.isDown || this.touchRight);
    const jumpKey = Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
      Phaser.Input.Keyboard.JustDown(this.wasd.W) ||
      (this.levelId !== 2 && Phaser.Input.Keyboard.JustDown(this.spaceKey)) ||
      this.touchJumpJust;
    const actionKey = Phaser.Input.Keyboard.JustDown(this.spaceKey) || this.touchActionJust;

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
      gameAudio.playSfx('jump', { volume: 0.5 });
    }

    if (this.levelId === 2 && actionKey) {
      this.performAxeSwing();
    }

    // Physics integration
    this.vy += 1280 * dt;
    this.px += this.vx * dt;
    this.py += this.vy * dt;

    // Level-specific horizontal bounds & platform collisions
    if (this.levelId === 3) {
      this.updateLevel3Platforms(dt);
    } else if (this.levelId === 4) {
      const riverLeft = Math.round(this.worldW * 0.54);
      this.px = Phaser.Math.Clamp(this.px, 44, riverLeft - 8);
      if (this.py >= this.groundY) {
        this.py = this.groundY;
        this.vy = 0;
        this.onGround = true;
      }
      // Build bridge when near river edge carrying a plank
      if (this.carriedCount > 0 && this.px >= riverLeft - 68) {
        this.placeBridgePlank();
      }
    } else {
      this.px = Phaser.Math.Clamp(this.px, 40, this.worldW - 40);
      if (this.py >= this.groundY) {
        this.py = this.groundY;
        this.vy = 0;
        this.onGround = true;
      }
    }

    // Update level-specific gameplay loops
    if (this.levelId === 1) this.updateLevel1(dt);
    else if (this.levelId === 2) this.updateLevel2(dt);
    else if (this.levelId === 4) this.updateLevel4(dt);
    else if (this.levelId === 5) this.updateLevel5(dt);

    // Update hero animation & position
    this.updateHeroSprite(dt);

    // Update carry indicator
    if (this.carryIndicator && this.carryCountText) {
      this.carryIndicator.setVisible(this.carriedCount > 0);
      this.carryIndicator.setPosition(this.px, this.py - 96);
      this.carryCountText.setText(`x${this.carriedCount}`);
    }

    // Update HUD & window.game state
    this.hud.setObjective(this.getObjectiveString());
    if (window.game) {
      window.game.state.player = { x: Math.round(this.px), y: Math.round(this.py) };
      window.game.state.score = campaign.score;
      window.game.state.lives = campaign.resources.vida;
    }
  }

  private updateHeroSprite(dt: number): void {
    this.player.setPosition(this.px, this.py);
    this.player.setFlipX(this.facing < 0);
    this.playerShadow.setPosition(this.px, this.levelId === 3 ? this.py + 2 : this.groundY + 2);
    this.playerShadow.setAlpha(this.onGround ? 0.36 : 0.16);

    if (this.actionTimer > 0) return;

    const moving = Math.abs(this.vx) > 20;
    const fr = Math.floor(this.animTimer * 8) % 2;

    if (this.levelId === 1 || this.levelId === 5) {
      this.player.setTexture(moving ? (fr === 0 ? 'mateo_idle' : 'mateo_walk2') : 'mateo_idle');
    } else if (this.levelId === 2) {
      this.player.setTexture(moving ? (fr === 0 ? 'pedro_walk1' : 'pedro_walk2') : 'pedro_idle');
    } else if (this.levelId === 3) {
      this.player.setTexture(moving ? (fr === 0 ? 'joaquin_walk1' : 'joaquin_walk2') : 'joaquin_idle');
    } else if (this.levelId === 4) {
      if (this.carriedCount > 0) {
        this.player.setTexture('pedro_log');
      } else {
        this.player.setTexture(moving ? (fr === 0 ? 'pedro_walk1' : 'pedro_walk2') : 'pedro_idle');
      }
    }
    this.syncHeroScale();

    if (moving && this.onGround) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = 0.24;
        gameAudio.playSfx('step', { volume: 0.22, jitter: 0.12 });
      }
    }
  }

  private updateLevel1(dt: number): void {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.pickups.length < 5) {
      this.spawnTimer = 1.15;
      this.spawnBuenosAiresItem();
    }

    // Occasional rolling stone bump on trail
    this.hazardTimer -= dt;
    if (this.hazardTimer <= 0) {
      this.hazardTimer = 3.2;
      const fromRight = Math.random() < 0.5;
      const sp = this.add.image(fromRight ? this.worldW + 30 : -30, this.groundY, 'boulder_rock')
        .setOrigin(0.5, 1)
        .setDisplaySize(46, 46)
        .setDepth(20);
      this.obstacles.push({
        sprite: sp,
        hp: 1,
        maxHp: 1,
        kind: 'rolling',
        vx: fromRight ? -210 : 210,
        baseY: this.groundY,
        phase: 0,
      });
    }

    // Update pickups
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.life -= dt;
      p.sprite.y = p.baseY + Math.sin(this.animTimer * 5 + i) * 5;
      p.halo.setPosition(p.sprite.x, p.sprite.y - 18);

      if (Math.hypot(p.sprite.x - this.px, p.sprite.y - 18 - (this.py - 36)) < 54) {
        gameAudio.playSfx('pickup');
        this.spawnBurst(p.sprite.x, p.sprite.y - 20, 0xffd76a, 7);
        if (p.kind === 'food') campaign.resources.comida = clampResource(campaign.resources.comida + 4);
        else campaign.resources.herramientas = clampResource(campaign.resources.herramientas + 4);
        campaign.score += 30;
        this.progress += 1;
        this.hud.refreshValues();
        this.spawnFloatingText(p.sprite.x, p.sprite.y - 46, '+1 Provisión');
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

  private updateLevel2(dt: number): void {
    // Keep landslide obstacles populated until cleared
    const staticCount = this.obstacles.filter((o) => o.kind === 'log' || o.kind === 'rock').length;
    if (staticCount < 3 && this.progress + staticCount < this.targetProgress) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = 0.8;
        this.spawnTebaidaObstacle();
      }
    }

    // Rolling boulders from right hillside
    this.hazardTimer -= dt;
    if (this.hazardTimer <= 0) {
      this.hazardTimer = 2.6;
      const sp = this.add.image(this.worldW + 30, this.groundY, 'boulder_rock')
        .setOrigin(0.5, 1)
        .setDisplaySize(52, 52)
        .setDepth(21);
      this.obstacles.push({
        sprite: sp,
        hp: 1,
        maxHp: 1,
        kind: 'rolling',
        vx: -235,
        baseY: this.groundY,
        phase: 0,
      });
    }

    this.updateRollingHazards(dt);
  }

  private updateRollingHazards(dt: number): void {
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const ob = this.obstacles[i];
      if (ob.kind !== 'rolling') continue;
      ob.sprite.x += ob.vx * dt;
      ob.sprite.rotation += (ob.vx / 28) * dt;

      if (Math.hypot(ob.sprite.x - this.px, ob.sprite.y - 24 - (this.py - 32)) < 44) {
        this.damagePlayer(12, '¡Cuidado con la roca!');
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

  private updateLevel3Platforms(dt: number): void {
    this.px = Phaser.Math.Clamp(this.px, 34, this.worldW - 40);
    this.onGround = false;

    // Left bank (0..200) and Right bank (worldW-200..worldW)
    const bankY = this.groundY - 14;
    if ((this.px <= 198 || this.px >= this.worldW - 198) && this.py >= bankY && this.vy >= 0) {
      this.py = bankY;
      this.vy = 0;
      this.onGround = true;
      this.lastSafeX = this.px;
      this.lastSafeY = bankY;
    }

    // Move floating logs & check landing
    for (const pl of this.platforms) {
      if (pl.kind === 'floatlog') {
        pl.x += pl.vx * dt;
        if (pl.x < pl.minX) { pl.x = pl.minX; pl.vx = Math.abs(pl.vx); }
        if (pl.x > pl.maxX) { pl.x = pl.maxX; pl.vx = -Math.abs(pl.vx); }
        pl.sprite.x = pl.x;
      }

      const halfW = pl.w / 2 + 10;
      if (
        this.vy >= 0 &&
        this.px >= pl.x - halfW &&
        this.px <= pl.x + halfW &&
        this.py >= pl.y - 12 &&
        this.py <= pl.y + 22
      ) {
        this.py = pl.y;
        this.vy = 0;
        this.onGround = true;
        if (pl.kind === 'floatlog') {
          // Gentle river current + log drift
          this.px += (pl.vx - 18) * dt;
        } else {
          this.lastSafeX = pl.x;
          this.lastSafeY = pl.y;
        }
      }
    }

    // Rain wind slight push while airborne
    if (!this.onGround) {
      this.px -= 22 * dt;
    }

    // Fell into Río Dormilón
    if (this.py > this.groundY + 56) {
      gameAudio.playSfx('splash');
      this.spawnBurst(this.px, this.groundY + 6, 0x7be0ff, 10);
      this.damagePlayer(12, '¡Al agua!');
      this.px = this.lastSafeX;
      this.py = this.lastSafeY - 12;
      this.vy = 0;
    }

    // Reached right bank goal!
    if (this.px >= this.worldW - 140 && this.onGround) {
      this.completeLevel();
    }
  }

  private updateLevel4(dt: number): void {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.pickups.length < 3) {
      this.spawnTimer = 1.6;
      this.spawnJosefinaPlank();
    }

    // Occasional river surge driftwood to jump over
    this.hazardTimer -= dt;
    if (this.hazardTimer <= 0) {
      this.hazardTimer = 3.6;
      const riverLeft = Math.round(this.worldW * 0.54);
      const sp = this.add.image(riverLeft + 20, this.groundY, 'boulder_rock')
        .setOrigin(0.5, 1)
        .setDisplaySize(44, 44)
        .setDepth(20);
      this.obstacles.push({
        sprite: sp,
        hp: 1,
        maxHp: 1,
        kind: 'rolling',
        vx: -190,
        baseY: this.groundY,
        phase: 0,
      });
    }

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.sprite.y = p.baseY + Math.sin(this.animTimer * 4.5 + i) * 4;
      p.halo.setPosition(p.sprite.x, p.sprite.y - 14);

      if (this.carriedCount < 2 && Math.hypot(p.sprite.x - this.px, p.sprite.y - 14 - (this.py - 32)) < 54) {
        this.carriedCount += 1;
        gameAudio.playSfx('pickup');
        this.spawnBurst(p.sprite.x, p.sprite.y - 16, 0xffd76a, 6);
        this.spawnFloatingText(p.sprite.x, p.sprite.y - 46, '¡Tabla! Llévala al puente');
        p.sprite.destroy();
        p.halo.destroy();
        this.pickups.splice(i, 1);
      }
    }

    this.updateRollingHazards(dt);
  }

  private updateLevel5(dt: number): void {
    // Patrolling cave bats
    for (const ob of this.obstacles) {
      if (ob.kind !== 'bat') continue;
      ob.sprite.x += ob.vx * dt;
      ob.sprite.y = ob.baseY + Math.sin(this.animTimer * 3.6 + ob.phase) * 44;
      ob.sprite.setFlipX(ob.vx > 0);
      if (ob.sprite.x < 320) ob.vx = Math.abs(ob.vx);
      if (ob.sprite.x > this.worldW - 80) ob.vx = -Math.abs(ob.vx);

      if (Math.hypot(ob.sprite.x - this.px, ob.sprite.y - (this.py - 40)) < 46) {
        this.damagePlayer(12, '¡Murciélago!');
      }
    }

    // Collect medicinal herbs (carry up to 3)
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.sprite.y = p.baseY + Math.sin(this.animTimer * 4 + i) * 3;
      p.halo.setPosition(p.sprite.x, p.sprite.y - 22);

      if (this.carriedCount < 3 && Math.hypot(p.sprite.x - this.px, p.sprite.y - 20 - (this.py - 34)) < 56) {
        this.carriedCount += 1;
        gameAudio.playSfx('pickup');
        this.spawnBurst(p.sprite.x, p.sprite.y - 24, 0x8dff70, 8);
        this.spawnFloatingText(p.sprite.x, p.sprite.y - 52, '¡Planta medicinal!', '#a8ffb8');
        p.sprite.destroy();
        p.halo.destroy();
        this.pickups.splice(i, 1);
      }
    }

    // Deliver herbs to Doña Mercedes camp on the left
    if (this.carriedCount > 0 && this.px <= 175) {
      const delivered = this.carriedCount;
      this.carriedCount = 0;
      this.progress += delivered;
      campaign.resources.vida = clampResource(campaign.resources.vida + delivered * 6);
      campaign.score += delivered * 50;
      this.hud.refreshValues();
      gameAudio.playSfx('build');
      this.spawnBurst(110, this.groundY - 40, 0x8dff70, 12);
      this.spawnFloatingText(120, this.groundY - 84, `+${delivered} Curación`, '#8effa4');

      if (this.progress >= this.targetProgress) {
        this.completeLevel();
      }
    }
  }

  private updateWeather(dt: number): void {
    this.weatherGfx.clear();
    const w = this.scale.width;
    const h = this.scale.height;

    if (this.levelId === 1) {
      // Drifting mountain mist
      this.weatherGfx.fillStyle(0xffffff, 0.12);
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
      this.weatherGfx.lineStyle(this.levelId === 3 ? 2 : 1.5, 0xc8e8ff, alpha);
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
        if (Math.random() < 0.004) this.lightningAlpha = 0.28;
        if (this.lightningAlpha > 0) {
          this.weatherGfx.fillStyle(0xe8f4ff, this.lightningAlpha);
          this.weatherGfx.fillRect(0, 0, w, h);
          this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 1.4);
        }
      }
    }
  }

  private layoutLevel3Background(w: number, h: number): void {
    const parallax = 0.35;
    const spanW = w + parallax * Math.max(0, this.worldW - w);
    const bgScale = Math.max(spanW / 2048, h / 1024);
    this.bgImage
      .setPosition(spanW / 2, h / 2)
      .setScale(bgScale)
      .setScrollFactor(parallax, 1);
  }

  private initLevel3Waterfall(): void {
    this.waterfallStreaks = [];
    this.waterfallMist = [];
    this.waterfallRipples = [];

    const palette = [0xffffff, 0xe4fbff, 0xb8f0fa, 0x8adcf0];
    // 22 falling water streaks on the left plume, 22 on the right plume
    for (const side of ['left', 'right'] as const) {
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
          alpha: 0.42 + Math.random() * 0.36,
        });
      }
    }

    // Splash droplets & rising mist puffs along the base of the cascade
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
        kind: isMist ? 'mist' : 'splash',
      });
    }

    // Subtle expanding whitewater ripples in the pool just below the waterfall
    for (let i = 0; i < 10; i++) {
      this.waterfallRipples.push({
        u: 0.34 + (i / 9) * 0.32 + (Math.random() - 0.5) * 0.02,
        v: 0.768 + Math.random() * 0.04,
        phase: Math.random() * Math.PI * 2,
        speed: 2.2 + Math.random() * 1.4,
        width: 14 + Math.random() * 20,
      });
    }
  }

  private getWaterfallPlumeU(side: 'left' | 'right', lane: number, t: number): number {
    const curve = Math.pow(Math.max(0, Math.min(1, t)), 1.15);
    if (side === 'left') {
      const outer = 0.436 - 0.106 * curve;
      const inner = 0.486 - 0.008 * Math.sin(t * Math.PI) + 0.004 * t;
      return outer + (inner - outer) * lane;
    }
    const inner = 0.518 + 0.012 * Math.sin(t * Math.PI) + 0.005 * t;
    const outer = 0.562 + 0.100 * curve;
    return inner + (outer - inner) * lane;
  }

  private updateLevel3Waterfall(dt: number): void {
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
    const wx = (u: number) => Math.round(bgLeft + u * bgW);
    const wy = (v: number) => Math.round(bgTop + v * bgH);

    // 1. Tumbling crest shimmer along top lip of both plumes
    const crestPulse = 0.5 + 0.5 * Math.sin(this.animTimer * 7.5);
    gfx.fillStyle(0xffffff, 0.35 + crestPulse * 0.25);
    for (let i = 0; i < 6; i++) {
      const uL = 0.438 + (i / 5) * 0.046;
      const uR = 0.518 + (i / 5) * 0.044;
      const bobL = Math.sin(this.animTimer * 9 + i * 1.3) * 0.004;
      const bobR = Math.cos(this.animTimer * 8.5 + i * 1.1) * 0.004;
      const sz = Math.round(4 * pxScale);
      gfx.fillRect(wx(uL), wy(vTop + bobL), sz * 2, sz);
      gfx.fillRect(wx(uR), wy(vTop + bobR), sz * 2, sz);
    }

    // 2. Animated falling whitewater streaks following the curved rocky cliff face
    for (const s of this.waterfallStreaks) {
      // Gentle gravity acceleration as water plunges downward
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

        // Soft fade-in at crest and bright whitewater glow near impact base
        const edgeFade = Math.min(1, tc0 * 4.5) * Math.min(1, (1 - tc1) * 5.0 + 0.25);
        const tailFade = 1 - (k / segs) * 0.45;
        const a = Math.min(0.82, s.alpha * edgeFade * tailFade);

        gfx.fillStyle(s.color, a);
        gfx.fillRect(wx(u) - Math.floor(wPx / 2), y0, wPx, hPx);
      }
    }

    // 3. Pulsing churning foam band at the base where the cascade hits the Río Dormilón
    for (let i = 0; i < 18; i++) {
      const u = 0.326 + (i / 17) * 0.344;
      const wave = Math.sin(this.animTimer * 6.5 + i * 1.15);
      const foamW = Math.round((10 + (wave * 0.5 + 0.5) * 10) * pxScale);
      const foamH = Math.round((5 + (Math.cos(this.animTimer * 5.2 + i) * 0.5 + 0.5) * 5) * pxScale);
      const vOff = 0.746 + Math.sin(this.animTimer * 4.8 + i * 0.9) * 0.008;
      gfx.fillStyle(i % 2 === 0 ? 0xffffff : 0xdbfaff, 0.38 + (wave * 0.5 + 0.5) * 0.26);
      gfx.fillRect(wx(u) - Math.floor(foamW / 2), wy(vOff) - Math.floor(foamH / 2), foamW, foamH);
    }

    // 4. Bouncing splash droplets & rising pixel mist at the waterfall base
    for (const m of this.waterfallMist) {
      m.life += dt;
      if (m.life >= m.maxLife) {
        m.life = 0;
        m.u = 0.325 + Math.random() * 0.345;
        m.v = 0.742 + Math.random() * 0.024;
        if (m.kind === 'mist') {
          m.vu = (m.u - 0.5) * 0.05 + (Math.random() - 0.5) * 0.025;
          m.vv = -(0.042 + Math.random() * 0.042);
        } else {
          m.vu = (m.u - 0.5) * 0.08 + (Math.random() - 0.5) * 0.035;
          m.vv = -(0.105 + Math.random() * 0.075);
        }
      } else {
        m.u += m.vu * dt;
        m.v += m.vv * dt;
        if (m.kind === 'splash') {
          m.vv += 0.32 * dt; // gravity arc back into the river
        } else {
          m.vv *= Math.max(0, 1 - 1.1 * dt);
        }
      }

      const normLife = m.life / m.maxLife;
      const fade = normLife < 0.2 ? normLife / 0.2 : 1 - (normLife - 0.2) / 0.8;
      const sz = Math.max(2, Math.round(m.size * pxScale * (m.kind === 'mist' ? 0.85 + normLife * 0.65 : 1)));
      const alpha = (m.kind === 'mist' ? 0.30 : 0.68) * Math.max(0, fade);
      gfx.fillStyle(m.kind === 'mist' ? 0xe8fbff : 0xffffff, alpha);
      gfx.fillRect(wx(m.u) - Math.floor(sz / 2), wy(m.v) - Math.floor(sz / 2), sz, sz);
    }

    // 5. Expanding horizontal ripples in the emerald pool below the waterfall
    for (const r of this.waterfallRipples) {
      const cycle = ((this.animTimer * r.speed + r.phase) % (Math.PI * 2)) / (Math.PI * 2);
      const rw = Math.round(r.width * (0.65 + cycle * 0.85) * pxScale);
      const rh = Math.max(2, Math.round(2.5 * pxScale));
      const a = Math.sin(cycle * Math.PI) * 0.42;
      gfx.fillStyle(0xc8f6ff, a);
      gfx.fillRect(wx(r.u) - Math.floor(rw / 2), wy(r.v + cycle * 0.015), rw, rh);
    }
  }
}
