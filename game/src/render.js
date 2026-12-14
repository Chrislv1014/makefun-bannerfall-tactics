// Bannerfall Tactics - canvas rendering: board, units, overlays, panels.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, tileCenter } from './board.js';

const TILE_COLORS = {
  '.': ['#7fae5a', '#76a653'],
  'R': ['#c9b083', '#c2a87a'],
  'F': ['#4e7d46', '#47743f'],
  'H': ['#a8a06b', '#9d955f'],
  'T': ['#9aa3ad', '#8f99a3'],
  'W': ['#3f7fbf', '#3976b3'],
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function seeded(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function drawTerrainTile(ctx, ch, x, y, time) {
  const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
  const colors = TILE_COLORS[ch] || TILE_COLORS['.'];
  ctx.fillStyle = colors[(x + y) % 2];
  ctx.fillRect(px, py, TILE, TILE);
  if (ch === 'F') {
    for (let i = 0; i < 3; i++) {
      const tx = px + 12 + seeded(x, y, i) * 40;
      const ty = py + 16 + seeded(y, x, i + 9) * 34;
      ctx.fillStyle = '#2f5a30';
      ctx.beginPath();
      ctx.moveTo(tx, ty - 15); ctx.lineTo(tx - 9, ty + 6); ctx.lineTo(tx + 9, ty + 6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5a4030';
      ctx.fillRect(tx - 2, ty + 6, 4, 6);
    }
  } else if (ch === 'H') {
    ctx.strokeStyle = 'rgba(90,80,40,.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 10, py + 46); ctx.lineTo(px + 32, py + 18); ctx.lineTo(px + 54, py + 46);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.beginPath();
    ctx.moveTo(px + 26, py + 27); ctx.lineTo(px + 32, py + 18); ctx.lineTo(px + 38, py + 27);
    ctx.closePath(); ctx.fill();
  } else if (ch === 'W') {
    ctx.strokeStyle = 'rgba(255,255,255,.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const wy = py + 20 + i * 22 + Math.sin(time / 600 + x + i) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 8, wy);
      ctx.quadraticCurveTo(px + 22, wy - 5, px + 36, wy);
      ctx.quadraticCurveTo(px + 48, wy + 5, px + 58, wy);
      ctx.stroke();
    }
  } else if (ch === 'T') {
    ctx.fillStyle = '#6e7883';
    ctx.fillRect(px + 12, py + 14, 40, 36);
    ctx.fillStyle = '#59636d';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 12 + i * 11, py + 8, 7, 9);
    ctx.fillStyle = '#39424c';
    ctx.fillRect(px + 27, py + 32, 10, 18);
    ctx.fillStyle = '#c8402e';
    ctx.beginPath();
    ctx.moveTo(px + 32, py + 8); ctx.lineTo(px + 46, py + 12); ctx.lineTo(px + 32, py + 16);
    ctx.closePath(); ctx.fill();
  } else if (ch === '.') {
    ctx.fillStyle = 'rgba(255,255,255,.13)';
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(px + 8 + seeded(x, y, i + 20) * 46, py + 10 + seeded(y, x, i + 30) * 44, 3, 5);
    }
  }
  ctx.strokeStyle = 'rgba(20,30,20,.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + .5, py + .5, TILE - 1, TILE - 1);
}

function drawUnit(ctx, unit, time, selected) {
  const { px, py } = tileCenter(unit.x, unit.y);
  const bob = unit.acted ? 0 : Math.sin(time / 420 + unit.bobSeed) * 1.6;
  const cy = py - 2 + bob;
  const mine = unit.side === 'player';
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.beginPath(); ctx.ellipse(px, py + 20, 19, 6, 0, 0, 6.29); ctx.fill();
  // shield token
  ctx.beginPath();
  ctx.moveTo(px - 17, cy - 19);
  ctx.lineTo(px + 17, cy - 19);
  ctx.lineTo(px + 17, cy + 4);
  ctx.quadraticCurveTo(px + 17, cy + 17, px, cy + 23);
  ctx.quadraticCurveTo(px - 17, cy + 17, px - 17, cy + 4);
  ctx.closePath();
  const grad = ctx.createLinearGradient(px, cy - 20, px, cy + 24);
  if (unit.flash > 0) { grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, '#ffb3a0'); }
  else if (mine) { grad.addColorStop(0, '#4a86c8'); grad.addColorStop(1, '#274f7d'); }
  else { grad.addColorStop(0, '#c0503c'); grad.addColorStop(1, '#7d2a1e'); }
  ctx.fillStyle = grad; ctx.fill();
  ctx.lineWidth = selected ? 3.5 : 2;
  ctx.strokeStyle = selected ? '#ffd94d' : (mine ? '#dceeff' : '#ffd9cf');
  ctx.stroke();
  ctx.fillStyle = unit.acted ? 'rgba(255,255,255,.45)' : '#ffffff';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(unit.glyph, px, cy - 3);
  // class pips: ranged / healer markers
  ctx.font = 'bold 10px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  if (unit.healer) ctx.fillText('+', px + 13, cy - 14);
  else if (unit.ranged) ctx.fillText('~', px + 13, cy - 14);
  // hp bar
  const w = 38, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.fillRect(px - w / 2, py + 23, w, 6);
  ctx.fillStyle = frac > .5 ? '#58c95c' : frac > .25 ? '#e8b93e' : '#e04a3a';
  ctx.fillRect(px - w / 2 + 1, py + 24, (w - 2) * frac, 4);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px Verdana, sans-serif';
  ctx.fillText(unit.hp + '', px, py + 26.5);
  if (unit.acted) {
    ctx.fillStyle = 'rgba(30,36,44,.35)';
    ctx.beginPath(); ctx.arc(px, cy, 21, 0, 6.29); ctx.fill();
  }
}

export function drawGame(ctx, state, time) {
  const { map, units } = state;
  ctx.fillStyle = '#141a24';
  ctx.fillRect(0, 0, 1280, 720);
  // header banner
  ctx.fillStyle = '#1d2735';
  ctx.fillRect(0, 0, 1280, 68);
  ctx.fillStyle = '#e8dcc0';
  ctx.font = 'bold 27px Georgia, serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('BANNERFALL TACTICS', 36, 26);
  ctx.font = '14px Verdana, sans-serif';
  ctx.fillStyle = '#a9b8c8';
  ctx.fillText(map.name + '  ·  ' + map.goal, 36, 50);
  ctx.textAlign = 'right';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillStyle = state.phase === 'player' ? '#8fd0ff' : '#ffb09a';
  const phaseText = state.over ? 'BATTLE OVER'
    : state.phase === 'player' ? 'YOUR TURN' : 'ENEMY TURN';
  ctx.fillText(phaseText + '  ·  Round ' + state.round, 1244, 26);
  ctx.font = '13px Verdana, sans-serif';
  ctx.fillStyle = '#a9b8c8';
  const aliveP = units.filter(u => u.side === 'player' && u.hp > 0).length;
  const aliveE = units.filter(u => u.side === 'enemy' && u.hp > 0).length;
  ctx.fillText('Squad ' + aliveP + '  vs  Enemy ' + aliveE, 1244, 50);

  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++)
      drawTerrainTile(ctx, map.rows[y][x], x, y, time);

  // movement overlay
  if (state.moveTiles) {
    for (const t of state.moveTiles) {
      ctx.fillStyle = 'rgba(80,160,255,.34)';
      ctx.fillRect(BOARD_X + t.x * TILE + 2, BOARD_Y + t.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160,210,255,.8)';
      ctx.strokeRect(BOARD_X + t.x * TILE + 2.5, BOARD_Y + t.y * TILE + 2.5, TILE - 5, TILE - 5);
    }
  }
  // attack overlay
  if (state.attackTiles) {
    for (const t of state.attackTiles) {
      ctx.fillStyle = 'rgba(235,70,50,.30)';
      ctx.fillRect(BOARD_X + t.x * TILE + 2, BOARD_Y + t.y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  // hover tile
  if (state.hover) {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(BOARD_X + state.hover.x * TILE + 1.5, BOARD_Y + state.hover.y * TILE + 1.5, TILE - 3, TILE - 3);
  }

  const sorted = units.filter(u => u.hp > 0).slice().sort((a, b) => a.y - b.y);
  for (const u of sorted) drawUnit(ctx, u, time, state.selected === u);

  drawSidePanel(ctx, state);
  if (state.banner) drawBanner(ctx, state.banner);
  if (state.over) drawEndScreen(ctx, state);
}

function panelBox(ctx, x, y, w, h) {
  ctx.fillStyle = '#1d2735';
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = '#3a4a5e'; ctx.lineWidth = 1.5; ctx.stroke();
}

function drawSidePanel(ctx, state) {
  const x = 832, w = 412;
  panelBox(ctx, x, 84, w, 576);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  let y = 118;
  const focus = state.focusUnit;
  if (focus) {
    ctx.fillStyle = focus.side === 'player' ? '#8fd0ff' : '#ffb09a';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText(focus.name, x + 20, y); y += 24;
    ctx.fillStyle = '#e8dcc0';
    ctx.font = '15px Verdana, sans-serif';
    ctx.fillText(focus.label + '   HP ' + focus.hp + '/' + focus.maxHp, x + 20, y); y += 22;
    ctx.fillStyle = '#a9b8c8';
    ctx.font = '13px Verdana, sans-serif';
    ctx.fillText('ATK ' + focus.atk + '  DEF ' + focus.def + '  MOV ' + focus.move +
      '  RNG ' + focus.rangeMin + '-' + focus.rangeMax + '  HIT ' + focus.hit + '%', x + 20, y); y += 20;
    ctx.fillText(focus.desc, x + 20, y); y += 14;
    const t = state.focusTerrain;
    if (t) {
      ctx.fillStyle = '#cfe3b8';
      ctx.fillText('Terrain: ' + t.name + '  (DEF +' + t.def + ', avoid +' + t.avoid + '%)', x + 20, y + 8);
      y += 24;
    }
  } else {
    ctx.fillStyle = '#e8dcc0';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('Command', x + 20, y); y += 28;
    ctx.fillStyle = '#a9b8c8';
    ctx.font = '13px Verdana, sans-serif';
    ctx.fillText('Select a blue unit to move and strike.', x + 20, y); y += 20;
  }
  y += 8;
  ctx.strokeStyle = '#3a4a5e';
  ctx.beginPath(); ctx.moveTo(x + 20, y); ctx.lineTo(x + w - 20, y); ctx.stroke();
  y += 28;

  if (state.forecast && state.forecastTarget) {
    const f = state.forecast, a = state.selected, d = state.forecastTarget;
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText('Battle forecast', x + 20, y); y += 26;
    ctx.font = '14px Verdana, sans-serif';
    ctx.fillStyle = '#e8dcc0';
    if (a.healer) {
      ctx.fillText(a.name + ' mends ' + d.name + ' for ' + a.healPower + ' HP', x + 20, y); y += 22;
    } else {
      ctx.fillText(a.name + ' -> ' + d.name + ':  ' + f.dmg + ' dmg, ' + f.hit + '% hit, ' + f.crit + '% crit', x + 20, y); y += 22;
      if (f.dmg >= d.hp) { ctx.fillStyle = '#8fe388'; ctx.fillText('Lethal if it lands.', x + 20, y); y += 22; ctx.fillStyle = '#e8dcc0'; }
      if (f.counter) {
        ctx.fillText('Counter: ' + f.counter.dmg + ' dmg, ' + f.counter.hit + '% hit', x + 20, y); y += 22;
      } else if (!a.healer) {
        ctx.fillStyle = '#a9b8c8';
        ctx.fillText('No counterattack.', x + 20, y); y += 22;
      }
    }
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 14px Verdana, sans-serif';
    ctx.fillText('Click the target again to confirm.', x + 20, y + 4); y += 30;
  }

  // action buttons
  state.buttons = [];
  const buttons = [];
  if (state.phase === 'player' && !state.over) {
    if (state.selected && state.mode === 'moved') buttons.push({ id: 'wait', label: 'Wait (end unit)' });
    if (state.selected) buttons.push({ id: 'cancel', label: 'Cancel selection' });
    buttons.push({ id: 'endturn', label: 'End Turn  [Space]' });
  }
  buttons.push({ id: 'restart', label: 'Restart mission  [R]' });
  if (state.mission === 0) buttons.push({ id: 'mission2', label: 'Play Mission 2' });
  else buttons.push({ id: 'mission1', label: 'Play Mission 1' });
  for (const b of buttons) {
    const bx = x + 20, bw = w - 40, bh = 38;
    ctx.fillStyle = b.id === 'endturn' ? '#2e5d8f' : '#27344a';
    roundRect(ctx, bx, y, bw, bh, 8); ctx.fill();
    ctx.strokeStyle = '#4a6076'; ctx.stroke();
    ctx.fillStyle = '#eef4fb';
    ctx.font = 'bold 15px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, bx + bw / 2, y + 24);
    ctx.textAlign = 'left';
    state.buttons.push({ ...b, x: bx, y, w: bw, h: bh });
    y += bh + 10;
  }

  // combat log
  y += 6;
  ctx.fillStyle = '#e8dcc0';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('Battle log', x + 20, y); y += 20;
  ctx.font = '12.5px Verdana, sans-serif';
  ctx.fillStyle = '#a9b8c8';
  for (const line of state.log.slice(-6)) {
    ctx.fillText(line, x + 20, y);
    y += 17;
  }

  ctx.fillStyle = '#7d8ea3';
  ctx.font = '12px Verdana, sans-serif';
  ctx.fillText('Blue tiles: move range.  Red tiles: strike range.  Space ends the turn.', 36, 692);
  ctx.fillText('Forest +DEF/avoid, hill +range for shooters, fort heals. Click unit, tile, target.', 36, 710);
}

function drawBanner(ctx, text) {
  ctx.fillStyle = 'rgba(16,22,32,.78)';
  ctx.fillRect(0, 300, 796, 92);
  ctx.fillStyle = '#e8dcc0';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 398, 348);
  ctx.textAlign = 'left';
}

function drawEndScreen(ctx, state) {
  ctx.fillStyle = 'rgba(10,14,20,.72)';
  ctx.fillRect(0, 68, 796, 592);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.victory ? '#ffd94d' : '#ff9a86';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText(state.victory ? 'VICTORY' : 'DEFEAT', 398, 300);
  ctx.fillStyle = '#e8dcc0';
  ctx.font = '18px Verdana, sans-serif';
  const line = state.victory
    ? 'The banner stands. Cleared in ' + state.round + ' rounds.'
    : 'The squad has fallen. Regroup and try again.';
  ctx.fillText(line, 398, 344);
  ctx.font = '15px Verdana, sans-serif';
  ctx.fillStyle = '#a9b8c8';
  ctx.fillText(state.victory && state.mission === 0
    ? 'Press N for Mission 2, or R to replay.'
    : 'Press R to restart the mission.', 398, 378);
  ctx.textAlign = 'left';
}
