import Phaser from 'phaser';
import { campaign, isLevelUnlocked, type LevelId } from '../types';
import { MAP_NODES, ROUTE_SEGMENTS, getNodeById, type MapNodeInfo } from '../data/mapData';
import { HudOverlay } from '../ui/HudOverlay';
import { gameAudio } from '../audio';

interface NodeVisual {
  info: MapNodeInfo;
  ring: Phaser.GameObjects.Arc;
  badge: Phaser.GameObjects.Image;
  labelBg: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
  statusIcon: Phaser.GameObjects.Text;
  hitZone: Phaser.GameObjects.Arc;
}

export class MapScene extends Phaser.Scene {
  private mapImg!: Phaser.GameObjects.Image;
  private routeGfx!: Phaser.GameObjects.Graphics;
  private hud!: HudOverlay;

  private mapLeft = 0;
  private mapTop = 0;
  private mapW = 1280;
  private mapH = 720;

  private nodeVisuals: NodeVisual[] = [];

  // Party leader + followers
  private leader!: Phaser.GameObjects.Image;
  private follower1!: Phaser.GameObjects.Image;
  private follower2!: Phaser.GameObjects.Image;
  private partyShadow!: Phaser.GameObjects.Ellipse;
  private trailHistory: Array<{ nx: number; ny: number }> = [];

  // Waypoint auto-walk queue
  private targetQueue: Array<{ x: number; y: number }> = [];
  private pendingEnterNode: LevelId | null = null;
  private activeNearNode: MapNodeInfo | null = null;

  // Bottom action banner (no trivia, pure level entry!)
  private bannerContainer!: Phaser.GameObjects.Container;
  private bannerPortrait!: Phaser.GameObjects.Image;
  private bannerTitle!: Phaser.GameObjects.Text;
  private bannerGoal!: Phaser.GameObjects.Text;
  private bannerBtnBg!: Phaser.GameObjects.Rectangle;
  private bannerBtnText!: Phaser.GameObjects.Text;
  private creditFooter!: Phaser.GameObjects.Text;

  // Input
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: { W: Phaser.Input.Keyboard.Key; A: Phaser.Input.Keyboard.Key; S: Phaser.Input.Keyboard.Key; D: Phaser.Input.Keyboard.Key };
  private spaceKey!: Phaser.Input.Keyboard.Key;
  private enterKey!: Phaser.Input.Keyboard.Key;

  private animTime = 0;
  private stepSoundTimer = 0;
  private _entering = false;
  private onResizeBound?: () => void;

  constructor() {
    super('MapScene');
  }

  init(): void {
    this._entering = false;
    this.nodeVisuals = [];
    this.targetQueue = [];
    this.pendingEnterNode = null;
    this.activeNearNode = null;
    this.trailHistory = [];
    this.animTime = 0;
  }

  create(): void {
    if (window.game) {
      window.game.state.screen = 'map';
      window.game.state.level = 0;
      window.game.state.score = campaign.score;
      window.game.state.lives = campaign.resources.vida;
      window.game.state.completedLevels = [...campaign.completedLevels];
      window.game.state.resources = { ...campaign.resources };
    }

    const w = this.scale.width;
    const h = this.scale.height;

    this.cameras.main.setBackgroundColor(0x2a1d12);

    this.mapImg = this.add.image(w / 2, h / 2, 'mapa_san_luis').setOrigin(0.5);
    this.routeGfx = this.add.graphics().setDepth(5);

    // Interactive map click-to-walk
    this.mapImg.setInteractive();
    this.mapImg.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.y < 54) return; // HUD area
      gameAudio.unlockAndStartBgm();
      const nx = Phaser.Math.Clamp((pointer.x - this.mapLeft) / Math.max(1, this.mapW), 0.05, 0.95);
      const ny = Phaser.Math.Clamp((pointer.y - this.mapTop) / Math.max(1, this.mapH), 0.08, 0.92);
      this.targetQueue = [{ x: nx, y: ny }];
      this.pendingEnterNode = null;
      gameAudio.playSfx('step', { volume: 0.35 });
    });

    // Build milestone markers
    for (const info of MAP_NODES) {
      const unlocked = isLevelUnlocked(info.id);
      const completed = campaign.completedLevels.includes(info.id);

      const ring = this.add.circle(0, 0, info.id === 6 ? 26 : 20, unlocked ? 0xffd76a : 0x5c4a3a, unlocked ? 0.32 : 0.25)
        .setStrokeStyle(3, completed ? 0x5be37d : unlocked ? 0xffd76a : 0x8f7a64)
        .setDepth(12);

      const iconKey = completed ? 'ui_flag' : info.id === 6 ? 'ui_cross' : 'ui_pin';
      const badge = this.add.image(0, 0, iconKey).setDepth(15).setDisplaySize(26, 26);
      if (!unlocked) badge.setAlpha(0.45);

      const labelBg = this.add.rectangle(0, 0, 120, 22, 0x24160b, 0.88)
        .setStrokeStyle(1.5, completed ? 0x5be37d : unlocked ? 0xe0b25c : 0x6e5b49)
        .setDepth(16);

      const label = this.add.text(0, 0, info.shortName, {
        fontFamily: 'Silkscreen, monospace',
        fontSize: '10px',
        color: completed ? '#a8ffb8' : unlocked ? '#ffe7a6' : '#a89886',
      }).setOrigin(0.5).setDepth(17);

      const statusIcon = this.add.text(0, 0, completed ? '✓' : unlocked ? '★' : '🔒', {
        fontFamily: 'VarelaRound, sans-serif',
        fontSize: '12px',
        color: completed ? '#6bff8a' : '#ffdf6b',
        stroke: '#1a0f06',
        strokeThickness: 3,
      }).setOrigin(0.5).setDepth(18);

      const hitZone = this.add.circle(0, 0, 32, 0xffffff, 0.001)
        .setDepth(25)
        .setInteractive({ useHandCursor: true });

      hitZone.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event?.stopPropagation();
        gameAudio.unlockAndStartBgm();
        this.walkToNode(info.id);
      });

      this.nodeVisuals.push({ info, ring, badge, labelBg, label, statusIcon, hitZone });
    }

    // Party sprites (Padre Clemente + Don Joaquín + Mateo y su perro)
    this.partyShadow = this.add.ellipse(0, 0, 36, 12, 0x000000, 0.35).setDepth(28);
    this.follower2 = this.add.image(0, 0, 'mateo_idle').setOrigin(0.5, 1).setDepth(29);
    this.follower1 = this.add.image(0, 0, 'joaquin_idle').setOrigin(0.5, 1).setDepth(30);
    this.leader = this.add.image(0, 0, 'clemente_idle').setOrigin(0.5, 1).setDepth(32);

    // Pre-seed trail history at current party position
    for (let i = 0; i < 24; i++) {
      this.trailHistory.push({ nx: campaign.partyNormX, ny: campaign.partyNormY });
    }

    // Bottom action banner for entering the nearest/selected milestone
    this.createActionBanner();

    // Subtle creator credit badge in bottom-right
    this.creditFooter = this.add.text(0, 0, 'Creado por John Charcos', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '11px',
      color: '#ffdf8c',
      backgroundColor: '#24160bcc',
      padding: { x: 8, y: 4 },
    }).setOrigin(1, 1).setDepth(45);

    // Top HUD
    const doneCount = campaign.completedLevels.length;
    const objStr = doneCount >= 5
      ? '¡META DESBLOQUEADA: CM. SAN LUIS!'
      : `Hitos: ${doneCount}/5 · Camina al siguiente hito`;
    this.hud = new HudOverlay(this, { objectiveLabel: objStr });

    // Keyboard controls
    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      };
      this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.enterKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    }

    this.layout(w, h);
    this.updatePartyVisuals(false, 1);
    this.checkNearMilestone();

    this.onResizeBound = () => this.layout(this.scale.width, this.scale.height);
    this.scale.on('resize', this.onResizeBound);
    this.events.once('shutdown', () => {
      if (this.onResizeBound) this.scale.off('resize', this.onResizeBound);
      this.hud.destroy();
    });
  }

  private createActionBanner(): void {
    this.bannerContainer = this.add.container(0, 0).setDepth(60);

    const bg = this.add.rectangle(0, 0, 560, 74, 0x2a1a0e, 0.94).setStrokeStyle(3, 0xd8ab58);
    this.bannerPortrait = this.add.image(-238, 0, 'portrait_mateo').setDisplaySize(56, 56);
    this.bannerTitle = this.add.text(-196, -16, '1. BUENOS AIRES', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '14px',
      color: '#ffdf8c',
    }).setOrigin(0, 0.5);

    this.bannerGoal = this.add.text(-196, 12, '', {
      fontFamily: 'VarelaRound, sans-serif',
      fontSize: '13px',
      color: '#f2e4cc',
      wordWrap: { width: 320 },
    }).setOrigin(0, 0.5);

    this.bannerBtnBg = this.add.rectangle(206, 0, 124, 46, 0x9b4d1f)
      .setStrokeStyle(2.5, 0xffd778)
      .setInteractive({ useHandCursor: true });
    this.bannerBtnText = this.add.text(206, 0, '¡ENTRAR!', {
      fontFamily: 'Silkscreen, monospace',
      fontSize: '14px',
      color: '#fff8e6',
    }).setOrigin(0.5);

    this.bannerBtnBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event?.stopPropagation();
      if (this.activeNearNode && isLevelUnlocked(this.activeNearNode.id)) {
        this.enterMilestone(this.activeNearNode.id);
      }
    });

    this.bannerContainer.add([
      bg, this.bannerPortrait, this.bannerTitle, this.bannerGoal,
      this.bannerBtnBg, this.bannerBtnText,
    ]);
    this.bannerContainer.setVisible(false);
  }

  private normToScreen(nx: number, ny: number): { x: number; y: number } {
    return {
      x: this.mapLeft + nx * this.mapW,
      y: this.mapTop + ny * this.mapH,
    };
  }

  private layout(w: number, h: number): void {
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

    // Redraw glowing progress trail over dotted map route
    this.routeGfx.clear();
    const segKeys = ['1-2', '2-3', '3-4', '4-5', '5-6'];
    for (let i = 0; i < segKeys.length; i++) {
      const pts = ROUTE_SEGMENTS[segKeys[i]];
      const done = campaign.completedLevels.includes(i + 1);
      this.routeGfx.lineStyle(done ? 4 : 2.5, done ? 0x62e37d : 0xffd76a, done ? 0.85 : 0.45);
      for (let j = 0; j < pts.length - 1; j++) {
        const a = this.normToScreen(pts[j].x, pts[j].y);
        const b = this.normToScreen(pts[j + 1].x, pts[j + 1].y);
        this.routeGfx.lineBetween(a.x, a.y, b.x, b.y);
      }
    }

    // Position milestone markers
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

    // Scale party sprites relative to map height
    const charH = Phaser.Math.Clamp(this.mapH * 0.088, 34, 54);
    this.leader.setScale(charH / Math.max(1, this.leader.height));
    this.follower1.setScale((charH * 0.88) / Math.max(1, this.follower1.height));
    this.follower2.setScale((charH * 0.82) / Math.max(1, this.follower2.height));

    // Action banner at bottom center
    const bannerScale = Math.min(1, (w - 24) / 580, h < 440 ? 0.78 : 1);
    this.bannerContainer.setPosition(w / 2, h - (h < 440 ? 34 : 46)).setScale(bannerScale);

    this.creditFooter.setPosition(w - 10, h - 8);
    this.hud.layout(w, h);
    this.updatePartyVisuals(false, 1);
  }

  private walkToNode(targetId: LevelId): void {
    const dest = getNodeById(targetId);
    // Find nearest node to current party position to follow dotted route segments if sequential
    let nearestId: LevelId = 1;
    let bestD = Infinity;
    for (const n of MAP_NODES) {
      const d = Math.hypot(n.normX - campaign.partyNormX, n.normY - campaign.partyNormY);
      if (d < bestD) {
        bestD = d;
        nearestId = n.id;
      }
    }

    const queue: Array<{ x: number; y: number }> = [];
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
    gameAudio.playSfx('ui');
  }

  public enterMilestone(id: LevelId): void {
    if (this._entering) return;
    if (!isLevelUnlocked(id)) return;
    this._entering = true;
    gameAudio.playSfx('ui');

    const node = getNodeById(id);
    campaign.partyNormX = node.normX;
    campaign.partyNormY = node.normY;
    campaign.currentNode = id;

    if (id === 6) {
      this.scene.start('SanLuisFinaleScene');
    } else {
      this.scene.start('LevelScene', { levelId: id });
    }
  }

  private checkNearMilestone(): void {
    let found: MapNodeInfo | null = null;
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
        this.bannerBtnBg.setFillStyle(found.id === 6 ? 0x2d7a3e : 0x9b4d1f);
        this.bannerBtnText.setText(found.id === 6 ? '¡CELEBRAR!' : completed ? 'REJUGAR' : '¡ENTRAR!');
      } else {
        const prev = found.id === 6 ? 'los 5 hitos' : getNodeById((found.id - 1) as LevelId).shortName;
        this.bannerGoal.setText(`Completa primero ${prev} para desbloquear este lugar.`);
        this.bannerBtnBg.setFillStyle(0x4a3d33);
        this.bannerBtnText.setText('BLOQUEADO');
      }
    } else {
      this.bannerContainer.setVisible(false);
    }
  }

  private updatePartyVisuals(moving: boolean, dirX: number): void {
    const pos = this.normToScreen(campaign.partyNormX, campaign.partyNormY);
    const frame = moving ? (Math.floor(this.animTime * 7) % 2) : -1;

    this.partyShadow.setPosition(pos.x, pos.y + 2);
    this.leader.setPosition(pos.x, pos.y + 4);
    this.leader.setTexture(frame === -1 ? 'clemente_idle' : frame === 0 ? 'clemente_walk1' : 'clemente_walk2');
    if (dirX !== 0) this.leader.setFlipX(dirX < 0);

    // Followers lag smoothly along trailHistory
    const f1Pt = this.trailHistory[Math.min(10, this.trailHistory.length - 1)] || { nx: campaign.partyNormX, ny: campaign.partyNormY };
    const f2Pt = this.trailHistory[Math.min(20, this.trailHistory.length - 1)] || { nx: campaign.partyNormX, ny: campaign.partyNormY };
    const p1 = this.normToScreen(f1Pt.nx, f1Pt.ny);
    const p2 = this.normToScreen(f2Pt.nx, f2Pt.ny);

    this.follower1.setPosition(p1.x - 14, p1.y + 2);
    this.follower1.setTexture(frame === -1 ? 'joaquin_idle' : frame === 0 ? 'joaquin_walk1' : 'joaquin_walk2');
    if (dirX !== 0) this.follower1.setFlipX(dirX < 0);

    this.follower2.setPosition(p2.x - 28, p2.y + 4);
    this.follower2.setTexture(frame === -1 ? 'mateo_idle' : frame === 0 ? 'mateo_idle' : 'mateo_walk2');
    if (dirX !== 0) this.follower2.setFlipX(dirX < 0);

    if (window.game) {
      window.game.state.player = { x: Math.round(pos.x), y: Math.round(pos.y) };
    }
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    this.animTime += dt;

    // Pulse unlocked next milestone ring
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

    // Keyboard movement
    let kx = 0;
    let ky = 0;
    if (this.cursors?.left.isDown || this.wasd?.A.isDown) kx -= 1;
    if (this.cursors?.right.isDown || this.wasd?.D.isDown) kx += 1;
    if (this.cursors?.up.isDown || this.wasd?.W.isDown) ky -= 1;
    if (this.cursors?.down.isDown || this.wasd?.S.isDown) ky += 1;

    let moving = false;
    let dirX = 0;
    const speed = 0.22; // normalized map units per second

    if (kx !== 0 || ky !== 0) {
      this.targetQueue = [];
      this.pendingEnterNode = null;
      const len = Math.hypot(kx, ky);
      campaign.partyNormX = Phaser.Math.Clamp(campaign.partyNormX + (kx / len) * speed * dt, 0.05, 0.95);
      campaign.partyNormY = Phaser.Math.Clamp(campaign.partyNormY + (ky / len) * speed * dt, 0.08, 0.92);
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
          // Keep banner open ready to enter, or if already at destination enter smoothly
          if (isLevelUnlocked(id)) {
            this.enterMilestone(id);
            return;
          }
        }
      } else {
        campaign.partyNormX += (dx / dist) * speed * dt;
        campaign.partyNormY += (dy / dist) * speed * dt;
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
        gameAudio.playSfx('step', { volume: 0.28, jitter: 0.12 });
      }
    }

    this.updatePartyVisuals(moving, dirX);
    this.checkNearMilestone();

    // Enter milestone via Space / Enter
    if (
      (Phaser.Input.Keyboard.JustDown(this.spaceKey) || Phaser.Input.Keyboard.JustDown(this.enterKey)) &&
      this.activeNearNode &&
      isLevelUnlocked(this.activeNearNode.id)
    ) {
      this.enterMilestone(this.activeNearNode.id);
    }
  }
}
