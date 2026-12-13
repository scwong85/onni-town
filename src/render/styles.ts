/** Art styles to evaluate. Same models and level; only tone, palette, lighting, sky and post change. */
export interface Stop {
  t: number; top: string; horizon: string; hemi: string; ground: string; sun: string; sunI: number; hemiI: number;
  /** 0..1: window and lantern glow. */
  glow: number;
}

export interface StyleDef {
  id: string;
  name: string;
  blurb: string;
  /** Toon lighting bands, 0..255 (more bands = softer). */
  gradient: number[];
  /** Colour grading applied to the model colours: hue shift (turns), saturation and contrast multipliers, lightness add, tint. */
  tone: { hue: number; sat: number; contrast: number; light: number; tint: string; tintAmt: number };
  /** Explicit colours for ground roles and anything the style wants to force. */
  palette: Record<string, string>;
  outline: { thickness: number; color: string } | null;
  post: { bloom: number; bloomRadius: number; bloomThreshold: number; vignette: number; tiltShift: number; saturation: number; contrast: number; lift: string; grain: number };
  stops: Stop[];
  clouds: { count: number; tint: string; opacity: number; crisp: boolean };
  particles: 'petals' | 'fireflies' | 'none';
  /** Shadow darkness 0..1 and the sun's bias toward warm. */
  shadow: number;
  sunDisc: boolean;
  /**
   * Characters (the courier revamp): a banded rim light on the sun side (strength 0..1, and where it starts on the
   * silhouette: 1 - N.V), and the anime sheen band on hair (0..1).
   */
  character: { rim: number; rimEdge: number; sheen: number };
}

const stops = (rows: [number, string, string, string, string, string, number, number, number][]): Stop[] =>
  rows.map(([t, top, horizon, hemi, ground, sun, sunI, hemiI, glow]) => ({ t, top, horizon, hemi, ground, sun, sunI, hemiI, glow }));

export const STYLES: StyleDef[] = [
  {
    id: 'storybook', name: 'Storybook',
    blurb: 'Soft pastel watercolour, gentle shadows, warm light, a thin brown ink line.',
    gradient: [105, 150, 195, 232, 255],
    tone: { hue: 0, sat: 0.8, contrast: 0.88, light: 0.07, tint: '#ffe6c4', tintAmt: 0.1 },
    palette: {
      grass: '#a5d28d', path: '#f3dfbb', plaza: '#ecd9c2', stone: '#d3c9bd', wood: '#b0825c', wood2: '#c99d6c', crate: '#d6a46f',
      sea: '#8fd0e4', hill: '#b4d8b0', water_a: '#86d3e8', water_b: '#bfeaf2',
    },
    outline: { thickness: 0.016, color: '#6c4c4a' },
    post: { bloom: 0.38, bloomRadius: 0.85, bloomThreshold: 0.85, vignette: 0.28, tiltShift: 0.3, saturation: 1.06, contrast: 0.98, lift: '#fff2e0', grain: 0.025 },
    stops: stops([
      [0.0, '#8fcdf5', '#fff4dd', '#fffaf0', '#c9b9a8', '#fff3d6', 1.5, 1.35, 0.0],
      [0.5, '#7cc4f2', '#fdf0d8', '#ffffff', '#cdbfae', '#fff6e0', 1.7, 1.4, 0.0],
      [0.76, '#a9c8e8', '#fde4c6', '#fff0dc', '#c4b0a8', '#ffe0b0', 1.5, 1.3, 0.25],
      [0.87, '#f4b4a2', '#ffd8a0', '#ffd8b8', '#b79ca0', '#ffb070', 1.4, 1.2, 0.7],
      [0.95, '#d88fb0', '#ffb7a0', '#f6b0c0', '#9a82a8', '#ff9a85', 1.1, 1.1, 1.0],
      [1.0, '#6a5f9e', '#e89aa8', '#9a94c8', '#6a6088', '#d58aa0', 0.7, 0.95, 1.0],
    ]),
    clouds: { count: 9, tint: '#ffffff', opacity: 0.92, crisp: false },
    particles: 'petals', shadow: 0.55, sunDisc: false,
    character: { rim: 0.22, rimEdge: 0.62, sheen: 0.22 },
  },
  {
    id: 'cel', name: 'Cel Anime',
    blurb: 'Saturated sky-blue and sunset oranges, hard two-tone shading, bold dark ink outlines, big white clouds.',
    gradient: [92, 92, 200, 255],
    tone: { hue: 0, sat: 1.28, contrast: 1.12, light: -0.01, tint: '#ffffff', tintAmt: 0 },
    palette: {
      grass: '#7bc36c', path: '#ecca8c', plaza: '#e9d2a8', stone: '#b8b6c4', wood: '#a76a44', wood2: '#c9884f', crate: '#d99a55',
      sea: '#2fb4e8', hill: '#5fb6a0', water_a: '#2db0ea', water_b: '#8fe2ff',
    },
    outline: { thickness: 0.038, color: '#1c1533' },
    post: { bloom: 0.5, bloomRadius: 0.5, bloomThreshold: 0.88, vignette: 0.32, tiltShift: 0.0, saturation: 1.08, contrast: 1.08, lift: '#fff', grain: 0.0 },
    stops: stops([
      [0.0, '#2d8ae6', '#c4ecff', '#e8f4ff', '#8a96b8', '#fffbe6', 1.8, 1.25, 0.0],
      [0.5, '#2a86e8', '#b8e8ff', '#f0f8ff', '#8a9ab8', '#fffef0', 2.0, 1.3, 0.0],
      [0.76, '#4a8fd8', '#ffe2a8', '#fff0d8', '#9a90a8', '#ffd890', 1.8, 1.2, 0.3],
      [0.87, '#e8704a', '#ffc870', '#ffd0a0', '#9a7a98', '#ff9650', 1.7, 1.1, 0.75],
      [0.95, '#6a3f9e', '#ff7aa0', '#e890b8', '#6a5a90', '#ff7088', 1.2, 1.0, 1.0],
      [1.0, '#1f2a6a', '#e86a98', '#7a80c8', '#4a4a78', '#c05a90', 0.7, 0.9, 1.0],
    ]),
    clouds: { count: 10, tint: '#ffffff', opacity: 1, crisp: true },
    particles: 'none', shadow: 0.62, sunDisc: true,
    character: { rim: 0.4, rimEdge: 0.58, sheen: 0.4 },
  },
  {
    id: 'diorama', name: 'Lantern Diorama',
    blurb: 'A warm miniature: tilt-shift blur, matte clay colours, golden light, glowing lanterns and fireflies.',
    gradient: [78, 122, 182, 240],
    tone: { hue: 0.0, sat: 0.72, contrast: 1.0, light: -0.02, tint: '#ffcf94', tintAmt: 0.16 },
    palette: {
      grass: '#8aab74', path: '#cdb08b', plaza: '#c6ad90', stone: '#a79a92', wood: '#8f6446', wood2: '#a97a52', crate: '#b98652',
      sea: '#5d8fb2', hill: '#7b9a86', water_a: '#5a8fb4', water_b: '#9cc6dc',
    },
    outline: { thickness: 0.012, color: '#3a2c3c' },
    post: { bloom: 0.85, bloomRadius: 1.0, bloomThreshold: 0.85, vignette: 0.55, tiltShift: 1.0, saturation: 0.98, contrast: 1.04, lift: '#ffe2bc', grain: 0.04 },
    stops: stops([
      [0.0, '#9bb9d6', '#ffe3bd', '#ffe8cc', '#9a8878', '#ffd9a0', 1.3, 1.1, 0.25],
      [0.5, '#8fb2d8', '#ffe0b4', '#ffe6c8', '#a09080', '#ffd89a', 1.5, 1.15, 0.2],
      [0.76, '#b8a0c0', '#ffcf9a', '#ffd4aa', '#8f7e82', '#ffc080', 1.3, 1.05, 0.55],
      [0.87, '#d88a8a', '#ffb87a', '#ffc090', '#85727c', '#ff9c5a', 1.2, 0.95, 0.9],
      [0.95, '#7a5f90', '#f09a8a', '#d0a0b0', '#605878', '#ff8a70', 0.9, 0.85, 1.0],
      [1.0, '#2a2f5e', '#b0709a', '#7a7aa8', '#3e4068', '#b8648a', 0.55, 0.8, 1.0],
    ]),
    clouds: { count: 6, tint: '#ffe8d0', opacity: 0.7, crisp: false },
    particles: 'fireflies', shadow: 0.6, sunDisc: false,
    character: { rim: 0.3, rimEdge: 0.6, sheen: 0.3 },
  },
];

/** The chosen look (M7): Lantern Diorama. The others stay in the settings panel. */
export const DEFAULT_STYLE = 'diorama';
export const styleById = (id: string | null | undefined): StyleDef => STYLES.find((s) => s.id === id) ?? STYLES.find((s) => s.id === DEFAULT_STYLE)!;
