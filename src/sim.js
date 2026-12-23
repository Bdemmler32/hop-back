// Game rules only: no rendering, no DOM. Runs in Node for the bot tests.
// Grid: column c in [-4..4], row r in [0..N-1]. Row 0 is home, row N-1 is the pond bank.

export const TUNE = {
  cols: 4,            // playable columns each side of centre
  hopTime: 0.15,
  flipTime: 1.05,
  hearts: 3,
  bugsPerHeart: 6,
  tongueReach: 3,
  tongueTime: 0.26,
  dragonflyTime: 6,   // invincible
  fireflyTime: 5,     // slow traffic
  fireflyScale: 0.35,
  waveSpeed: 0.16,    // traffic speed gained per rescue
  heronWarn: 9,       // seconds of dawdling before the shadow shows
  heronStrike: 3,     // seconds from shadow to strike
  heronLock: 0.5,     // it commits to a tile this long before striking
  frogs: 3,
  flies: 12,
  laneLen: 32,
};

export const VEHICLES = {
  car: { len: 1.75 }, van: { len: 2.1 }, bus: { len: 3.3 }, mower: { len: 0.95 },
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const key = (c, r) => c + ',' + r;
const PROPS = ['hedge', 'hedge', 'tree', 'tree', 'bin', 'mailbox', 'flamingo'];

// ---------- level generation ----------
export function generate(seed) {
  for (let i = 0; i < 50; i++) {
    const L = tryGenerate((seed * 7919 + i * 104729) >>> 0);
    if (L) { L.seed = seed; return L; }
  }
  throw new Error('no level for seed ' + seed);
}

function tryGenerate(s) {
  const R = rng(s), pick = a => a[(R() * a.length) | 0], C = TUNE.cols;
  const mid = [1, 'mow', 2, 2, 'mow', 1];
  for (let i = mid.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [mid[i], mid[j]] = [mid[j], mid[i]]; }
  const groups = [1, ...mid.slice(0, 4), 3, ...mid.slice(4)];
  const rows = [];
  const safe = kind => rows.push({ kind, safe: true, props: {} });
  safe('grass'); safe('grass'); safe('walk');
  let dir = R() < 0.5 ? 1 : -1;
  groups.forEach((g, gi) => {
    if (g === 'mow') rows.push(mowRow(R));
    else for (let k = 0; k < g; k++) { rows.push(roadRow(R, dir, gi, k, g)); dir = -dir; }
    const wide = R() < 0.45;
    safe(g === 'mow' ? 'grass' : 'walk');
    if (wide) safe('grass');
  });
  safe('grass'); safe('bank');
  const N = rows.length;

  // things to hop around
  for (let r = 0; r < N - 1; r++) {
    const row = rows[r];
    if (!row.safe) continue;
    let left = row.kind === 'walk' ? 2 : 3;
    for (let c = -C; c <= C; c++) {
      if (r <= 2 && Math.abs(c) <= 1) continue;
      if (left && R() < (row.kind === 'walk' ? 0.13 : 0.24)) {
        row.props[c] = row.kind === 'walk' ? pick(['bin', 'mailbox', 'hedge']) : pick(PROPS); left--;
      }
    }
  }
  const L = { N, rows };

  // missing frogs: one mid-way, one deeper back, one close to home
  const frogs = [];
  const safeRows = rows.map((w, r) => r).filter(r => rows[r].safe && r >= 2 && r < N - 3);
  for (const f of [0.52, 0.3, 0.12]) {
    const want = Math.max(3, f * N);
    const r = safeRows.filter(x => !frogs.some(q => q.r === x)).sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0];
    const cs = []; for (let c = -C; c <= C; c++) if (Math.abs(c) >= 2 && !rows[r].props[c]) cs.push(c);
    if (!cs.length) return null;
    frogs.push({ r, c: pick(cs) });
  }
  L.frogs = frogs;

  // everything has to be reachable
  const seen = flood(L, 0, 1);
  if (!frogs.every(f => seen.has(key(f.c, f.r)))) return null;
  let bank = 0; for (let c = -C; c <= C; c++) if (seen.has(key(c, N - 1))) bank++;
  return bank >= 5 ? L : null;
}

function roadRow(R, dir, gi, k, lanes) {
  const slow = R() < 0.35;
  const speed = (slow ? 1.7 : 2.4) + R() * 0.7 + Math.min(gi, 5) * 0.07;
  const m = 5, gap = TUNE.laneLen / m, v = [], x0 = R() * gap;
  const busAt = R() < 0.45 ? (R() * m) | 0 : -1;
  // wave = how many rescues before this vehicle joins the traffic
  const waves = slow ? [0, 0, 0, 0, 1] : [0, 0, 0, 1, 2];
  for (let i = m - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [waves[i], waves[j]] = [waves[j], waves[i]]; }
  for (let i = 0; i < m; i++) {
    const type = i === busAt ? 'bus' : R() < 0.3 ? 'van' : 'car';
    v.push({ type, x0: x0 + i * gap + (R() - 0.5), wave: waves[i], color: (R() * 5) | 0, half: VEHICLES[type].len / 2, on: waves[i] === 0, x: 0, knock: 0 });
  }
  return { kind: 'road', safe: false, props: {}, dir, speed, v, off: 0, lane: k, lanes };
}

function mowRow(R) {
  return { kind: 'mow', safe: false, props: {}, speed: 1.9 + R() * 0.6, off: R() * 16, dir: 1,
    v: [{ type: 'mower', half: VEHICLES.mower.len / 2, on: true, wave: 0, x: 0, knock: 0 }] };
}

export function walkable(L, c, r) {
  return Math.abs(c) <= TUNE.cols && r >= 0 && r < L.N && !L.rows[r].props[c];
}

function flood(L, c, r) {
  const seen = new Set([key(c, r)]), q = [[c, r]];
  while (q.length) {
    const [a, b] = q.shift();
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = key(a + dc, b + dr);
      if (!seen.has(k) && walkable(L, a + dc, b + dr)) { seen.add(k); q.push([a + dc, b + dr]); }
    }
  }
  return seen;
}

// where vehicle v of a row is once the row has travelled `off`
export function vehicleX(row, v, off) {
  if (row.kind === 'mow') { const W = 8.4, p = ((off % (2 * W)) + 2 * W) % (2 * W); return (p < W ? p : 2 * W - p) - W / 2; }
  const T = TUNE.laneLen; let x = (v.x0 + row.dir * off) % T; if (x < 0) x += T; return x - T / 2;
}

// ---------- the game ----------
export class Game {
  constructor(seed) {
    this.L = generate(seed);
    this.R = rng(seed ^ 0x5bd1e995);
    this.state = 'play';          // play | flip | dead | won | over
    this.stateT = 0;
    this.time = 0;
    this.face = 1;                // +1 looking to the pond, -1 looking back home
    this.wave = 0;
    this.hearts = TUNE.hearts; this.hits = 0;
    this.meter = 0; this.bugsEaten = 0;
    this.shield = false; this.dragon = 0; this.slow = 0; this.grace = 0;
    this.carry = null; this.rescued = 0;
    this.p = { c: 0, r: 1, x: 0, r2: 1, y: 0, dir: [0, 1], hop: null };
    this.last = { c: 0, r: 1 };
    this.frogs = this.L.frogs.map((f, i) => ({ id: i, c: f.c, r: f.r, state: 'wait' }));
    this.bugs = []; this.bugId = 0;
    this.stockBugs();
    this.tongue = null; this.buffer = null;
    this.heron = { idle: 0, anchor: [0, 1], active: false, t: 0, c: 0, r: 0, locked: false, armed: false };
    this.events = [];
    this.moveTraffic(0);
  }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }

  stockBugs() {
    const have = k => this.bugs.filter(b => b.kind === k).length;
    const add = kind => {
      for (let i = 0; i < 80; i++) {
        const r = 2 + ((this.R() * (this.L.N - 4)) | 0), c = ((this.R() * 9) | 0) - 4;
        if (!walkable(this.L, c, r) || this.bugs.some(b => b.r === r && Math.abs(b.c - c) < 2) || this.frogs.some(f => f.state === 'wait' && f.r === r && f.c === c)) continue;
        if (Math.abs(r - this.p.r) < 3) continue;
        this.bugs.push({ id: this.bugId++, kind, c, r }); return;
      }
    };
    while (have('fly') < TUNE.flies) { const n = this.bugs.length; add('fly'); if (this.bugs.length === n) break; }
    for (const k of ['beetle', 'firefly', 'dragonfly']) if (!have(k)) add(k);
  }

  // dx, dy are screen directions: up is always up the screen
  input(dx, dy) {
    if (this.state !== 'play') return;
    if (this.p.hop) { if (this.p.hop.t > 0.35) this.buffer = [dx, dy]; return; }
    this.tryHop(dx * this.face, dy * this.face);
  }
  tryHop(dc, dr) {
    const p = this.p, c = p.c + dc, r = p.r + dr;
    p.dir = [dc, dr];
    this.heron.armed = true;
    if (!walkable(this.L, c, r)) { this.emit('bump', { dc, dr }); return; }
    p.hop = { t: 0, c0: p.c, r0: p.r, c, r };
    this.emit('hop');
  }

  lick() {
    if (this.state !== 'play' || this.tongue) return;
    const p = this.p, c0 = p.hop ? p.hop.c : p.c, r0 = p.hop ? p.hop.r : p.r;
    const dirs = [p.dir, ...[[0, this.face], [1, 0], [-1, 0], [0, -this.face]].filter(d => d[0] !== p.dir[0] || d[1] !== p.dir[1])];
    let hit = null, dir = p.dir, dist = TUNE.tongueReach;
    // straight ahead first, then help out by checking the other three directions
    outer: for (const d of dirs) for (let i = 1; i <= TUNE.tongueReach; i++) {
      const c = c0 + d[0] * i, r = r0 + d[1] * i;
      const bug = this.bugs.find(b => b.c === c && b.r === r && !b.caught);
      const frog = !this.carry && this.frogs.find(f => f.state === 'wait' && f.c === c && f.r === r);
      if (bug || frog) { hit = bug ? { bug } : { frog }; dir = d; dist = i; break outer; }
    }
    p.dir = dir;
    if (hit && hit.bug) hit.bug.caught = true;
    if (hit && hit.frog) hit.frog.state = 'reel';
    this.tongue = { t: 0, dir, dist, hit, done: false };
    this.emit('lick', { hit: !!hit });
  }

  eat(b) {
    this.bugs = this.bugs.filter(x => x !== b);
    this.bugsEaten++;
    if (b.kind === 'firefly') this.slow = TUNE.fireflyTime;
    if (b.kind === 'dragonfly') this.dragon = TUNE.dragonflyTime;
    if (b.kind === 'beetle') this.shield = true;
    this.meter = Math.min(TUNE.bugsPerHeart, this.meter + 1);
    this.emit('eat', { kind: b.kind });
    this.tryHeal();
  }
  // a full meter waits in reserve until there is a heart to give back
  tryHeal() {
    if (this.meter >= TUNE.bugsPerHeart && this.hearts < TUNE.hearts && this.hearts > 0) { this.meter = 0; this.hearts++; this.emit('heal'); }
  }

  pickup(f) {
    f.state = 'carried'; this.carry = f;
    this.emit('pickup', { id: f.id });
    if (this.face === -1) this.flip();
  }
  flip() {
    this.face = -this.face; this.state = 'flip'; this.stateT = 0; this.buffer = null;
    this.heron.active = false; this.heron.idle = 0;
    this.emit('flip', { face: this.face });
  }

  step(dt) {
    this.stateT += dt;
    if (this.state === 'flip') { if (this.stateT >= TUNE.flipTime) { this.state = 'play'; this.emit('flipdone'); } this.stepTongue(dt); return; }
    if (this.state === 'won' || this.state === 'over') { this.moveTraffic(dt); return; }
    this.time += dt;
    if (this.state === 'dead') {
      this.moveTraffic(dt);
      if (this.stateT > 0.95) this.respawn();
      return;
    }
    this.dragon = Math.max(0, this.dragon - dt);
    this.slow = Math.max(0, this.slow - dt);
    this.grace = Math.max(0, this.grace - dt);
    this.moveTraffic(dt * (this.slow > 0 ? TUNE.fireflyScale : 1));
    this.stepHop(dt);
    if (this.state !== 'play') return;
    this.stepTongue(dt);
    if (this.state !== 'play') return;
    this.checkTraffic();
    if (this.state !== 'play') return;
    this.stepHeron(dt);
  }

  speedOf(row) { return row.speed * (1 + this.wave * TUNE.waveSpeed); }
  moveTraffic(dt) {
    for (const row of this.L.rows) {
      if (!row.v) continue;
      row.off += dt * this.speedOf(row);
      for (const v of row.v) {
        const x = vehicleX(row, v, row.off);
        const wrapped = Math.abs(x - v.x) > TUNE.laneLen / 2;
        v.heading = x >= v.x ? 1 : -1;
        if (wrapped) v.knock = 0;
        if (!v.on && v.wave <= this.wave && wrapped) v.on = true;   // joins from off screen only
        if (v.knock > 0) { v.knock += dt; if (row.kind === 'mow' && v.knock > 3) v.knock = 0; }
        v.x = x;
      }
    }
  }

  stepHop(dt) {
    const p = this.p, h = p.hop;
    if (!h) return;
    h.t += dt / TUNE.hopTime;
    const t = Math.min(1, h.t);
    p.x = h.c0 + (h.c - h.c0) * t; p.r2 = h.r0 + (h.r - h.r0) * t; p.y = Math.sin(t * Math.PI) * 0.5;
    if (t < 1) return;
    p.c = h.c; p.r = h.r; p.x = p.c; p.r2 = p.r; p.y = 0; p.hop = null;
    this.land();
    if (this.state === 'play' && this.buffer) { const b = this.buffer; this.buffer = null; this.tryHop(b[0] * this.face, b[1] * this.face); }
  }

  land() {
    const p = this.p, row = this.L.rows[p.r];
    this.emit('land', { kind: row.kind });
    if (row.safe) this.last = { c: p.c, r: p.r };
    if (!this.carry) {
      const f = this.frogs.find(f => f.state === 'wait' && f.c === p.c && f.r === p.r);
      if (f) { this.pickup(f); if (this.state !== 'play') return; }
    }
    if (p.r === this.L.N - 1) {
      if (this.carry) {
        const f = this.carry; f.state = 'home'; this.carry = null; this.rescued++; this.wave++;
        f.slot = this.rescued - 1;
        this.emit('deliver', { id: f.id, slot: f.slot, c: p.c });
        if (this.rescued === this.frogs.length) { this.state = 'won'; this.stateT = 0; this.emit('won'); return; }
        this.stockBugs();
        this.flip();
      } else if (this.face === 1) this.flip();   // reached the pond empty handed: look back
    }
  }

  stepTongue(dt) {
    const g = this.tongue; if (!g) return;
    g.t += dt / TUNE.tongueTime;
    if (g.t >= 0.5 && !g.done && g.hit && g.hit.bug) { g.done = true; this.eat(g.hit.bug); }
    if (g.t >= 1) {
      this.tongue = null;
      if (g.hit && g.hit.frog) this.pickup(g.hit.frog);
    }
  }

  checkTraffic() {
    const p = this.p;
    for (let r = Math.max(0, Math.floor(p.r2)); r <= Math.min(this.L.N - 1, Math.ceil(p.r2)); r++) {
      const row = this.L.rows[r];
      if (!row.v || Math.abs(r - p.r2) > 0.55) continue;
      for (const v of row.v) {
        if (!v.on || v.knock) continue;
        if (Math.abs(v.x - p.x) < v.half + 0.22) {
          if (this.dragon > 0) { v.knock = 0.001; this.emit('bonk', { r, x: v.x }); }
          else if (this.grace > 0) continue;
          else if (this.shield) { this.shield = false; this.grace = 1; v.knock = 0.001; this.emit('shield', { r, x: v.x }); }
          else { this.hurt(row.kind === 'mow' ? 'mower' : 'car'); return; }
        }
      }
    }
  }

  stepHeron(dt) {
    const h = this.heron, p = this.p;
    if (!h.armed) return;
    if (Math.abs(p.c - h.anchor[0]) + Math.abs(p.r - h.anchor[1]) > 2) { h.anchor = [p.c, p.r]; h.idle = 0; if (h.active && !h.locked) { h.active = false; this.emit('heronoff'); } }
    if (!h.active) {
      h.idle += dt;
      if (h.idle > TUNE.heronWarn) { h.active = true; h.t = 0; h.locked = false; this.emit('heronwarn'); }
      return;
    }
    h.t += dt;
    if (!h.locked) { h.c = p.x; h.r = p.r2; if (h.t > TUNE.heronStrike - TUNE.heronLock) { h.locked = true; h.c = p.c; h.r = p.r; this.emit('heronlock'); } }
    if (h.t >= TUNE.heronStrike) {
      h.active = false; h.idle = TUNE.heronWarn * 0.35; h.anchor = [p.c, p.r];
      this.emit('heronstrike', { c: h.c, r: h.r });
      if (Math.abs(p.x - h.c) < 0.6 && Math.abs(p.r2 - h.r) < 0.6 && !(this.dragon > 0) && !(this.grace > 0)) {
        if (this.shield) { this.shield = false; this.grace = 1; this.emit('shield', { r: p.r, x: p.x }); }
        else this.hurt('heron');
      }
    }
  }

  hurt(cause) {
    this.hearts--; this.hits++;
    this.state = 'dead'; this.stateT = 0; this.buffer = null;
    if (this.tongue) { const h = this.tongue.hit; if (h && h.bug) h.bug.caught = false; if (h && h.frog) h.frog.state = 'wait'; this.tongue = null; }
    this.p.hop = null; this.p.y = 0;
    this.heron.active = false; this.heron.idle = 0;
    this.emit('hurt', { cause, hearts: this.hearts });
  }
  respawn() {
    if (this.hearts <= 0) { this.state = 'over'; this.stateT = 0; this.emit('over'); return; }
    const p = this.p, s = this.last;
    p.c = p.x = s.c; p.r = p.r2 = s.r; p.y = 0;
    this.state = 'play'; this.grace = 1.4;
    this.heron.anchor = [p.c, p.r];
    if (this.carry) {
      const f = this.carry, spot = this.nearSafe(s.c, s.r);
      f.state = 'wait'; f.c = spot[0]; f.r = spot[1]; this.carry = null;
      this.emit('drop', { id: f.id });
    }
    this.emit('respawn');
    this.tryHeal();
  }
  nearSafe(c, r) {
    const seen = new Set([key(c, r)]), q = [[c, r]];
    while (q.length) {
      const [a, b] = q.shift();
      if ((a !== c || b !== r) && this.L.rows[b].safe && b < this.L.N - 1 && !this.frogs.some(f => f.state === 'wait' && f.c === a && f.r === b)) return [a, b];
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, -1], [0, 1]]) {
        const k = key(a + dc, b + dr);
        if (!seen.has(k) && walkable(this.L, a + dc, b + dr)) { seen.add(k); q.push([a + dc, b + dr]); }
      }
    }
    return [c, r];
  }
  stars() { return 1 + (this.hits === 0 ? 1 : 0) + (this.bugsEaten >= 12 ? 1 : 0); }
}
