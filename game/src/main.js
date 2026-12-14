// Bannerfall Tactics - game state, input, combat resolution, turn flow.
import { MAPS, movementRange, attackTiles, pixelToTile, terrainAt, pathTo } from './board.js';
import { playerRoster, enemyRoster, canStrike, forecast, strikeDamage, hitChance } from './units.js';
import { planEnemyTurn } from './ai.js';
import { drawGame } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

let state = null;
let animation = null;   // {unit, path, step, t, done}
let bannerUntil = 0;

function newGame(mission) {
  state = {
    mission,
    map: MAPS[mission],
    units: [...playerRoster(), ...enemyRoster(mission)],
    phase: 'player',
    round: 1,
    selected: null,
    mode: 'idle',            // idle | moving | moved
    moveTiles: null,
    movePrev: null,
    attackTiles: null,
    hover: null,
    focusUnit: null,
    focusTerrain: null,
    forecast: null,
    forecastTarget: null,
    banner: null,
    over: false,
    victory: false,
    buttons: [],
    log: ['The squad takes the field. Your move, commander.'],
  };
  showBanner('YOUR TURN');
  if (SHOT) stageShot(SHOT);
}

function showBanner(text) {
  state.banner = text;
  bannerUntil = performance.now() + 1100;
}

function log(line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.shift();
}

function unitAt(x, y) {
  return state.units.find(u => u.hp > 0 && u.x === x && u.y === y) || null;
}

function select(unit) {
  state.selected = unit;
  state.focusUnit = unit;
  state.focusTerrain = terrainAt(state.map, unit.x, unit.y);
  state.forecast = null;
  state.forecastTarget = null;
  if (unit.side === 'player' && !unit.acted && state.phase === 'player') {
    const { tiles, prev } = movementRange(state.map, unit, state.units);
    state.moveTiles = tiles;
    state.movePrev = prev;
    state.attackTiles = attackTiles(state.map, unit, unit);
    state.mode = 'moving';
  } else {
    state.moveTiles = null;
    state.attackTiles = attackTiles(state.map, unit, unit);
    state.mode = 'idle';
  }
}

function deselect() {
  state.selected = null;
  state.mode = 'idle';
  state.moveTiles = null;
  state.attackTiles = null;
  state.forecast = null;
  state.forecastTarget = null;
}

function afterMove(unit) {
  state.mode = 'moved';
  state.moveTiles = null;
  state.attackTiles = attackTiles(state.map, unit, unit);
  // Auto-open the forecast on the first reachable target.
  const target = state.units.find(u => u.hp > 0 && u.side !== unit.side &&
    (unit.healer ? u.side === unit.side : true) && canStrike(state.map, unit, u));
  const healTarget = unit.healer
    ? state.units.find(u => u.hp > 0 && u.side === 'player' && u !== unit &&
        u.hp < u.maxHp && canStrike(state.map, unit, u))
    : null;
  const pick = unit.healer ? healTarget : target;
  if (pick) setForecast(unit, pick);
}

function setForecast(attacker, defender) {
  state.forecastTarget = defender;
  state.forecast = forecast(state.map, attacker, defender);
  state.focusUnit = defender;
  state.focusTerrain = terrainAt(state.map, defender.x, defender.y);
}

function animateMove(unit, path, done) {
  if (path.length <= 1) { done(); return; }
  animation = { unit, path, step: 1, t: 0, done };
}

function resolveStrike(attacker, defender) {
  const hit = Math.random() * 100 < hitChance(state.map, attacker, defender);
  if (!hit) {
    log(attacker.name + ' strikes at ' + defender.name + ' - MISS (terrain cover).');
    return;
  }
  let dmg = strikeDamage(state.map, attacker, defender);
  const crit = Math.random() * 100 < attacker.crit;
  if (crit) dmg = Math.floor(dmg * 1.6);
  defender.hp = Math.max(0, defender.hp - dmg);
  defender.flash = 8;
  log(attacker.name + (crit ? ' CRITS ' : ' hits ') + defender.name +
      ' for ' + dmg + (defender.hp === 0 ? ' - down!' : ' (' + defender.hp + ' HP left).'));
}

function doAttack(attacker, defender) {
  if (attacker.healer && defender.side === attacker.side) {
    const healed = Math.min(attacker.healPower, defender.maxHp - defender.hp);
    defender.hp += healed;
    log(attacker.name + ' mends ' + defender.name + ' for ' + healed + ' HP.');
  } else {
    resolveStrike(attacker, defender);
    if (defender.hp > 0 && canStrike(state.map, defender, attacker)) {
      resolveStrike(defender, attacker);
    }
  }
  attacker.acted = true;
  deselect();
  checkEnd();
  maybeAutoEndTurn();
}

// When every living squad member has acted, hand over without a click.
function maybeAutoEndTurn() {
  if (state.over || state.phase !== 'player') return;
  const pending = state.units.some(u => u.side === 'player' && u.hp > 0 && !u.acted);
  if (!pending) {
    log('Squad spent - enemy phase.');
    setTimeout(endPlayerTurn, SHOT ? 60 : 650);
  }
}

function checkEnd() {
  const players = state.units.some(u => u.side === 'player' && u.hp > 0);
  const enemies = state.units.some(u => u.side === 'enemy' && u.hp > 0);
  if (!enemies || !players) {
    state.over = true;
    state.victory = !enemies && players;
    log(state.victory ? 'Victory! The field is yours.' : 'Defeat. The banner falls.');
  }
}

function endPlayerTurn() {
  if (state.phase !== 'player' || state.over || animation) return;
  deselect();
  state.phase = 'enemy';
  showBanner('ENEMY TURN');
  log('Enemy phase - the raiders move.');
  setTimeout(runEnemyPhase, SHOT ? 60 : 750);
}

function runEnemyPhase() {
  const orders = planEnemyTurn(state.map, state.units);
  let i = 0;
  const next = () => {
    if (state.over) return;
    if (i >= orders.length) {
      state.round += 1;
      state.phase = 'player';
      for (const u of state.units) {
        u.acted = false;
        const t = terrainAt(state.map, u.x, u.y);
        if (u.hp > 0 && t && t.heal) {
          const healed = Math.min(t.heal, u.maxHp - u.hp);
          if (healed > 0) { u.hp += healed; log(u.name + ' recovers ' + healed + ' HP on the fort.'); }
        }
      }
      showBanner('YOUR TURN');
      log('Round ' + state.round + ' - your move.');
      return;
    }
    const order = orders[i++];
    const foe = order.unit;
    if (foe.hp <= 0) { next(); return; }
    const { prev } = movementRange(state.map, foe, state.units);
    const path = pathTo(prev, foe, order.to);
    animateMove(foe, path, () => {
      foe.x = order.to.x; foe.y = order.to.y;
      if (order.target && order.target.hp > 0 && canStrike(state.map, foe, order.target)) {
        resolveStrike(foe, order.target);
        if (order.target.hp > 0 && canStrike(state.map, order.target, foe)) {
          resolveStrike(order.target, foe);
        }
        checkEnd();
      }
      setTimeout(next, SHOT ? 30 : 260);
    });
  };
  next();
}

function handleTile(tile) {
  if (state.over || state.phase !== 'player' || animation) return;
  const clicked = unitAt(tile.x, tile.y);
  const sel = state.selected;

  // Confirm a forecast by clicking the target again.
  if (sel && state.forecastTarget && clicked === state.forecastTarget &&
      (state.mode === 'moved' || state.mode === 'moving')) {
    if (state.mode === 'moving' && (sel.x !== tile.x || sel.y !== tile.y)) {
      // still in place; attacking from current tile is fine
    }
    doAttack(sel, clicked);
    return;
  }
  // First click on a reachable target: show forecast.
  if (sel && clicked && clicked !== sel && state.mode !== 'idle' &&
      canStrike(state.map, sel, clicked) &&
      (sel.healer ? clicked.side === 'player' : clicked.side === 'enemy')) {
    setForecast(sel, clicked);
    return;
  }
  // Move to a highlighted tile.
  if (sel && state.mode === 'moving' && state.moveTiles &&
      state.moveTiles.some(t => t.x === tile.x && t.y === tile.y) && !clicked) {
    const path = pathTo(state.movePrev, sel, tile);
    const unit = sel;
    state.moveTiles = null;
    state.attackTiles = null;
    animateMove(unit, path, () => {
      unit.x = tile.x; unit.y = tile.y;
      unit.moved = true;
      afterMove(unit);
    });
    return;
  }
  if (clicked) { select(clicked); return; }
  state.focusUnit = null;
  state.focusTerrain = terrainAt(state.map, tile.x, tile.y);
  deselect();
}

canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  const px = (e.clientX - r.left) * 1280 / r.width;
  const py = (e.clientY - r.top) * 720 / r.height;
  state.hover = pixelToTile(px, py);
});

canvas.addEventListener('click', (e) => {
  const r = canvas.getBoundingClientRect();
  const px = (e.clientX - r.left) * 1280 / r.width;
  const py = (e.clientY - r.top) * 720 / r.height;
  for (const b of state.buttons) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      pressButton(b.id);
      return;
    }
  }
  const tile = pixelToTile(px, py);
  if (tile) handleTile(tile);
});

function pressButton(id) {
  if (id === 'endturn') endPlayerTurn();
  else if (id === 'wait' && state.selected) {
    state.selected.acted = true;
    log(state.selected.name + ' holds position.');
    deselect();
  } else if (id === 'cancel') deselect();
  else if (id === 'restart') newGame(state.mission);
  else if (id === 'mission2') newGame(1);
  else if (id === 'mission1') newGame(0);
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); endPlayerTurn(); }
  else if (e.key === 'r' || e.key === 'R') newGame(state.mission);
  else if (e.key === 'n' || e.key === 'N') newGame(1);
  else if (e.key === 'Escape') deselect();
});

// Screenshot staging: ?shot=cover|move|battle|victory
function stageShot(kind) {
  state.banner = null;
  const byName = (n) => state.units.find(u => u.name === n);
  if (kind === 'cover') {
    const knight = byName('Ser Alden');
    knight.x = 4; knight.y = 4;
    byName('Mira').x = 4; byName('Mira').y = 3;
    byName('Tomas').x = 3; byName('Tomas').y = 5;
    byName('Ysolt').x = 3; byName('Ysolt').y = 2;
    byName('Brother Fen').x = 3; byName('Brother Fen').y = 4;
    select(knight);
    log('Ser Alden advances to the ford. Blue: move, red: strike.');
  } else if (kind === 'move') {
    const archer = byName('Tomas');
    archer.x = 5; archer.y = 5;
    byName('Ser Alden').x = 6; byName('Ser Alden').y = 4;
    select(archer);
    log('Tomas on the hill: +1 range over the river line.');
  } else if (kind === 'battle') {
    const knight = byName('Ser Alden');
    knight.x = 8; knight.y = 4;
    const brute = state.units.find(u => u.kind === 'brute');
    brute.x = 9; brute.y = 4; brute.hp = 21;
    byName('Mira').x = 8; byName('Mira').y = 3;
    byName('Tomas').x = 6; byName('Tomas').y = 5;
    select(knight);
    state.mode = 'moved';
    state.moveTiles = null;
    setForecast(knight, brute);
    log('Forecast before committing: damage, hit, counter.');
  } else if (kind === 'victory') {
    for (const u of state.units) if (u.side === 'enemy') u.hp = 0;
    state.round = 6;
    state.over = true;
    state.victory = true;
    log('Victory! The field is yours.');
  }
}

function frame(time) {
  if (state.banner && time > bannerUntil && !SHOT) state.banner = null;
  if (animation) {
    animation.t += 1;
    if (animation.t >= 7) {
      animation.t = 0;
      const tile = animation.path[animation.step];
      animation.unit.x = tile.x;
      animation.unit.y = tile.y;
      animation.step += 1;
      if (animation.step >= animation.path.length) {
        const done = animation.done;
        animation = null;
        done();
      }
    }
  }
  for (const u of state.units) if (u.flash > 0) u.flash -= 1;
  drawGame(ctx, state, time);
  requestAnimationFrame(frame);
}

newGame(params.get('mission') === '2' ? 1 : 0);
requestAnimationFrame(frame);
