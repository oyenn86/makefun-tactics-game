// Ember Squad — every tuning number in one place. The playfield is a fixed
// 1280x720 logical area; the painter scales it to the window, so no rule
// below depends on the screen size.
export const VIEW = { width: 1280, height: 720 };

/** The grid: 8 columns by 8 rows, drawn on the left; the sidebar sits right. */
export const GRID = { cols: 8, rows: 8, x: 40, y: 40, cell: 80 };
export const SIDEBAR = { x: 720, y: 40, width: 520, height: 640 };

/** Rock cells are impassable ground. Keys are "x,y". */
export const BLOCKERS = ['3,3', '4,4', '2,5', '5,2'];

/** The two sides. */
export const SIDE_HERO = 'hero';
export const SIDE_FOE = 'foe';

/**
 * Unit kinds. move/range/damage are in cells; hp is hit points.
 * Heroes: Knight, Archer, Mage. Foes: two Grunts, a Brute, a Skirmisher.
 */
export const KINDS = {
  Knight: { side: SIDE_HERO, hp: 12, move: 3, range: 1, damage: 4, color: '#4f8fd0', glyph: 'K', label: 'Knight' },
  Archer: { side: SIDE_HERO, hp: 7, move: 2, range: 3, damage: 3, color: '#79a95c', glyph: 'A', label: 'Archer' },
  Mage: { side: SIDE_HERO, hp: 6, move: 2, range: 2, damage: 5, color: '#9678d8', glyph: 'M', label: 'Mage' },
  Grunt: { side: SIDE_FOE, hp: 5, move: 2, range: 1, damage: 2, color: '#c05a4b', glyph: 'G', label: 'Grunt' },
  Brute: { side: SIDE_FOE, hp: 10, move: 1, range: 1, damage: 4, color: '#9c3a2b', glyph: 'B', label: 'Brute' },
  Skirmisher: { side: SIDE_FOE, hp: 4, move: 3, range: 2, damage: 2, color: '#d07a45', glyph: 'S', label: 'Skirmisher' },
};

/** Starting cells: heroes on the left, foes on the right. */
export const SPAWNS = {
  Knight: { x: 1, y: 6 },
  Archer: { x: 0, y: 4 },
  Mage: { x: 1, y: 2 },
  GruntA: { x: 6, y: 1 },
  GruntB: { x: 6, y: 6 },
  Brute: { x: 7, y: 3 },
  Skirmisher: { x: 6, y: 4 },
};

export const COLORS = {
  backdrop: '#0c1420',
  boardA: '#3b5c3d',
  boardB: '#2d4930',
  boardEdge: '#1a2531',
  rock: '#5a636f',
  rockTop: '#6d7683',
  move: '#4f8fd0',
  attack: '#e05348',
  picked: '#f0c64c',
  ink: '#edf0f4',
  dim: '#a7b2c2',
  panel: '#1b2634',
  panelEdge: '#324254',
  gold: '#f0c64c',
  danger: '#e05348',
  good: '#4ade80',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the fewest-rounds win is kept between visits (this browser only). */
export const BEST_KEY = 'ember-squad.best';
