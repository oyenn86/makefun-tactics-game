// Drawing only: the battle's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with the backdrop colour. Flat shapes and canvas text for the board,
// the units, the turn-order sidebar and the log.
import { BLOCKERS, COLORS, FONT, GRID, SIDEBAR, SIDE_FOE, SIDE_HERO, VIEW } from './config.js';
import { PHASE_FOE, PHASE_HERO } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The End Turn button, in logical coordinates; the loop turns panel clicks into turns with it. */
export const END_TURN_RECT = { x: SIDEBAR.x + 20, y: SIDEBAR.y + SIDEBAR.height - 76, width: SIDEBAR.width - 40, height: 56 };

const BLOCKED = new Set(BLOCKERS);

export function makePainter(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function fit() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  function say(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    ctx.font = fonts.get(size);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.fillText(value, x, y);
  }

  function box(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  function dot(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function cellMiddle(x, y) {
    return [GRID.x + x * GRID.cell + GRID.cell / 2, GRID.y + y * GRID.cell + GRID.cell / 2];
  }

  function paintBoard(battle) {
    for (let y = 0; y < GRID.rows; y += 1) {
      for (let x = 0; x < GRID.cols; x += 1) {
        box(GRID.x + x * GRID.cell, GRID.y + y * GRID.cell, GRID.cell, GRID.cell, (x + y) % 2 === 0 ? COLORS.boardA : COLORS.boardB);
      }
    }
    // Column letters and row numbers.
    for (let x = 0; x < GRID.cols; x += 1) say(String.fromCharCode(65 + x), GRID.x + x * GRID.cell + GRID.cell / 2, GRID.y - 12, 16, COLORS.dim, 'center');
    for (let y = 0; y < GRID.rows; y += 1) say(String(y + 1), GRID.x - 12, GRID.y + y * GRID.cell + GRID.cell / 2 + 6, 16, COLORS.dim, 'right');
    // Rocks.
    for (const k of BLOCKED) {
      const [x, y] = k.split(',').map(Number);
      box(GRID.x + x * GRID.cell + 8, GRID.y + y * GRID.cell + 8, GRID.cell - 16, GRID.cell - 16, COLORS.rock);
      box(GRID.x + x * GRID.cell + 18, GRID.y + y * GRID.cell + 18, GRID.cell - 36, GRID.cell - 36, COLORS.rockTop);
    }
    // Move and attack ranges for the picked unit.
    const sel = battle.selectedUnit();
    if (sel && battle.state.phase === PHASE_HERO && !sel.hasActed) {
      if (!sel.hasMoved) {
        ctx.globalAlpha = 0.45;
        for (const k of battle.reach(sel)) {
          const [x, y] = k.split(',').map(Number);
          box(GRID.x + x * GRID.cell + 2, GRID.y + y * GRID.cell + 2, GRID.cell - 4, GRID.cell - 4, COLORS.move);
        }
        ctx.globalAlpha = 1;
      }
      ctx.globalAlpha = 0.5;
      for (const foe of battle.targets(sel)) {
        box(GRID.x + foe.x * GRID.cell + 2, GRID.y + foe.y * GRID.cell + 2, GRID.cell - 4, GRID.cell - 4, COLORS.attack);
      }
      ctx.globalAlpha = 1;
    }
    // Grid lines.
    ctx.strokeStyle = COLORS.boardEdge;
    ctx.lineWidth = 2;
    for (let i = 0; i <= GRID.cols; i += 1) {
      ctx.beginPath();
      ctx.moveTo(GRID.x + i * GRID.cell, GRID.y);
      ctx.lineTo(GRID.x + i * GRID.cell, GRID.y + GRID.rows * GRID.cell);
      ctx.stroke();
    }
    for (let i = 0; i <= GRID.rows; i += 1) {
      ctx.beginPath();
      ctx.moveTo(GRID.x, GRID.y + i * GRID.cell);
      ctx.lineTo(GRID.x + GRID.cols * GRID.cell, GRID.y + i * GRID.cell);
      ctx.stroke();
    }
  }

  function healthBar(cx, cy, unit) {
    const w = 48;
    box(cx - w / 2, cy - 44, w, 7, '#101820');
    const frac = unit.hp / unit.maxHp;
    box(cx - w / 2, cy - 44, w * frac, 7, frac > 0.5 ? COLORS.good : frac > 0.25 ? COLORS.gold : COLORS.danger);
    say(`${unit.hp}/${unit.maxHp}`, cx, cy - 48, 13, COLORS.ink, 'center');
  }

  function turnRow(battle, u, y) {
    const done = u.side === SIDE_HERO && u.hasActed;
    const marker = battle.state.selected === u.id ? '▶ ' : '   ';
    const gone = u.hp <= 0 ? '  (fallen)' : '';
    say(`${marker}${u.label}  ${u.hp}/${u.maxHp} HP  ·  move ${u.move} · range ${u.range} · dmg ${u.damage}${done ? '  (done)' : ''}${gone}`, SIDEBAR.x + 20, y, 17, u.side === SIDE_HERO ? COLORS.ink : '#f0a49c');
  }

  function paintFigures(battle) {
    for (const u of battle.state.units) {
      if (u.hp <= 0) continue;
      const [cx, cy] = cellMiddle(u.x, u.y);
      if (battle.state.selected === u.id) {
        ctx.strokeStyle = COLORS.picked;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, 34, 0, Math.PI * 2);
        ctx.stroke();
      }
      dot(cx, cy, 28, u.color);
      ctx.strokeStyle = '#101820';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 28, 0, Math.PI * 2);
      ctx.stroke();
      say(u.glyph, cx, cy + 9, 28, '#ffffff', 'center');
      healthBar(cx, cy, u);
    }
  }

  function paintSidebar(battle) {
    const { state } = battle;
    box(SIDEBAR.x - 4, SIDEBAR.y - 4, SIDEBAR.width + 8, SIDEBAR.height + 8, COLORS.panelEdge);
    box(SIDEBAR.x, SIDEBAR.y, SIDEBAR.width, SIDEBAR.height, COLORS.panel);
    let y = SIDEBAR.y + 40;
    say(`Round ${state.round}`, SIDEBAR.x + 20, y, 28, COLORS.ink);
    say(state.phase === PHASE_HERO ? 'Your turn' : 'Enemy turn', SIDEBAR.x + SIDEBAR.width - 20, y, 24, state.phase === PHASE_HERO ? COLORS.good : COLORS.danger, 'right');
    y += 34;
    say(state.notice, SIDEBAR.x + 20, y, 17, COLORS.dim);
    y += 36;
    // Turn order: heroes first, then foes, each with health.
    say('Turn order', SIDEBAR.x + 20, y, 20, COLORS.gold);
    y += 28;
    const order = [...state.units].sort((a, b) => (a.side === b.side ? a.id - b.id : a.side === SIDE_HERO ? -1 : 1));
    for (const u of order) {
      turnRow(battle, u, y);
      y += 24;
    }
    y += 10;
    // Battle log, last 6 lines.
    say('Battle log', SIDEBAR.x + 20, y, 20, COLORS.gold);
    y += 26;
    const log = state.log.slice(-6);
    if (log.length === 0) say('No actions yet. Select a unit on the board.', SIDEBAR.x + 20, y, 16, COLORS.dim);
    for (const line of log) {
      say(line, SIDEBAR.x + 20, y, 16, COLORS.dim);
      y += 22;
    }
    // End Turn button.
    if (state.phase === PHASE_HERO && !state.winner) {
      box(END_TURN_RECT.x, END_TURN_RECT.y, END_TURN_RECT.width, END_TURN_RECT.height, '#2b6cb0');
      say('End Turn  (E)', SIDEBAR.x + SIDEBAR.width / 2, END_TURN_RECT.y + 36, 22, '#ffffff', 'center');
    }
  }

  function paintOverlay(title, lines, hint) {
    const width = 640;
    const height = 200 + lines.length * 36 + 70;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    box(x - 6, y - 6, width + 12, height + 12, COLORS.panelEdge);
    box(x, y, width, height, COLORS.panel);
    say(title, VIEW.width / 2, y + 56, 40, COLORS.ink, 'center');
    lines.forEach((line, i) => {
      say(line, VIEW.width / 2, y + 108 + i * 36, 22, i === 0 ? COLORS.gold : COLORS.ink, 'center');
    });
    say(hint, VIEW.width / 2, y + height - 30, 18, COLORS.dim, 'center');
  }

  function paint(battle, screen, best) {
    fit();
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    ctx.fillStyle = COLORS.backdrop;
    ctx.fillRect(-view.x / view.scale, -view.y / view.scale, VIEW.width + 2 * (view.x / view.scale), VIEW.height + 2 * (view.y / view.scale));
    paintBoard(battle);
    paintFigures(battle);
    paintSidebar(battle);
    if (screen === SCREEN_TITLE) {
      paintOverlay('EMBER SQUAD', ['Three heroes. Four enemies. One field.', 'Click a unit, move into range, strike —', 'then end your turn and watch the enemy answer.'], 'Press Space or click to begin');
    } else if (screen === SCREEN_PAUSED) {
      paintOverlay('PAUSED', ['The battle waits.'], 'Press P or Space to return');
    } else if (screen === SCREEN_OVER) {
      const won = battle.state.winner === SIDE_HERO;
      const lost = 3 - battle.living(SIDE_HERO).length;
      paintOverlay(won ? 'VICTORY!' : 'DEFEAT', [
        won ? `The field is yours in ${battle.state.round} round${battle.state.round === 1 ? '' : 's'}.` : 'The squad has fallen.',
        `Heroes lost: ${lost} of 3.`,
        `Fewest rounds to win: ${best === 0 ? '—' : best}.`,
      ], 'Press Space or click to fight again');
    }
  }

  /** Convert a pointer position in canvas CSS pixels to logical playfield coordinates. */
  function toLogical(cssX, cssY) {
    const ratio = window.devicePixelRatio || 1;
    return {
      x: (cssX * ratio - view.x) / view.scale,
      y: (cssY * ratio - view.y) / view.scale,
    };
  }

  return { paint, view, toLogical };
}
