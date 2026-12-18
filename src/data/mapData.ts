import type { LevelId } from '../types';

export interface MapNodeInfo {
  id: LevelId;
  name: string;
  shortName: string;
  region: string;
  heroName: string;
  portraitKey: string;
  goalText: string;
  controlsHintDesktop: string;
  controlsHintTouch: string;
  normX: number;
  normY: number;
}

export const MAP_NODES: MapNodeInfo[] = [
  {
    id: 1,
    name: '1. BUENOS AIRES',
    shortName: 'Buenos Aires',
    region: 'Alta montaña con neblina y posada',
    heroName: 'Mateo y su perro',
    portraitKey: 'portrait_mateo',
    goalText: 'Recoge 12 provisiones, sacos y herramientas antes de que se acabe el tiempo.',
    controlsHintDesktop: '← → / A D moverse · Espacio saltar',
    controlsHintTouch: 'Usa los botones ◀ ▶ y ⬆ para saltar',
    normX: 0.165,
    normY: 0.205,
  },
  {
    id: 2,
    name: '2. LA TEBAIDA',
    shortName: 'La Tebaida',
    region: 'Bosque húmedo y derrumbe · Quebrada La Tebaida',
    heroName: 'Maestro Pedro',
    portraitKey: 'portrait_pedro',
    goalText: 'Corta 8 troncos y rocas del derrumbe con tu hacha esquivando piedras que ruedan.',
    controlsHintDesktop: '← → moverse · Espacio hacha · ↑ saltar',
    controlsHintTouch: 'Usa ◀ ▶, ⬆ saltar y 🪓 hacha',
    normX: 0.255,
    normY: 0.575,
  },
  {
    id: 3,
    name: '3. EL CRUCE',
    shortName: 'El Cruce',
    region: 'Río Dormilón bajo lluvia torrencial',
    heroName: 'Don Joaquín',
    portraitKey: 'portrait_joaquin',
    goalText: 'Cruza el Río Dormilón saltando entre piedras y troncos flotantes bajo la tormenta.',
    controlsHintDesktop: '← → / A D moverse · Espacio / ↑ saltar',
    controlsHintTouch: 'Usa ◀ ▶ y ⬆ para saltar entre piedras',
    normX: 0.432,
    normY: 0.555,
  },
  {
    id: 4,
    name: '4. LA JOSEFINA',
    shortName: 'La Josefina',
    region: 'Río Samaná caudaloso',
    heroName: 'Maestro Pedro, Padre Clemente y Don Joaquín',
    portraitKey: 'portrait_clemente',
    goalText: 'Recoge 6 tablas flotantes y llévalas al borde del río para armar el puente y cruzar.',
    controlsHintDesktop: '← → moverse · Espacio / ↑ saltar y construir',
    controlsHintTouch: 'Recoge tablas y llévalas al borde del puente',
    normX: 0.575,
    normY: 0.725,
  },
  {
    id: 5,
    name: '5. EL PRODIGIO',
    shortName: 'El Prodigio',
    region: 'Caverna y selva profunda',
    heroName: 'Mateo, su perro y Doña Mercedes',
    portraitKey: 'portrait_mercedes',
    goalText: 'Explora la caverna esquivando murciélagos y lleva 6 plantas medicinales a Doña Mercedes.',
    controlsHintDesktop: '← → moverse · Espacio / ↑ saltar',
    controlsHintTouch: 'Usa ◀ ▶ y ⬆ para esquivar y recoger plantas',
    normX: 0.855,
    normY: 0.335,
  },
  {
    id: 6,
    name: 'CM. SAN LUIS',
    shortName: 'CM. San Luis',
    region: 'Plaza de Fundación (1875 - 1882)',
    heroName: 'Toda la expedición',
    portraitKey: 'portrait_clemente',
    goalText: '¡Todos los hitos completados! Entra a la plaza para celebrar la fundación de San Luis.',
    controlsHintDesktop: 'Pulsa Espacio o clic para entrar',
    controlsHintTouch: 'Toca para celebrar la fundación',
    normX: 0.345,
    normY: 0.425,
  },
];

// Waypoints tracing the dotted route on mapa_san_luis.jpg (normalized 0..1)
export const ROUTE_SEGMENTS: Record<string, Array<{ x: number; y: number }>> = {
  '1-2': [
    { x: 0.165, y: 0.205 },
    { x: 0.215, y: 0.225 },
    { x: 0.238, y: 0.285 },
    { x: 0.275, y: 0.355 },
    { x: 0.270, y: 0.465 },
    { x: 0.255, y: 0.575 },
  ],
  '2-3': [
    { x: 0.255, y: 0.575 },
    { x: 0.285, y: 0.625 },
    { x: 0.345, y: 0.675 },
    { x: 0.425, y: 0.715 },
    { x: 0.465, y: 0.665 },
    { x: 0.432, y: 0.555 },
  ],
  '3-4': [
    { x: 0.432, y: 0.555 },
    { x: 0.475, y: 0.620 },
    { x: 0.515, y: 0.668 },
    { x: 0.575, y: 0.725 },
  ],
  '4-5': [
    { x: 0.575, y: 0.725 },
    { x: 0.625, y: 0.665 },
    { x: 0.652, y: 0.555 },
    { x: 0.715, y: 0.525 },
    { x: 0.790, y: 0.455 },
    { x: 0.855, y: 0.335 },
  ],
  '5-6': [
    { x: 0.855, y: 0.335 },
    { x: 0.740, y: 0.510 },
    { x: 0.575, y: 0.545 },
    { x: 0.425, y: 0.495 },
    { x: 0.345, y: 0.425 },
  ],
};

export function getNodeById(id: LevelId): MapNodeInfo {
  return MAP_NODES.find((n) => n.id === id) || MAP_NODES[0];
}
