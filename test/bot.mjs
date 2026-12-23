// Plays whole levels with a look-ahead bot to prove every seed can be finished.
import { Game, TUNE, vehicleX, walkable } from '../src/sim.js';
const DT = 1 / 60, HOPF = Math.ceil(TUNE.hopTime / DT) + 1, H = HOPF * DT;
const hits = (g, r, x, t) => {
  const row = g.L.rows[r]; if (!row.v) return false;
  const off = row.off + g.speedOf(row) * t;
  return row.v.some(v => (v.on || v.wave <= g.wave) && Math.abs(vehicleX(row, v, off) - x) < v.half + 0.42);
};
function plan(g, goal) {
  const s = [g.p.c, g.p.r, 0], seen = new Set(), q = [{ s, prev: null, mv: null }];
  for (let i = 0; i < q.length && i < 60000; i++) {
    const n = q[i], [c, r, k] = n.s;
    if (goal(c, r)) { let m = n; while (m.prev && m.prev.prev) m = m.prev; return m.mv || [0, 0]; }
    if (k > 170) continue;
    for (const [dc, dr] of [[0, 1], [0, -1], [1, 0], [-1, 0], [0, 0]]) {
      const a = c + dc, b = r + dr, id = a + ',' + b + ',' + (k + 1);
      if (seen.has(id) || !walkable(g.L, a, b)) continue;
      const t = k * H; let bad = false;
      for (let j = 1; j <= 6 && !bad; j++) { const u = j / 6, tt = t + u * H; if (u < .6) bad = hits(g, r, c + dc * u, tt); if (u > .4) bad = bad || hits(g, b, c + dc * u, tt); }
      if (bad) continue;
      seen.add(id); q.push({ s: [a, b, k + 1], prev: n, mv: [dc, dr] });
    }
  }
  return null;
}
let won = 0, times = [], fails = [], hitsN = 0, flips = 0, rows = [];
const COUNT = +process.argv[2] || 60;
for (let seed = 1; seed <= COUNT; seed++) {
  const g = new Game(seed); let f = 0; rows.push(g.L.N);
  const trace = [];
  while (g.time < 240 && g.state !== 'won' && g.state !== 'over') {
    if (g.state === 'play' && !g.p.hop) {
      const fr = g.frogs.filter(x => x.state === 'wait').sort((a, b) => b.r - a.r)[0];
      const mv = plan(g, g.carry || !fr ? (c, r) => r === g.L.N - 1 : (c, r) => c === fr.c && r === fr.r);
      if (mv && (mv[0] || mv[1])) g.input(mv[0] * g.face, mv[1] * g.face);
    }
    for (let i = 0; i < HOPF; i++) { g.step(DT); if (++f % 40 === 0) g.lick(); }
    for (const e of g.drain()) { if (e.type === 'flip') { flips++; trace.push(e.face); } }
    if (g.carry && g.state === 'play' && g.face !== 1) throw new Error('facing wrong way while carrying, seed ' + seed);
  }
  hitsN += g.hits;
  if (g.state === 'won') { won++; times.push(g.time); } else fails.push([seed, g.state, g.rescued]);
}
// carried frog must survive a hit, and every rule path must behave
{
  const g = new Game(5), f = g.frogs[1]; f.state = 'carried'; g.carry = f; g.hurt('car');
  for (let i = 0; i < 90; i++) g.step(DT);
  console.assert(f.state === 'wait' && g.L.rows[f.r].safe && !g.carry && g.hearts === 2, 'drop on hit');
  g.meter = 5; g.eat({ kind: 'fly' }); console.assert(g.hearts === 3 && g.meter === 0, 'heal');
  g.eat({ kind: 'dragonfly' }); console.assert(g.dragon === 6, 'dragonfly');
  g.eat({ kind: 'beetle' }); console.assert(g.shield, 'beetle');
  g.dragon = 0; g.grace = 0; g.shield = false; g.heron.armed = true; for (let i = 0; i < 60 * 14 && g.hearts === 3; i++) g.step(DT);
  console.assert(g.hearts === 2, 'heron');
}
times.sort((a, b) => a - b);
console.log({ won, of: COUNT, fails, botHits: hitsN, flips, medianSecs: times[times.length >> 1], rowsMin: Math.min(...rows), rowsMax: Math.max(...rows) });
