// Bannerfall Tactics - board, terrain and pathfinding.
export const COLS = 12;
export const ROWS = 9;
export const TILE = 64;
export const BOARD_X = 36;
export const BOARD_Y = 84;

// Terrain kinds: . plain, F forest, H hill, W water, T fort, R road
export const TERRAIN = {
  '.': { name: 'Plain', cost: 1, def: 0, avoid: 0 },
  'R': { name: 'Road', cost: 1, def: 0, avoid: 0 },
  'F': { name: 'Forest', cost: 2, def: 1, avoid: 20 },
  'H': { name: 'Hill', cost: 2, def: 1, avoid: 10, rangeBonus: 1 },
  'T': { name: 'Fort', cost: 1, def: 2, avoid: 15, heal: 4 },
  'W': { name: 'River', cost: 99, def: 0, avoid: 0 },
};

export const MAPS = [
  {
    name: 'Mission 1 - Ford of Banners',
    goal: 'Rout the raider band holding the ford.',
    rows: [
      '....FF...HH.',
      '.F......W..F',
      '...RRR..W...',
      '.H.R..F.W.F.',
      '...R....W...',
      '.F.RR...W.H.',
      '....R.F.W...',
      '..H.R...W.F.',
      '....T...W...',
    ],
  },
  {
    name: 'Mission 2 - The Sunken Keep',
    goal: 'Break the keep guard and take the fort.',
    rows: [
      'HH...FF....H',
      '.F...WW..F..',
      '...F.WW.....',
      '.RRRR..FF.H.',
      '..R....T....',
      '.F.R.FF...F.',
      '...R....W...',
      '.H.RR...W.F.',
      '....R...W...',
    ],
  },
];

export function terrainAt(map, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[map.rows[y][x]];
}

export function terrainLabel(map, x, y) {
  const t = terrainAt(map, x, y);
  if (!t) return 'Off the map';
  const bits = [t.name];
  if (t.def) bits.push('DEF +' + t.def);
  if (t.avoid) bits.push('avoid +' + t.avoid + '%');
  if (t.rangeBonus) bits.push('shooter range +1');
  if (t.heal) bits.push('heals ' + t.heal + '/round');
  return bits.join(', ');
}

export function tileCenter(x, y) {
  return { px: BOARD_X + x * TILE + TILE / 2, py: BOARD_Y + y * TILE + TILE / 2 };
}

export function pixelToTile(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// Dijkstra movement range; occupied tiles block, allies may be passed.
export function movementRange(map, unit, units) {
  const key = (x, y) => x + ',' + y;
  const occupied = new Map();
  for (const u of units) if (u.hp > 0) occupied.set(key(u.x, u.y), u);
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [{ x: unit.x, y: unit.y, d: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.d - b.d);
    const cur = queue.shift();
    if (cur.d > dist.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      const t = terrainAt(map, nx, ny);
      if (!t || t.cost > 90) continue;
      const blocker = occupied.get(key(nx, ny));
      if (blocker && blocker.side !== unit.side) continue;
      const nd = cur.d + t.cost;
      if (nd > unit.move) continue;
      if (nd < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), nd);
        prev.set(key(nx, ny), key(cur.x, cur.y));
        queue.push({ x: nx, y: ny, d: nd });
      }
    }
  }
  const tiles = [];
  for (const [k, d] of dist) {
    const [x, y] = k.split(',').map(Number);
    const blocker = occupied.get(k);
    if (blocker && blocker !== unit) continue;
    tiles.push({ x, y, cost: d });
  }
  return { tiles, prev };
}

export function pathTo(prev, from, to) {
  const key = (x, y) => x + ',' + y;
  const path = [];
  let cur = key(to.x, to.y);
  while (cur && cur !== key(from.x, from.y)) {
    const [x, y] = cur.split(',').map(Number);
    path.unshift({ x, y });
    cur = prev.get(cur);
  }
  path.unshift({ x: from.x, y: from.y });
  return path;
}

// Tiles a unit could strike from a given position (range band).
export function attackTiles(map, unit, from) {
  const hill = terrainAt(map, from.x, from.y);
  const bonus = unit.ranged && hill && hill.rangeBonus ? hill.rangeBonus : 0;
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - from.x) + Math.abs(y - from.y);
      if (d >= unit.rangeMin && d <= unit.rangeMax + bonus) tiles.push({ x, y });
    }
  }
  return tiles;
}
