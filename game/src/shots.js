// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh battle, steered by a simple player autopilot
// (attack when in range, otherwise walk toward the nearest foe, then end the
// turn), so the frame is what a short game really looks like and the same
// seed always gives the same frame.
import { SIDE_FOE, SIDE_HERO } from './config.js';
import { PHASE_HERO } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function nearestFoe(battle, unit) {
  const foes = battle.living(SIDE_FOE);
  let best = foes[0];
  let bestD = Math.abs(unit.x - best.x) + Math.abs(unit.y - best.y);
  for (const f of foes) {
    const d = Math.abs(unit.x - f.x) + Math.abs(unit.y - f.y);
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return { foe: best, dist: bestD };
}

function hitWeakest(battle, unit) {
  const inRange = battle.targets(unit);
  if (inRange.length === 0) return false;
  let victim = inRange[0];
  for (const foe of inRange) if (foe.hp < victim.hp) victim = foe;
  battle.act({ cell: { x: victim.x, y: victim.y }, cycle: false, endTurn: false });
  return true;
}

/** The reachable cell that gets the unit closest to a foe (or null if none helps). */
function closestCell(battle, unit, foe, fromDist) {
  let bestCell = null;
  let bestDist = fromDist;
  for (const k of battle.reach(unit)) {
    const [cx, cy] = k.split(',').map(Number);
    const d = Math.abs(cx - foe.x) + Math.abs(cy - foe.y);
    if (d < bestDist) {
      bestDist = d;
      bestCell = { x: cx, y: cy };
    }
  }
  return bestCell;
}

/** One hero's decision: hit the weakest in range, else walk at the nearest foe. */
function driveHero(battle, unit) {
  const { state } = battle;
  state.selected = unit.id;
  if (hitWeakest(battle, unit)) return;
  if (!unit.hasMoved) {
    const { foe, dist } = nearestFoe(battle, unit);
    const bestCell = closestCell(battle, unit, foe, dist);
    if (bestCell) {
      battle.act({ cell: bestCell, cycle: false, endTurn: false });
      hitWeakest(battle, unit);
      return;
    }
  }
  // Nothing to do with this hero: mark it done so the turn can end.
  unit.hasActed = true;
}

/** One autopilot decision for the whole hero phase: every hero acts, then the turn ends. */
function driveTurn(battle) {
  const { state } = battle;
  let guard = 0;
  while (state.phase === PHASE_HERO && !state.winner && guard < 12) {
    guard += 1;
    const ready = battle.living(SIDE_HERO).filter((u) => !u.hasActed);
    if (ready.length === 0) break;
    driveHero(battle, ready[0]);
  }
  if (state.phase === PHASE_HERO && !state.winner) {
    battle.act({ cell: null, cycle: false, endTurn: true });
  }
}

/**
 * Set `battle` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best value to show.
 */
export function poseShot(name, battle) {
  battle.reset();
  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // Round 1 in full, the foe's answer, then round 2 part-way: one hero has
    // acted and another stands picked with its blue move tiles and red attack
    // targets showing, so the frame shows the board, the ranges, the turn
    // order and the battle log mid-battle.
    driveTurn(battle);
    battle.act({ cell: null, cycle: false, endTurn: false }); // foe phase
    if (!battle.state.winner) {
      const ready = battle.living(SIDE_HERO).filter((u) => !u.hasActed);
      if (ready.length > 0) driveHero(battle, ready[0]);
      const rest = battle.living(SIDE_HERO).filter((u) => !u.hasActed);
      if (rest.length > 0) battle.state.selected = rest[0].id;
    }
    return { screen: battle.state.winner ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }
  // The end scene is a full battle to its conclusion, capped so it always ends.
  for (let round = 0; round < 40 && !battle.state.winner; round += 1) {
    driveTurn(battle);
    if (!battle.state.winner) battle.act({ cell: null, cycle: false, endTurn: false });
  }
  return { screen: SCREEN_OVER, best: battle.state.winner === SIDE_HERO ? battle.state.round : 0 };
}
