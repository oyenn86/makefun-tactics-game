// Boot and the one loop: clicks and keys are read every frame and handed to
// the battle as inputs, the battle answers by changing its state, and the
// painter draws what is there. The game moves between four screens: title,
// play, paused and over. This is a turn-based game, so there is no real-time
// clock to advance: the battle only changes when the player (or the foe
// phase) acts.
//
// ?seed=N fixes the foe AI's tie-breaks. ?shot=start|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, GRID } from './config.js';
import { createRandom } from './random.js';
import { createBattle, PHASE_HERO } from './world.js';
import { ACT_CONFIRM, ACT_CYCLE, ACT_END_TURN, ACT_PAUSE, makeInput } from './input.js';
import { END_TURN_RECT, makePainter, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { poseShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const battle = createBattle(createRandom(seed));
const painter = makePainter(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best value then lasts this visit only.
  }
}

function runShot(name) {
  const scene = poseShot(name, battle);
  let painted = 0;
  function paint() {
    painter.paint(battle, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = makeInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each action.
  function announce(message) {
    status.textContent = message;
  }

  function startBattle() {
    battle.reset();
    screen = SCREEN_PLAY;
    announce('Round 1. Your turn. Select a unit.');
  }

  function endBattle() {
    screen = SCREEN_OVER;
    if (battle.state.winner === 'hero' && (best === 0 || battle.state.round < best)) {
      best = battle.state.round;
      saveBest(best);
    }
    announce(battle.state.notice);
  }

  /** Turn a canvas click into a board cell (or null when it is not on the board). */
  function clickToCell(click) {
    const p = painter.toLogical(click.x, click.y);
    if (p.x < GRID.x || p.y < GRID.y || p.x >= GRID.x + GRID.cols * GRID.cell || p.y >= GRID.y + GRID.rows * GRID.cell) return null;
    return { x: Math.floor((p.x - GRID.x) / GRID.cell), y: Math.floor((p.y - GRID.y) / GRID.cell) };
  }

  function onBattleChanged() {
    if (battle.state.winner) endBattle();
    else announce(battle.state.notice);
  }

  /** Run the foe phase after the player ends a turn, then report what happened. */
  function handOver() {
    battle.act({ cell: null, cycle: false, endTurn: false });
    onBattleChanged();
  }

  /** Whether a logical point lands on the End Turn button. */
  function onEndTurnButton(p) {
    return p.x >= END_TURN_RECT.x && p.x <= END_TURN_RECT.x + END_TURN_RECT.width
      && p.y >= END_TURN_RECT.y && p.y <= END_TURN_RECT.y + END_TURN_RECT.height;
  }

  function handleInput() {
    const actions = input.takeActions();
    const clicks = input.takeClicks();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACT_CONFIRM || clicks.length > 0) startBattle();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACT_PAUSE | ACT_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Battle resumed.');
      }
      return;
    }
    // SCREEN_PLAY
    if (actions & ACT_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & ACT_CYCLE) {
      battle.act({ cell: null, cycle: true, endTurn: false });
      announce(battle.state.notice);
    }
    if (actions & ACT_END_TURN) {
      battle.act({ cell: null, cycle: false, endTurn: true });
      handOver();
      return;
    }
    for (const click of clicks) {
      if (battle.state.phase !== PHASE_HERO || battle.state.winner) break;
      const p = painter.toLogical(click.x, click.y);
      if (onEndTurnButton(p)) {
        battle.act({ cell: null, cycle: false, endTurn: true });
        handOver();
        break;
      }
      const cell = clickToCell(click);
      if (!cell) continue;
      battle.act({ cell, cycle: false, endTurn: false });
      onBattleChanged();
      if (battle.state.winner) break;
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    handleInput();
    painter.paint(battle, screen, best);
  }

  // Leaving the tab pauses a running battle rather than letting it sit unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Squad. Press Space or click to begin the battle.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
