// Bannerfall Tactics - enemy AI: score every reachable strike, else advance.
import { movementRange, manhattan } from './board.js';
import { canStrike, strikeDamage, hitChance, forecast } from './units.js';

export function planEnemyTurn(map, units) {
  const foes = units.filter(u => u.side === 'enemy' && u.hp > 0);
  const targets = units.filter(u => u.side === 'player' && u.hp > 0);
  const orders = [];
  for (const foe of foes) {
    const { tiles } = movementRange(map, foe, units);
    let best = null;
    for (const tile of tiles) {
      for (const target of targets) {
        if (!canStrike(map, foe, target, tile)) continue;
        const dmg = strikeDamage(map, foe, target);
        const hit = hitChance(map, foe, target);
        let score = dmg * hit / 100;
        if (dmg >= target.hp) score += 40;               // finish a unit
        if (target.healer) score += 6;                    // hunt the cleric
        if (target.ranged) score += 3;
        const counter = forecast(map, foe, target).counter;
        if (counter) score -= counter.dmg * counter.hit / 100 * 0.6;  // fear the reply
        score -= tile.cost * 0.1;
        if (!best || score > best.score) best = { score, tile, target };
      }
    }
    if (best) {
      orders.push({ unit: foe, to: best.tile, target: best.target });
      continue;
    }
    // No strike in reach: advance toward the nearest player unit.
    let advance = null;
    for (const tile of tiles) {
      const nearest = Math.min(...targets.map(t => manhattan(tile, t)));
      const score = -nearest - tile.cost * 0.05;
      if (!advance || score > advance.score) advance = { score, tile };
    }
    if (advance && (advance.tile.x !== foe.x || advance.tile.y !== foe.y)) {
      orders.push({ unit: foe, to: advance.tile, target: null });
    } else {
      orders.push({ unit: foe, to: { x: foe.x, y: foe.y }, target: null });
    }
  }
  return orders;
}
