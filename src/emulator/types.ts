export type LCDPaletteId =
  | 'original'
  | 'survival_contrast'
  | 'pocket_pro_el'
  | 'pocket_pro_fstn'
  | 'pocket_warm'
  | 'transflective'
  | 'custom';

export type ScreenshotFormat = 'png' | 'bmp';
export type ScreenshotResolution = 'native' | 'scaled';
export type ScreenshotMode = 'palette' | 'raw';

export interface ScreenshotOptions {
  format: ScreenshotFormat;
  resolution: ScreenshotResolution;
  mode: ScreenshotMode;
}

export interface LCDPalette {
  id: LCDPaletteId;
  name: string;
  modelYear: string;
  modelCode: string;
  screenType: string;
  description: string;
  colors: [string, string, string, string]; // [shade0 (lightest/off), shade1, shade2, shade3 (darkest/on)]
  rgbColors: [
    [number, number, number],
    [number, number, number],
    [number, number, number],
    [number, number, number]
  ];
  bezelTint: string;
  glassBorderColor: string;
  isBacklit?: boolean;
  defaultGhosting: number;
  defaultPersistence: number;
}

export const DEFAULT_LIGHT_SHADE = '#b9c48a';
export const DEFAULT_DARK_SHADE = '#192310';

export function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [r, g, b];
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return [r, g, b];
  }
  return [0, 0, 0];
}

export function rgbTupleToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

/**
 * Blends two user-selected hex shades (Light/Background Shade 0 and Dark/Foreground Shade 3)
 * into the 4 hardware 2-bpp shades (0%, 33.3%, 66.7%, 100%).
 */
export function blendTwoShades(
  lightHex: string = DEFAULT_LIGHT_SHADE,
  darkHex: string = DEFAULT_DARK_SHADE
): [string, string, string, string] {
  const [r0, g0, b0] = hexToRgbTuple(lightHex || DEFAULT_LIGHT_SHADE);
  const [r3, g3, b3] = hexToRgbTuple(darkHex || DEFAULT_DARK_SHADE);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

  const s0 = rgbTupleToHex(r0, g0, b0);
  const s1 = rgbTupleToHex(lerp(r0, r3, 1 / 3), lerp(g0, g3, 1 / 3), lerp(b0, b3, 1 / 3));
  const s2 = rgbTupleToHex(lerp(r0, r3, 2 / 3), lerp(g0, g3, 2 / 3), lerp(b0, b3, 2 / 3));
  const s3 = rgbTupleToHex(r3, g3, b3);

  return [s0, s1, s2, s3];
}

export const PALETTES: Record<LCDPaletteId, LCDPalette> = {
  original: {
    id: 'original',
    name: 'Original Olive Green',
    modelYear: '1997',
    modelCode: 'Model #71-500 (Dual-Slot Original)',
    screenType: '3.5" Reflective Olive-Green LCD',
    description:
      'Classic 1997 olive-green handheld display palette.',
    colors: ['#b9c48a', '#84915a', '#4c5931', '#192310'],
    rgbColors: [
      [185, 196, 138],
      [132, 145, 90],
      [76, 89, 49],
      [25, 35, 16]
    ],
    bezelTint: '#adb87f',
    glassBorderColor: 'rgba(25, 35, 16, 0.52)',
    isBacklit: false,
    defaultGhosting: 0.42,
    defaultPersistence: 0.65
  },
  survival_contrast: {
    id: 'survival_contrast',
    name: 'Survival Contrast (Crisp Olive)',
    modelYear: 'Tuned',
    modelCode: '200x160 Low-Ghosting Profile',
    screenType: 'High-Clarity Olive-Green LCD',
    description:
      'High-separation olive-green palette with low ghosting for dark corridors and dense 2-bpp dithering.',
    colors: ['#ced8a2', '#8c9b62', '#3d4a26', '#0c1208'],
    rgbColors: [
      [206, 216, 162],
      [140, 155, 98],
      [61, 74, 38],
      [12, 18, 8]
    ],
    bezelTint: '#b4c287',
    glassBorderColor: 'rgba(12, 18, 8, 0.56)',
    isBacklit: false,
    defaultGhosting: 0.18,
    defaultPersistence: 0.35
  },
  pocket_pro_el: {
    id: 'pocket_pro_el',
    name: 'Pocket Pro (Backlit Green)',
    modelYear: 'Early 1999',
    modelCode: 'Model #71-520 (Backlit Edition)',
    screenType: '3.1" Backlit Cyan-Green LCD',
    description:
      '1999 Pocket Pro backlit cyan-green display palette.',
    colors: ['#a6f2d4', '#4ec49b', '#1b7a5c', '#062c20'],
    rgbColors: [
      [166, 242, 212],
      [78, 196, 155],
      [27, 122, 92],
      [6, 44, 32]
    ],
    bezelTint: '#7adbb6',
    glassBorderColor: 'rgba(6, 44, 32, 0.55)',
    isBacklit: true,
    defaultGhosting: 0.34,
    defaultPersistence: 0.56
  },
  pocket_pro_fstn: {
    id: 'pocket_pro_fstn',
    name: 'Pocket Pro (Silver Grey)',
    modelYear: 'Late 1999',
    modelCode: 'Model #71-530 (Translucent Revision)',
    screenType: '3.1" Silver-Sage LCD',
    description:
      'Late-1999 Pocket Pro neutral silver-grey display palette.',
    colors: ['#ced4ca', '#949d90', '#515a4e', '#171d16'],
    rgbColors: [
      [206, 212, 202],
      [148, 157, 144],
      [81, 90, 78],
      [23, 29, 22]
    ],
    bezelTint: '#bec6ba',
    glassBorderColor: 'rgba(23, 29, 22, 0.48)',
    isBacklit: false,
    defaultGhosting: 0.28,
    defaultPersistence: 0.50
  },
  pocket_warm: {
    id: 'pocket_warm',
    name: 'Pocket (Warm Amber)',
    modelYear: '1998–1999',
    modelCode: 'Model #71-510 (Compact Edition)',
    screenType: '3.1" Warm Amber-Olive LCD',
    description:
      'Warm amber-olive handheld display palette.',
    colors: ['#d8cc98', '#9e915c', '#5d532b', '#211c0a'],
    rgbColors: [
      [216, 204, 152],
      [158, 145, 92],
      [93, 83, 43],
      [33, 28, 10]
    ],
    bezelTint: '#c8bc88',
    glassBorderColor: 'rgba(33, 28, 10, 0.50)',
    isBacklit: false,
    defaultGhosting: 0.38,
    defaultPersistence: 0.60
  },
  transflective: {
    id: 'transflective',
    name: 'Crisp High Contrast',
    modelYear: 'Modern',
    modelCode: '200×160 Paper-White Profile',
    screenType: 'High-Contrast Monochrome LCD',
    description:
      'High-clarity paper-white and charcoal display profile with minimal motion blur.',
    colors: ['#e8ece6', '#a0a89e', '#525950', '#101410'],
    rgbColors: [
      [232, 236, 230],
      [160, 168, 158],
      [82, 89, 80],
      [16, 20, 16]
    ],
    bezelTint: '#d8ded6',
    glassBorderColor: 'rgba(16, 20, 16, 0.45)',
    isBacklit: false,
    defaultGhosting: 0.15,
    defaultPersistence: 0.30
  },
  custom: {
    id: 'custom',
    name: 'Custom Colors',
    modelYear: 'Custom',
    modelCode: 'Custom Color Blend',
    screenType: 'Custom 4-Shade Blend',
    description: 'Blends two user-selected colors across all four display shades.',
    colors: ['#b9c48a', '#84915a', '#4c5931', '#192310'],
    rgbColors: [
      [185, 196, 138],
      [132, 145, 90],
      [76, 89, 49],
      [25, 35, 16]
    ],
    bezelTint: '#84915a',
    glassBorderColor: 'rgba(0, 0, 0, 0.45)',
    isBacklit: false,
    defaultGhosting: 0.40,
    defaultPersistence: 0.65
  }
};

export const GAMECOM_SCREEN_PRESET_ORDER: Exclude<LCDPaletteId, 'custom'>[] = [
  'original',
  'survival_contrast',
  'pocket_pro_el',
  'pocket_pro_fstn',
  'pocket_warm',
  'transflective'
];

export interface GameComButtons {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  a: boolean;
  b: boolean;
  c: boolean;
  d: boolean;
  menu: boolean;
  pause: boolean;
  sound: boolean;
  power: boolean;
  reset: boolean;
}

export interface TouchPoint {
  x: number; // 0 to 199
  y: number; // 0 to 159
  isDown: boolean;
}

export interface VirtualStylusState {
  x: number; // 0.0 to 199.0
  y: number; // 0.0 to 159.0
  isDown: boolean;
  visible: boolean;
  dpadStylusMode: boolean;
  snapToGrid: boolean;
}

export interface CartridgeInfo {
  id: string;
  title: string;
  headerTitle?: string;
  headerGameId?: number;
  publisher: string;
  year: number;
  genre: string;
  description: string;
  sizeBytes: number;
  isBuiltin: boolean;
  coverColor: string;
  coverAccent: string;
  romData?: Uint8Array;
  romUrl?: string;
}

export interface RecentGameEntry {
  id: string;
  title: string;
  publisher: string;
  year: number;
  slot: 1 | 2;
  lastPlayedAt: number;
  playCount: number;
  sizeBytes: number;
  isPreloaded?: boolean;
}

export type InputActionId =
  | 'dpadUp'
  | 'dpadDown'
  | 'dpadLeft'
  | 'dpadRight'
  | 'buttonA'
  | 'buttonB'
  | 'buttonC'
  | 'buttonD'
  | 'menu'
  | 'pause'
  | 'sound'
  | 'stylusUp'
  | 'stylusDown'
  | 'stylusLeft'
  | 'stylusRight'
  | 'stylusTouch'
  | 'toggleStylusMode'
  | 'gamepadStylusShift'
  | 'saveState'
  | 'loadState'
  | 'screenshot'
  | 'powerToggle'
  | 'fullscreen'
  | 'toggleMenuBar'
  | 'cycleScaling'
  | 'cyclePalette'
  | 'frameAdvance'
  | 'rewind'
  | 'reset';

export interface InputBindingsConfig {
  keyboard: Record<InputActionId, string[]>;
  gamepad: Partial<Record<InputActionId, number[]>>;
}

export type GameComConsoleModel =
  | 'original'
  | 'pocketpro_backlit'
  | 'pocketpro_purple'
  | 'pocketpro_green'
  | 'pocketpro_blue'
  | 'pocketpro_pink'
  | 'minimal';

export type BezelZoomMode = 'auto' | 'full-system' | 'mid' | 'closeup' | 'scale';

export interface EmulatorSettings {
  palette: LCDPaletteId;
  /** Two user-selected hex shades [Light/Background Shade 0, Dark/Foreground Shade 3] */
  twoShadeColors: [string, string];
  /** Computed 4-shade interpolation [Shade 0, Shade 1, Shade 2, Shade 3] */
  customPaletteColors: [string, string, string, string];
  /** STN LCD ghosting intensity (0.0 to 1.0) */
  ghosting: number;
  /** STN LCD ghosting persistence / decay time constant (0.0 to 1.0) */
  ghostingPersistence: number;
  pixelGrid: boolean;
  /** Opt-in V-Sync frame latch at VBlank to eliminate mid-frame LCD tearing (false = scanline-accurate default) */
  vsync: boolean;
  showTouchGrid: boolean;
  touchGridOpacity: number;
  showStylusReticle: boolean;
  viewMode: 'screen-only' | 'touch';
  theme: 'light' | 'dark';
  screenScale: number;
  screenFitMode: 'scale' | 'full';
  integerScaling: boolean;
  touchScaleMode: 'auto' | 'full' | 'scale';
  touchScale: number;
  touchControlSize: 'compact' | 'standard' | 'large';
  touchOrientation: 'auto' | 'horizontal' | 'vertical';
  consoleModel: GameComConsoleModel;
  bezelZoom: BezelZoomMode;
  showBottomBar: boolean;
  hideMenuBar: boolean;
  screenshotFormat: ScreenshotFormat;
  screenshotResolution: ScreenshotResolution;
  screenshotMode: ScreenshotMode;
  contrast: number;
  volume: number;
  muted: boolean;
  speed: number;
  showFps: boolean;
  smoothMode: boolean;
  stylusCursor: boolean;
  /** Accept keyboard/gamepad input and run 60Hz emulation loop even when window is unfocused */
  backgroundInput: boolean;
  /** Virtual stylus movement speed in LCD pixels per 60Hz frame (1.0 to 6.0) */
  stylusSpeed: number;
  /** Assigned HTML5 Gamepad index (-1 = Auto/Any, 0 = Pad 1, 1 = Pad 2, 2 = Pad 3, 3 = Pad 4) */
  gamepadIndex: number;
  /** Analog stick radial deadzone (0.05 to 0.40) */
  gamepadDeadzone: number;
  /** Show advanced technical options, dual-slot manual controls, and developer tools */
  advancedMode: boolean;
  /** Toggle on-screen Score / Leaderboard HUD overlay on the LCD screen (defaults to false / OFF) */
  showScoreOverlay: boolean;
  /** Opt-in toggle for RetroAchievements components, overlays, and RAIntegration tab (defaults to false / hidden) */
  enableRetroAchievements: boolean;
  /** Skip BIOS 3D globe/splash intro via accelerated scripted stylus taps (false = authentic normal boot default) */
  fastBoot: boolean;
  /** Show toast notifications when a loaded game's high score is broken (defaults to false) */
  highScoreNotifications: boolean;
  /** Custom keyboard and gamepad input bindings */
  inputBindings: InputBindingsConfig;
}

export interface CPURegisters {
  r0: number;
  r1: number;
  r2: number;
  r3: number;
  r4: number;
  r5: number;
  r6: number;
  r7: number;
  pc: number;
  sp: number;
  flags: {
    c: boolean;
    z: boolean;
    s: boolean;
    v: boolean;
    i: boolean;
  };
  cycles: number;
}

export interface CheatToggles {
  /** Fighters Megamix: unlock hidden fighters (Kids Sarah, Janet, Hornet, Siba) */
  fmUnlockFighters: boolean;
  /** Fighters Megamix: unlock hidden modes & secret courses */
  fmUnlockModes: boolean;
  /** Mortal Kombat Trilogy: unlock hidden fighters (Ermac, Noob Saibot) */
  mktUnlockFighters: boolean;
  /** Mortal Kombat Trilogy: unlock secret "?" options menu */
  mktUnlockModes: boolean;
  /** Lights Out: unlock all puzzle levels via dedicated Unlock NVRAM */
  lightsOutUnlockLevels: boolean;
}
