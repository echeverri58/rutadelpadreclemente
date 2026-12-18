import Phaser from 'phaser';
import { gameAudio } from '../audio';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    const w = this.scale.width;
    const h = this.scale.height;

    const bg = this.add.rectangle(w / 2, h / 2, w, h, 0x1a130c);
    const barBg = this.add.rectangle(w / 2, h / 2 + 24, 280, 18, 0x362415).setStrokeStyle(2, 0xc89b52);
    const barFill = this.add.rectangle(w / 2 - 136, h / 2 + 24, 0, 12, 0xe8b551).setOrigin(0, 0.5);
    const txt = this.add.text(w / 2, h / 2 - 14, 'Cargando La Ruta del Padre Clemente...', {
      fontFamily: 'VarelaRound, sans-serif',
      fontSize: '18px',
      color: '#f5e6c8',
    }).setOrigin(0.5);

    this.load.on('progress', (val: number) => {
      barFill.width = 272 * val;
    });

    this.load.on('complete', () => {
      bg.destroy();
      barBg.destroy();
      barFill.destroy();
      txt.destroy();
    });

    // Map
    this.load.image('mapa_san_luis', 'assets/map/mapa_san_luis.jpg');

    // Level backgrounds
    this.load.image('bg_buenos_aires', 'assets/backgrounds/bg_buenos_aires.png');
    this.load.image('bg_la_tebaida', 'assets/backgrounds/bg_la_tebaida.png');
    this.load.image('bg_el_cruce', 'assets/backgrounds/bg_el_cruce.png');
    this.load.image('bg_la_josefina', 'assets/backgrounds/bg_la_josefina.png');
    this.load.image('bg_el_prodigio', 'assets/backgrounds/bg_el_prodigio.png');
    this.load.image('bg_san_luis_plaza', 'assets/backgrounds/bg_san_luis_plaza.png');

    // Extracted character sprites & portraits
    const chars = ['clemente', 'joaquin', 'mercedes', 'pedro', 'mateo'];
    for (const c of chars) {
      this.load.image(`portrait_${c}`, `assets/sprites/portrait_${c}.png`);
      this.load.image(`${c}_idle`, `assets/sprites/${c}_idle.png`);
      this.load.image(`${c}_walk1`, `assets/sprites/${c}_walk1.png`);
      this.load.image(`${c}_walk2`, `assets/sprites/${c}_walk2.png`);
      this.load.image(`${c}_back`, `assets/sprites/${c}_back.png`);
    }

    // Action poses
    const actions = [
      'clemente_staff', 'clemente_wave',
      'pedro_axe', 'pedro_hammer', 'pedro_log',
      'mercedes_brew', 'mateo_spyglass',
    ];
    for (const a of actions) {
      this.load.image(a, `assets/sprites/${a}.png`);
    }

    // Items & UI icons from sheet
    const items = [
      'item_sack', 'item_planks', 'item_toolbox', 'item_herbs',
      'item_medicine', 'item_lantern', 'item_satchel',
      'ui_heart', 'ui_compass', 'ui_food', 'ui_axe', 'ui_cross',
      'ui_campfire', 'ui_mule', 'ui_coin', 'ui_pin', 'ui_flag',
    ];
    for (const it of items) {
      this.load.image(it, `assets/sprites/${it}.png`);
    }

    // Generated obstacles & hazards
    this.load.image('bat_cave', 'assets/sprites/bat_cave.png');
    this.load.image('boulder_rock', 'assets/sprites/boulder_rock.png');
    this.load.image('fallen_log', 'assets/sprites/fallen_log.png');
    this.load.image('medicinal_plant', 'assets/sprites/medicinal_plant.png');
  }

  create(): void {
    // Start preloading audio in the background (unlocks on first user click/key)
    gameAudio.ensureLoaded();
    this.scene.start('TitleScene');
  }
}
