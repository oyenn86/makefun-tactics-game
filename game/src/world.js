// The game's rules and state, with no drawing and no browser in it: an 8x8
// board, three heroes against four foes, move and attack ranges, and a turn
// order that alternates the hero phase and the foe phase. The battle only
// changes when act() is called, so the loop can drive it from clicks, keys,
// or the screenshot autopilot alike. Every action leaves a one-line notice
// in state.notice, which the loop announces.
import { BLOCKERS, GRID, KINDS, SIDE_FOE, SIDE_HERO, SPAWNS } from './config.js';

export const PHASE_HERO = 'hero';
export const PHASE_FOE = 'foe';

const BLOCKED = new Set(BLOCKERS);

function cellKey(x, y) {
  return `${x},${y}`;
}

function dist(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

function colName(x) {
  return String.fromCharCode(65 + x);
}

export function createBattle(random) {
  const state = {
    units: [],
    phase: PHASE_HERO,
    round: 1,
    selected: -1,
    winner: null,
    log: [],
    notice: 'Your turn — select a unit.',
  };
  let nextId = 1;

  function spawn(kindName, at, label) {
    const kind = KINDS[kindName];
    const unit = {
      id: nextId, side: kind.side, kind: kindName, label: label || kind.label,
      x: at.x, y: at.y, hp: kind.hp, maxHp: kind.hp, move: kind.move,
      range: kind.range, damage: kind.damage, color: kind.color, glyph: kind.glyph,
      hasMoved: false, hasActed: false,
    };
    nextId += 1;
    state.units.push(unit);
    return unit;
  }

  function reset() {
    state.units.length = 0;
    nextId = 1;
    spawn('Knight', SPAWNS.Knight);
    spawn('Archer', SPAWNS.Archer);
    spawn('Mage', SPAWNS.Mage);
    spawn('Grunt', SPAWNS.GruntA, 'Grunt A');
    spawn('Grunt', SPAWNS.GruntB, 'Grunt B');
    spawn('Brute', SPAWNS.Brute);
    spawn('Skirmisher', SPAWNS.Skirmisher);
    state.phase = PHASE_HERO;
    state.round = 1;
    state.selected = -1;
    state.winner = null;
    state.log.length = 0;
    state.notice = 'Your turn — select a unit.';
  }

  function unitAt(x, y) {
    return state.units.find((u) => u.x === x && u.y === y) || null;
  }

  function living(side) {
    return state.units.filter((u) => u.hp > 0 && u.side === side);
  }

  function selectedUnit() {
    return state.units.find((u) => u.id === state.selected) || null;
  }

  function blocked(x, y, self) {
    if (x < 0 || x >= GRID.cols || y < 0 || y >= GRID.rows) return true;
    if (BLOCKED.has(cellKey(x, y))) return true;
    const occupant = unitAt(x, y);
    return occupant !== null && occupant !== self;
  }

  /** Every cell the unit can reach this turn (breadth-first, 4-directional). */
  function reach(unit) {
    const seen = new Set([cellKey(unit.x, unit.y)]);
    let edge = [[unit.x, unit.y]];
    for (let step = 0; step < unit.move; step += 1) {
      const next = [];
      for (const [x, y] of edge) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx;
          const ny = y + dy;
          const k = cellKey(nx, ny);
          if (!seen.has(k) && !blocked(nx, ny, unit)) {
            seen.add(k);
            next.push([nx, ny]);
          }
        }
      }
      edge = next;
      if (edge.length === 0) break;
    }
    seen.delete(cellKey(unit.x, unit.y));
    return seen;
  }

  /** Living foes the unit can hit from where it stands. */
  function targets(unit) {
    const foeSide = unit.side === SIDE_HERO ? SIDE_FOE : SIDE_HERO;
    return living(foeSide).filter((foe) => dist(unit.x, unit.y, foe.x, foe.y) <= unit.range);
  }

  function settle() {
    if (living(SIDE_FOE).length === 0) {
      state.winner = SIDE_HERO;
      state.notice = 'Victory! The ember squad holds the field.';
      return true;
    }
    if (living(SIDE_HERO).length === 0) {
      state.winner = SIDE_FOE;
      state.notice = 'Defeat. The squad has fallen.';
      return true;
    }
    return false;
  }

  function strike(attacker, defender) {
    defender.hp -= attacker.damage;
    attacker.hasActed = true;
    attacker.hasMoved = true;
    state.log.push(`${attacker.label} hits ${defender.label} for ${attacker.damage}.`);
    if (defender.hp <= 0) {
      defender.hp = 0;
      state.log.push(`${defender.label} falls!`);
      if (state.selected === defender.id) state.selected = -1;
    }
    settle();
  }

  function stepTo(unit, x, y) {
    unit.x = x;
    unit.y = y;
    unit.hasMoved = true;
    state.log.push(`${unit.label} moves to ${colName(x)}${y + 1}.`);
  }

  function endHeroPhase() {
    state.selected = -1;
    state.phase = PHASE_FOE;
    state.notice = 'Enemy turn…';
  }

  /** Nearest living hero to a foe, with a random tie-break so fights vary by seed. */
  function pickPrey(foe, heroes) {
    let prey = heroes[0];
    let best = dist(foe.x, foe.y, prey.x, prey.y);
    for (const h of heroes) {
      const d = dist(foe.x, foe.y, h.x, h.y);
      if (d < best || (d === best && random() < 0.5)) {
        best = d;
        prey = h;
      }
    }
    return prey;
  }

  /** The weakest unit among those in range — the foe's strike target. */
  function pickVictim(inRange) {
    let victim = inRange[0];
    for (const h of inRange) if (h.hp < victim.hp) victim = h;
    return victim;
  }

  /** The foe phase, run in full: each foe walks toward the nearest hero, then hits. */
  function runFoePhase() {
    for (const foe of living(SIDE_FOE)) {
      if (state.winner) break;
      const heroes = living(SIDE_HERO);
      if (heroes.length === 0) break;
      const prey = pickPrey(foe, heroes);
      let inRange = targets(foe);
      if (inRange.length === 0) {
        // Walk to the reachable cell closest to the prey.
        const cells = reach(foe);
        let bestCell = null;
        let bestDist = dist(foe.x, foe.y, prey.x, prey.y);
        for (const k of cells) {
          const [cx, cy] = k.split(',').map(Number);
          const d = dist(cx, cy, prey.x, prey.y);
          if (d < bestDist || (d === bestDist && random() < 0.3)) {
            bestDist = d;
            bestCell = [cx, cy];
          }
        }
        if (bestCell) stepTo(foe, bestCell[0], bestCell[1]);
        inRange = targets(foe);
      }
      if (inRange.length > 0) strike(foe, pickVictim(inRange));
    }
    if (!state.winner) {
      state.phase = PHASE_HERO;
      state.round += 1;
      for (const u of living(SIDE_HERO)) {
        u.hasMoved = false;
        u.hasActed = false;
      }
      state.notice = `Round ${state.round} — your turn.`;
    }
  }

  function describe(unit) {
    return `${unit.label} selected — move ${unit.move}, range ${unit.range}, damage ${unit.damage}.`;
  }

  /**
   * One player input. `input` is { cell: {x,y}|null, cycle, endTurn }.
   * When the phase is foe, any call runs the whole foe phase instead.
   */
  function act(input) {
    if (state.winner) return;
    if (state.phase === PHASE_FOE) {
      runFoePhase();
      return;
    }
    if (input.endTurn) {
      endHeroPhase();
      return;
    }
    if (input.cycle) {
      const ready = living(SIDE_HERO).filter((u) => !u.hasActed);
      if (ready.length > 0) {
        const at = ready.findIndex((u) => u.id === state.selected);
        const next = ready[(at + 1) % ready.length];
        state.selected = next.id;
        state.notice = describe(next);
      }
      return;
    }
    if (!input.cell) return;
    const { x, y } = input.cell;
    if (x < 0 || x >= GRID.cols || y < 0 || y >= GRID.rows) return;
    const clicked = unitAt(x, y);
    const sel = selectedUnit();
    if (clicked && clicked.side === SIDE_HERO && !clicked.hasActed) {
      state.selected = clicked.id;
      state.notice = describe(clicked);
      return;
    }
    if (sel && !sel.hasActed) {
      if (clicked && clicked.side === SIDE_FOE) {
        if (targets(sel).some((foe) => foe.id === clicked.id)) {
          strike(sel, clicked);
          return;
        }
        state.notice = `${clicked.label} is out of ${sel.label}'s range (${sel.range}). Move closer first.`;
        return;
      }
      if (!clicked && !sel.hasMoved && reach(sel).has(cellKey(x, y))) {
        stepTo(sel, x, y);
        return;
      }
      if (!clicked) {
        state.selected = -1;
        state.notice = 'Your turn — select a unit.';
      }
    }
  }

  reset();
  return { state, reset, act, reach, targets, unitAt, living, selectedUnit };
}
