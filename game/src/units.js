// Bannerfall Tactics - unit classes, rosters and combat maths.
import { terrainAt, manhattan } from './board.js';

export const CLASSES = {
  knight: { label: 'Knight', glyph: 'K', hp: 30, atk: 11, def: 6, move: 4, rangeMin: 1, rangeMax: 1, hit: 90, crit: 5, desc: 'Armoured anchor. Holds the line.' },
  spear: { label: 'Spearman', glyph: 'S', hp: 24, atk: 10, def: 4, move: 5, rangeMin: 1, rangeMax: 1, hit: 92, crit: 8, desc: 'Fast infantry, strong vs cavalry.' },
  archer: { label: 'Archer', glyph: 'A', hp: 19, atk: 10, def: 2, move: 5, rangeMin: 2, rangeMax: 3, hit: 88, crit: 12, ranged: true, desc: 'Shoots over the front rank.' },
  mage: { label: 'Storm Mage', glyph: 'M', hp: 17, atk: 13, def: 1, move: 4, rangeMin: 1, rangeMax: 2, hit: 85, crit: 10, ranged: true, desc: 'Ignores half of enemy defence.' },
  cleric: { label: 'Cleric', glyph: 'C', hp: 20, atk: 6, def: 3, move: 5, rangeMin: 1, rangeMax: 2, hit: 90, crit: 0, ranged: true, healer: true, healPower: 12, desc: 'Mends allies instead of striking.' },
  raider: { label: 'Raider', glyph: 'R', hp: 23, atk: 10, def: 3, move: 5, rangeMin: 1, rangeMax: 1, hit: 88, crit: 8, desc: 'Ford bandit with a notched axe.' },
  brute: { label: 'Brute', glyph: 'B', hp: 38, atk: 13, def: 5, move: 3, rangeMin: 1, rangeMax: 1, hit: 82, crit: 5, desc: 'Slow, huge, hard to shift.' },
  slinger: { label: 'Slinger', glyph: 'L', hp: 18, atk: 9, def: 2, move: 5, rangeMin: 2, rangeMax: 3, hit: 86, crit: 10, ranged: true, desc: 'Pebbles from the treeline.' },
  warden: { label: 'Keep Warden', glyph: 'W', hp: 34, atk: 12, def: 7, move: 4, rangeMin: 1, rangeMax: 1, hit: 90, crit: 6, desc: 'The keep guard captain.' },
};

let nextId = 1;
export function makeUnit(kind, side, x, y, name) {
  const c = CLASSES[kind];
  return {
    id: nextId++, kind, side, x, y, name,
    label: c.label, glyph: c.glyph, desc: c.desc,
    hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def, move: c.move,
    rangeMin: c.rangeMin, rangeMax: c.rangeMax, hit: c.hit, crit: c.crit,
    ranged: !!c.ranged, healer: !!c.healer, healPower: c.healPower || 0,
    acted: false, moved: false, flash: 0, bobSeed: Math.random() * 6.28,
  };
}

export function playerRoster() {
  return [
    makeUnit('knight', 'player', 1, 4, 'Ser Alden'),
    makeUnit('spear', 'player', 1, 3, 'Mira'),
    makeUnit('archer', 'player', 0, 5, 'Tomas'),
    makeUnit('mage', 'player', 0, 3, 'Ysolt'),
    makeUnit('cleric', 'player', 1, 5, 'Brother Fen'),
  ];
}

export function enemyRoster(mission) {
  if (mission === 0) {
    return [
      makeUnit('raider', 'enemy', 9, 2, 'Raider'),
      makeUnit('raider', 'enemy', 10, 4, 'Raider'),
      makeUnit('slinger', 'enemy', 11, 1, 'Slinger'),
      makeUnit('brute', 'enemy', 9, 5, 'Brute'),
      makeUnit('raider', 'enemy', 10, 7, 'Raider'),
      makeUnit('slinger', 'enemy', 11, 6, 'Slinger'),
    ];
  }
  return [
    makeUnit('warden', 'enemy', 7, 4, 'Keep Warden'),
    makeUnit('raider', 'enemy', 8, 2, 'Raider'),
    makeUnit('raider', 'enemy', 9, 6, 'Raider'),
    makeUnit('slinger', 'enemy', 10, 3, 'Slinger'),
    makeUnit('brute', 'enemy', 9, 4, 'Brute'),
    makeUnit('slinger', 'enemy', 11, 5, 'Slinger'),
    makeUnit('raider', 'enemy', 10, 7, 'Raider'),
  ];
}

export function classTag(unit) {
  if (unit.healer) return 'support';
  if (unit.ranged) return 'ranged';
  return unit.move >= 5 ? 'mobile melee' : 'heavy melee';
}

export function effectiveDef(map, unit) {
  const t = terrainAt(map, unit.x, unit.y);
  return unit.def + (t ? t.def : 0);
}

export function hitChance(map, attacker, defender) {
  const t = terrainAt(map, defender.x, defender.y);
  const avoid = t ? t.avoid : 0;
  return Math.max(30, Math.min(100, attacker.hit - avoid));
}

export function strikeDamage(map, attacker, defender) {
  let def = effectiveDef(map, defender);
  if (attacker.kind === 'mage') def = Math.floor(def / 2);
  if (attacker.kind === 'spear' && defender.kind === 'brute') return Math.max(1, attacker.atk + 3 - def);
  return Math.max(1, attacker.atk - def);
}

export function canStrike(map, attacker, defender, from) {
  const d = manhattan(from || attacker, defender);
  const t = terrainAt(map, (from || attacker).x, (from || attacker).y);
  const bonus = attacker.ranged && t && t.rangeBonus ? t.rangeBonus : 0;
  return d >= attacker.rangeMin && d <= attacker.rangeMax + bonus;
}

// Full forecast shown before the player commits to an attack.
export function forecast(map, attacker, defender) {
  const out = {
    dmg: strikeDamage(map, attacker, defender),
    hit: hitChance(map, attacker, defender),
    crit: attacker.crit,
    counter: null,
  };
  if (defender.hp - out.dmg > 0 && canStrike(map, defender, attacker)) {
    out.counter = {
      dmg: strikeDamage(map, defender, attacker),
      hit: hitChance(map, defender, attacker),
      crit: defender.crit,
    };
  }
  return out;
}
