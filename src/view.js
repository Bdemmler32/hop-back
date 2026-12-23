// Draws the game state. Reads from sim.js, never changes it.
import * as THREE from 'three';
import { TUNE, rng } from './sim.js';
import { PAL, FROGS, MAT, Kit, mesh, makeFrog, vehicleGeo, mowerGeo, addProp, addHouse, addLamp, makeBug, makeHeron } from './models.js';

const SKY = '#f9b995', UP = new THREE.Vector3(0, 1, 0);
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const angDamp = (a, b, k, dt) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * (1 - Math.exp(-k * dt)); };

export class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(SKY); this.scene.fog = new THREE.Fog(SKY, 30, 62);
    this.cam = new THREE.PerspectiveCamera(35, 1, 1, 120);
    this.scene.add(new THREE.HemisphereLight('#ffe9d2', '#6b5aa8', 1.9));
    this.sun = new THREE.DirectionalLight('#ffd9a6', 2.5);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.03;
    Object.assign(this.sun.shadow.camera, { left: -15, right: 15, top: 17, bottom: -17, near: 1, far: 60 });
    this.scene.add(this.sun, this.sun.target);
    this.slowN = 0; this.tier = 0; this.clock = 0; this.yaw = 0; this.yawFrom = 0; this.yawTo = 0; this.focus = new THREE.Vector3(); this.shake = 0; this.zoom = 1;
    this.world = new THREE.Group(); this.scene.add(this.world);
    // particles
    this.parts = []; const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), 160);
    pm.frustumCulled = false; pm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.pm = pm; this.scene.add(pm);
    this.o = new THREE.Object3D(); this.o.scale.setScalar(0);
    for (let i = 0; i < 160; i++) { this.parts.push({ life: 0 }); this.o.updateMatrix(); pm.setMatrixAt(i, this.o.matrix); pm.setColorAt(i, new THREE.Color('#fff')); }
    this.resize();
  }
  resize() {
    const w = innerWidth, h = innerHeight, a = w / h; this.r.setSize(w, h, false);
    this.cam.aspect = a; this.cam.updateProjectionMatrix();
    const t = Math.tan(THREE.MathUtils.degToRad(17.5));
    this.dist = Math.max(3.75 / (t * a), 6.2 / t);
    this.portrait = a < 0.8;
    this.ahead = this.portrait ? 2.9 : 1.7;
    this.scene.fog.near = this.dist + 7; this.scene.fog.far = this.dist + 34;
  }

  load(game) {
    this.world.traverse(o => { if (o.isMesh && o.userData.own) o.geometry.dispose(); });
    this.world.clear();
    this.g = game; const { L } = game, N = L.N, R = rng(L.seed * 31 + 7), W = 46;
    const k = new Kit(), C = TUNE.cols;
    // ground strips
    L.rows.forEach((row, r) => {
      const z = -r;
      if (row.kind === 'road') {
        k.box(W, 0.2, 1, PAL.road, 0, -0.12, z);
        const next = L.rows[r + 1], prev = L.rows[r - 1];
        if (next.kind === 'road') for (let x = -22; x < 22; x += 2) k.box(0.9, 0.02, 0.07, PAL.line, x, -0.015, z - 0.5);
        else k.box(W, 0.02, 0.05, PAL.line, 0, -0.015, z - 0.4);
        if (prev.kind !== 'road') k.box(W, 0.02, 0.05, PAL.line, 0, -0.015, z + 0.4);
      } else if (row.kind === 'walk') {
        for (let x = -20; x <= 20; x++) k.box(0.97, 0.22, 0.96, (x + r) & 1 ? PAL.walk : PAL.walk2, x, -0.09, z);
        k.box(W, 0.18, 1, '#c3a998', 0, -0.12, z);
      } else if (row.kind === 'bank') {
        k.box(W, 0.2, 1, '#e8cf9a', 0, -0.1, z);
        for (let i = 0; i < 14; i++) k.ball(0.05 + R() * 0.05, i & 1 ? '#fff3dc' : '#cfae7c', (R() - 0.5) * 14, 0.01, z + (R() - 0.5) * 0.8, 1, 0.5, 1, 6);
      } else {
        const mow = row.kind === 'mow';
        k.box(W, 0.2, 1, r & 1 ? PAL.wild : '#418c5a', 0, -0.115, z);
        for (let c = -C; c <= C; c++) k.box(1, 0.2, 1, mow ? ((c & 1) ? PAL.mown : PAL.mown2) : ((c + r) & 1 ? PAL.grass : PAL.grass2), c, -0.1, z);
        if (!mow) for (let i = 0; i < 9; i++) { const x = (R() - 0.5) * 9, zz = z + (R() - 0.5) * 0.8; if (R() < 0.35) { k.cyl(0.012, 0.012, 0.12, '#2f7a4c', x, 0.05, zz, 0, 0, 0, 4); k.ball(0.045, ['#fff6e0', '#ffd23f', '#ff9db8'][i % 3], x, 0.12, zz, 1, 0.7, 1, 6); } else k.add(new THREE.ConeGeometry(0.035, 0.14, 4), '#3f8f50', x, 0.06, zz, 0, R() * 3, (R() - 0.5) * 0.5); }
      }
      if (row.kind !== 'road' && r < N - 1) {
        // picket fence marks the edge of the playfield
        for (const s of [-1, 1]) {
          const x = s * 4.72;
          if (row.kind !== 'walk') { k.box(0.05, 0.07, 1, PAL.cream, x, 0.2, z); k.box(0.05, 0.07, 1, PAL.cream, x, 0.38, z); for (let i = 0; i < 4; i++) k.box(0.07, 0.52, 0.13, '#fffaf0', x, 0.26, z - 0.375 + i * 0.25); }
          else if (r % 2) addLamp(k, s * 5.1, z, s);
          for (let i = 0; i < 3; i++) if (R() < (row.kind === 'walk' ? 0.12 : 0.5)) addProp(k, R() < 0.6 ? 'tree' : 'hedge', s * (6 + i * 1.7 + R() * 0.8), z, R);
        }
      }
      for (const c in row.props) addProp(k, row.props[c], +c, z, R);
    });
    // home end: a row of houses
    k.box(60, 0.2, 14, PAL.wild, 0, -0.12, 7.5);
    k.box(1.5, 0.03, 2.6, PAL.walk, 0, -0.005, 1.7);
    [[0, '#fbe3c0', '#c9546a'], [-5, '#bfe3df', '#5d5aa0'], [5, '#ffc9b5', '#4f7f9e'], [-10, '#f6d5e4', '#c9546a'], [10, '#e3ddf6', '#7a5a9e']].forEach(([x, w, f]) => addHouse(k, x, 5.6, w, f, -1));
    for (let i = 0; i < 8; i++) addProp(k, R() < 0.5 ? 'tree' : 'hedge', [-7.5, -2.5, 2.5, 7.5, -12.5, 12.5, -3, 3][i], 2 + (i % 2) * 0.6, R);
    // pond end
    const pz = -(N - 1);
    k.box(60, 0.2, 22, PAL.wild, 0, -0.14, pz - 11.5);
    for (let i = 0; i < 34; i++) { const a = i / 34 * Math.PI * 2; const s = 0.28 + R() * 0.2; if (Math.sin(a) > 0.86) continue; k.ball(s, ['#c9bccb', '#b3a5bb', '#ded2d6'][i % 3], Math.cos(a) * 7.2, 0.02, pz - 4.1 + Math.sin(a) * 3.8, 1.2, 0.6, 1, 8); }
    for (let i = 0; i < 18; i++) { const x = (R() - 0.5) * 13, z = pz - 7.6 - R() * 1.2; k.cyl(0.025, 0.035, 1.1, '#4a9a58', x, 0.5, z, (R() - 0.5) * 0.2, 0, (R() - 0.5) * 0.2, 5); k.cyl(0.06, 0.06, 0.3, '#8a5a4a', x, 1.1, z, 0, 0, 0, 7); }
    for (let i = 0; i < 22; i++) addProp(k, 'tree', (i - 11) * 1.7 + R(), pz - 10 - R() * 3, R);
    const stat = mesh(k); stat.userData.own = true; this.world.add(stat);
    const water = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshLambertMaterial({ color: PAL.water, emissive: '#1b6f8a', emissiveIntensity: 0.35 }));
    water.rotation.x = -Math.PI / 2; water.scale.set(7.1, 3.75, 1); water.position.set(0, 0.012, pz - 4.1); water.receiveShadow = true; this.world.add(water);
    this.rings = [];
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 40), new THREE.MeshBasicMaterial({ color: '#d9fbff', transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set((i - 2) * 2.3, 0.02, pz - 3 - (i * 7 % 4)); this.world.add(m); this.rings.push(m); }
    this.pads = [-2.3, 0, 2.3].map((x, i) => {
      const p = new Kit(); p.add(new THREE.CylinderGeometry(0.72, 0.68, 0.07, 26, 1, false, 0.25, Math.PI * 2 - 0.5), '#57b562'); p.add(new THREE.CylinderGeometry(0.5, 0.5, 0.075, 22, 1, false, 0.25, Math.PI * 2 - 0.5), '#6cc974');
      p.ball(0.11, '#ffb3cc', 0.5, 0.1, 0.35, 1, 0.8, 1, 8); p.ball(0.06, '#ffe07a', 0.5, 0.17, 0.35, 1, 1, 1, 8);
      const m = mesh(p); m.userData.own = true; m.position.set(x, 0.05, pz - 2.2 - (i === 1 ? 0.7 : 0)); this.world.add(m); return m.position;
    });

    // traffic, with light pools that show which way each lane runs
    const beamGeo = new THREE.BufferGeometry();
    beamGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.2, 0, 0, 0.2, 1.7, 0, 0.5, 0, 0, -0.2, 1.7, 0, 0.5, 1.7, 0, -0.5], 3));
    beamGeo.setAttribute('color', new THREE.Float32BufferAttribute([1, .85, .45, 1, .85, .45, 0, 0, 0, 1, .85, .45, 0, 0, 0, 0, 0, 0], 3));
    const beamMat = new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.veh = [];
    L.rows.forEach((row, r) => (row.v || []).forEach(v => {
      const m = new THREE.Mesh(v.type === 'mower' ? mowerGeo() : vehicleGeo(v.type, v.color), MAT); m.castShadow = true;
      if (v.type !== 'mower') { const b = new THREE.Mesh(beamGeo, beamMat); b.position.set(v.half - 0.05, 0.03, 0); m.add(b); }
      this.world.add(m); this.veh.push({ m, v, row, r, ry: 0 });
    }));

    // frogs
    this.hero = makeFrog(PAL.frog, PAL.frogDark, PAL.belly, true); this.world.add(this.hero);
    this.heroYaw = 0; this.squash = 0; this.bump = null;
    this.lost = game.frogs.map((f, i) => {
      const F = FROGS[i], m = makeFrog(F.main, F.dark, '#fff6e6'); m.scale.setScalar(0.8); this.world.add(m);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 32), new THREE.MeshBasicMaterial({ color: F.main, transparent: true, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
      const bg = new THREE.CylinderGeometry(0.4, 0.4, 5, 20, 1, true), col = [], c = new THREE.Color(F.main), n = bg.attributes.position.count;
      for (let j = 0; j < n; j++) { const a = bg.attributes.position.getY(j) > 0 ? 0 : 1; col.push(c.r * a, c.g * a, c.b * a); }
      bg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const beam = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.position.y = 2.5;
      const mark = new THREE.Group(); mark.add(ring, beam); this.world.add(mark);
      return { f, m, ring, mark, arc: null, yaw: Math.PI };
    });

    // tongue, shield, heron
    const pink = new THREE.MeshLambertMaterial({ color: '#ff5f86', emissive: '#a02050', emissiveIntensity: 0.4 });
    this.tongue = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1, 8).translate(0, 0.5, 0), pink); this.tip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), pink);
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 16), new THREE.MeshBasicMaterial({ color: '#ff8a80', transparent: true, opacity: 0.28, depthWrite: false }));
    this.world.add(this.tongue, this.tip, this.bubble);
    this.heron = makeHeron(); this.heron.visible = false; this.heronT = 9;
    const sh = new THREE.Shape(); // bird silhouette
    sh.moveTo(0, 1); sh.quadraticCurveTo(0.12, 0.6, 0.16, 0.35); sh.quadraticCurveTo(0.8, 0.5, 1.4, 0.05); sh.quadraticCurveTo(0.8, 0.05, 0.2, -0.2); sh.lineTo(0.28, -0.75); sh.lineTo(-0.28, -0.75); sh.lineTo(-0.2, -0.2); sh.quadraticCurveTo(-0.8, 0.05, -1.4, 0.05); sh.quadraticCurveTo(-0.8, 0.5, -0.16, 0.35); sh.quadraticCurveTo(-0.12, 0.6, 0, 1);
    this.shadow = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: '#1c1230', transparent: true, opacity: 0.5, depthWrite: false })); this.shadow.rotation.x = -Math.PI / 2;
    this.world.add(this.heron, this.shadow);
    this.bugs = new Map();
    this.yaw = this.yawTo = this.yawFrom = 0; this.flipT = 1;
    this.focus.set(0, 0, -1 - this.ahead); this.placeSun(true);
  }

  puff(x, y, z, color, n = 8, speed = 2, size = 0.12, up = 2.4) {
    const c = new THREE.Color(color);
    for (const p of this.parts) {
      if (p.life > 0) continue; if (n-- <= 0) break;
      const a = Math.random() * 6.28, s = speed * (0.4 + Math.random() * 0.6);
      Object.assign(p, { life: 0.5 + Math.random() * 0.35, x, y, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: up * (0.5 + Math.random()), size: size * (0.6 + Math.random() * 0.8), rot: Math.random() * 6 });
      this.pm.setColorAt(this.parts.indexOf(p), c);
    }
    this.pm.instanceColor.needsUpdate = true;
  }

  on(e) {
    const g = this.g, p = g.p, x = p.x, z = -p.r2;
    if (e.type === 'land') { this.squash = 1; this.puff(x, 0.05, z, e.kind === 'road' ? '#a79cc0' : e.kind === 'walk' ? '#fff3dc' : '#8fd07a', 4, 1.2, 0.07, 1); }
    if (e.type === 'bump') this.bump = { t: 0, dc: e.dc, dr: e.dr };
    if (e.type === 'eat') this.puff(x, 0.6, z, { fly: '#fff3dc', beetle: '#ff6b5e', firefly: '#ffe14a', dragonfly: '#35d0e6' }[e.kind], e.kind === 'fly' ? 6 : 16, 1.8, 0.09);
    if (e.type === 'pickup') { this.puff(x, 0.5, z, FROGS[e.id].main, 16, 2.4, 0.11, 3); }
    if (e.type === 'deliver') { const l = this.lost[e.id]; l.arc = { t: 0, from: l.m.position.clone(), to: this.pads[e.slot].clone().setY(0.09), id: e.id }; }
    if (e.type === 'flip') { this.yawFrom = this.yaw; this.yawTo = this.yaw + Math.PI; this.flipT = 0; }
    if (e.type === 'hurt') { this.shake = 1; this.puff(x, 0.3, z, PAL.frog, 18, 3, 0.13, 3.4); }
    if (e.type === 'bonk' || e.type === 'shield') { this.shake = 0.6; this.puff(e.x, 0.6, -e.r, '#fff1a8', 18, 3.4, 0.13, 3.5); }
    if (e.type === 'heronstrike') { this.heronT = 0; this.heron.position.set(e.c, 0, -e.r); this.shake = Math.max(this.shake, 0.5); this.puff(e.c, 0.1, -e.r, '#c9d3e8', 14, 2.6, 0.12, 2.6); }
    if (e.type === 'won') for (let i = 0; i < 5; i++) setTimeout(() => this.puff((Math.random() - 0.5) * 5, 2 + Math.random(), z - Math.random() * 3, ['#ff8fa3', '#ffd23f', '#6fb7ff', '#b9ee3f', '#ff6b5e'][i], 24, 3.4, 0.14, 3.5), i * 220);
  }

  pose(frog, hopT, t, seed, still) { // shared body language for every frog
    const { body, legs } = frog.userData, s = hopT == null ? 0 : Math.sin(hopT * Math.PI);
    const breathe = still ? 0 : Math.sin(t * 3.2 + seed) * 0.025;
    body.scale.set(1 - s * 0.13 - breathe, 1 - s * 0.05 + breathe, 1 + s * 0.28);
    legs[0].rotation.x = legs[2].rotation.x = s * 1.5; legs[0].position.z = legs[2].position.z = 0.15 + s * 0.16;
    legs[1].rotation.x = legs[3].rotation.x = -s * 1.1;
  }

  draw(dt) {
    const g = this.g, t = this.clock += dt, p = g.p;
    // --- vehicles
    for (const o of this.veh) {
      const { v, m, row } = o, edge = TUNE.laneLen / 2 - Math.abs(v.x);
      m.visible = v.on; if (!v.on) continue;
      const s = row.kind === 'mow' ? 1 : Math.min(1, edge * 1.2 + 0.02);
      m.position.set(v.x, 0, -o.r); m.scale.setScalar(Math.max(0.01, s));
      const want = (row.kind === 'mow' ? v.heading : row.dir) > 0 ? 0 : Math.PI;
      o.ry = row.kind === 'mow' ? angDamp(o.ry, want, 9, dt) : want;
      m.rotation.set(0, o.ry, 0); m.position.y = row.kind === 'mow' ? Math.abs(Math.sin(t * 22)) * 0.025 : Math.sin(t * 9 + v.x) * 0.012;
      if (v.knock) { const k = v.knock; m.position.y = Math.max(-3, 7 * k - 7 * k * k); m.rotation.x = k * 5; m.rotation.z = k * 3; if (k > 1.5) m.visible = false; }
    }
    // --- hero
    const h = this.hero, dead = g.state === 'dead' || g.state === 'over';
    h.position.set(p.x, p.y, -p.r2);
    if (this.bump) { const b = this.bump; b.t += dt * 6; const k = Math.sin(Math.min(1, b.t) * Math.PI) * 0.2; h.position.x += b.dc * k; h.position.z -= b.dr * k; if (b.t >= 1) this.bump = null; }
    this.heroYaw = angDamp(this.heroYaw, Math.atan2(-p.dir[0], p.dir[1]), 22, dt); h.rotation.y = this.heroYaw;
    this.pose(h, p.hop ? p.hop.t : null, t, 0, dead);
    this.squash = Math.max(0, this.squash - dt * 7);
    const sq = Math.sin(this.squash * Math.PI) * 0.22;
    h.scale.set(1 + sq, 1 - sq, 1 + sq);
    if (dead) { const k = Math.min(1, g.stateT * 12); h.scale.set(1 + 0.45 * k, 1 - 0.86 * k, 1 + 0.45 * k); }
    h.visible = !(g.grace > 0 && g.state === 'play' && Math.sin(t * 38) > 0.35);
    this.bubble.visible = !dead && (g.shield || g.dragon > 0);
    if (this.bubble.visible) {
      const end = g.dragon > 0 && g.dragon < 1.5 && Math.sin(t * 22) > 0;
      this.bubble.material.color.set(g.dragon > 0 ? (end ? '#ffffff' : '#35d0e6') : '#ff8a80'); this.bubble.position.set(h.position.x, h.position.y + 0.38, h.position.z); this.bubble.scale.setScalar(1 + Math.sin(t * 7) * 0.04);
    }
    // --- the missing frogs
    for (const l of this.lost) {
      const { f, m } = l, i = f.id;
      l.mark.visible = f.state === 'wait'; m.scale.setScalar(0.8);
      if (f.state === 'wait') {
        const near = Math.hypot(f.c - p.x, f.r - p.r2), j = Math.max(0, Math.sin(t * 2.6 + i * 2)) ** 6;
        m.position.set(f.c, j * 0.3, -f.r); l.yaw = angDamp(l.yaw, near < 7 ? Math.atan2(-(p.x - f.c), p.r2 - f.r) : g.face > 0 ? Math.PI : 0, 6, dt); m.rotation.y = l.yaw;
        this.pose(m, j > 0.05 ? j * 0.5 : null, t, i * 2);
        l.mark.position.set(f.c, 0, -f.r); const w = (t * 0.7 + i * 0.3) % 1; l.ring.scale.setScalar(0.7 + w * 1.5); l.ring.material.opacity = (1 - w) * 0.9;
      } else if (f.state === 'reel' && g.tongue) {
        const k = Math.max(0, (g.tongue.t - 0.5) * 2); m.position.set(f.c + (p.x - f.c) * k, Math.sin(k * Math.PI) * 0.5 + k * 0.4, -(f.r + (p.r2 - f.r) * k)); m.rotation.y += dt * 12;
      } else if (f.state === 'carried') {
        const s = dead ? 0.1 : 0.47 + p.y * 0.12; m.position.set(h.position.x + Math.sin(this.heroYaw) * 0.16, h.position.y + s, h.position.z + Math.cos(this.heroYaw) * 0.16); m.rotation.y = this.heroYaw; m.scale.setScalar(0.66); this.pose(m, p.hop ? p.hop.t * 0.6 : null, t, i);
        m.visible = h.visible || dead; l.yaw = this.heroYaw;
      } else if (f.state === 'home') {
        if (l.arc) { const a = l.arc; a.t = Math.min(1, a.t + dt * 1.5); m.position.lerpVectors(a.from, a.to, a.t); m.position.y += Math.sin(a.t * Math.PI) * 1.7; this.pose(m, a.t, t, i); if (a.t >= 1) { this.puff(a.to.x, 0.1, a.to.z, '#d9fbff', 14, 2, 0.1, 2.6); l.arc = null; } }
        else { const j = Math.max(0, Math.sin(t * 3 + i * 2)) ** 5; m.position.copy(this.pads[f.slot]); m.position.y = 0.09 + j * (g.state === 'won' ? 0.5 : 0.12); m.rotation.y = angDamp(m.rotation.y, Math.PI, 6, dt); this.pose(m, j * 0.4, t, i); }
      }
      if (f.state !== 'carried') m.visible = true;
    }
    // --- bugs
    const live = new Set();
    for (const b of g.bugs) {
      live.add(b.id); let m = this.bugs.get(b.id);
      if (!m) { m = makeBug(b.kind); this.world.add(m); this.bugs.set(b.id, m); }
      const s = b.id * 1.7; m.position.set(b.c + Math.sin(t * 1.7 + s) * 0.13, 0.62 + Math.sin(t * 2.9 + s) * 0.09, -b.r + Math.cos(t * 1.3 + s) * 0.13); m.rotation.y = Math.sin(t * 0.9 + s) * 1.4;
      for (const w of m.userData.wings) w.rotation.z = w.userData.s * (0.35 + Math.sin(t * 55 + s) * 0.55);
      if (m.userData.halo) m.userData.halo.scale.setScalar(1 + Math.sin(t * 4 + s) * 0.12);
      if (b.caught && g.tongue && g.tongue.t > 0.5) m.position.lerp(new THREE.Vector3(p.x, 0.4 + p.y, -p.r2), (g.tongue.t - 0.5) * 2);
    }
    for (const [id, m] of this.bugs) if (!live.has(id)) { this.world.remove(m); this.bugs.delete(id); }
    // --- tongue
    const T = g.tongue; this.tongue.visible = this.tip.visible = !!T;
    if (T) {
      const k = T.t < 0.5 ? T.t * 2 : Math.max(0, 2 - T.t * 2), len = Math.max(0.01, k * (T.dist - 0.25)), dx = T.dir[0], dz = -T.dir[1];
      const a = new THREE.Vector3(p.x + dx * 0.3, p.y + 0.38, -p.r2 + dz * 0.3), d = new THREE.Vector3(dx, 0.08, dz).normalize();
      this.tongue.position.copy(a); this.tongue.quaternion.setFromUnitVectors(UP, d); this.tongue.scale.set(1, len, 1); this.tip.position.copy(a).addScaledVector(d, len);
    }
    // --- heron
    const H = g.heron; this.shadow.visible = H.active && g.state === 'play';
    if (H.active) { const k = Math.min(1, H.t / TUNE.heronStrike); this.shadow.position.set(H.c, 0.04, -H.r); this.shadow.scale.setScalar(2.6 - k * 1.3); this.shadow.material.opacity = 0.16 + k * 0.5; this.shadow.material.color.set(H.locked && Math.sin(t * 40) > 0 ? '#c2264a' : '#1c1230'); this.shadow.rotation.z = this.yaw + Math.sin(t * 2) * 0.12 * (1 - k); }
    this.heronT += dt; this.heron.visible = this.heronT < 0.9;
    if (this.heron.visible) { const k = this.heronT, y = k < 0.1 ? (0.1 - k) * 70 : Math.max(0, k - 0.3) * 16; this.heron.position.y = y - 0.15; this.heron.rotation.y = this.yaw; }
    // --- rings on the pond
    this.rings.forEach((m, i) => { const w = (t * 0.25 + i * 0.37) % 1; m.scale.setScalar(0.15 + w * 0.85); m.material.opacity = (1 - w) * 0.55; });
    // --- particles
    this.parts.forEach((q, i) => {
      if (q.life <= 0 && !q.was) return; q.life -= dt; q.was = q.life > 0; q.vy -= 9 * dt; q.x += q.vx * dt; q.y = Math.max(0.03, q.y + q.vy * dt); q.z += q.vz * dt;
      const o = this.o; o.position.set(q.x, q.y, q.z); o.rotation.set(q.rot + q.life * 6, q.rot, 0); o.scale.setScalar(Math.max(0, Math.min(1, q.life * 3)) * q.size); o.updateMatrix(); this.pm.setMatrixAt(i, o.matrix);
    });
    this.pm.instanceMatrix.needsUpdate = true;
    this.camera(dt); this.placeSun();
    this.r.render(this.scene, this.cam);
  }

  camera(dt) {
    const g = this.g, p = g.p; let lift = 0;
    if (this.flipT < 1) { this.flipT = Math.min(1, this.flipT + dt / (TUNE.flipTime - 0.05)); this.yaw = this.yawFrom + (this.yawTo - this.yawFrom) * ease(this.flipT); lift = Math.sin(this.flipT * Math.PI); }
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), pan = this.portrait ? 0.62 : 0.4;
    const tx = p.x * pan + fx * this.ahead, tz = -p.r2 + fz * this.ahead, k = this.flipT < 1 ? 60 : 9;
    this.focus.x = damp(this.focus.x, tx, k, dt); this.focus.z = damp(this.focus.z, tz, k, dt);
    const pitch = 0.88 + lift * 0.12, d = this.dist * this.zoom * (1 + lift * 0.1);
    this.cam.position.set(this.focus.x - fx * Math.cos(pitch) * d, Math.sin(pitch) * d, this.focus.z - fz * Math.cos(pitch) * d);
    this.shake = Math.max(0, this.shake - dt * 3.2); const s = this.shake ** 2 * 0.22;
    this.cam.position.x += (Math.random() - 0.5) * s; this.cam.position.y += (Math.random() - 0.5) * s;
    this.cam.lookAt(this.focus.x, 0, this.focus.z);
  }
  placeSun() { // snap to whole tiles so shadow edges do not crawl
    const x = Math.round(this.focus.x), z = Math.round(this.focus.z);
    this.sun.target.position.set(x, 0, z); this.sun.position.set(x + 12, 19, z + 5);
  }
  // step quality down if the phone cannot keep up
  perf(ms) {
    this.slowN = Math.max(0, this.slowN + (ms > 25 ? 1 : -1));
    if (this.slowN < 70 || this.tier > 2) return;
    this.slowN = 0; this.tier++;
    if (this.tier === 1) this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.4));
    if (this.tier === 2) { this.sun.shadow.mapSize.set(1024, 1024); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
    if (this.tier === 3) this.r.setPixelRatio(1);
    this.resize();
  }
  // where a tile sits on screen, for the direction arrow
  screen(c, r) { const v = new THREE.Vector3(c, 0.4, -r).project(this.cam); return { x: v.x, y: v.y }; }
}
