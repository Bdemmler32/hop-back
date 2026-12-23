// Every model is built from primitives and merged into one vertex-coloured geometry.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const PAL = {
  grass: '#4f9f5c', grass2: '#5aac63', wild: '#3d8656', walk: '#e2cdbb', walk2: '#d6bfae',
  road: '#5b5272', line: '#f3e3c8', water: '#2f9fb5', mown: '#7cc067', mown2: '#6fb35e',
  cream: '#fff3dc', ink: '#2d2140', frog: '#b9ee3f', frogDark: '#8fcb2c', belly: '#f6ffd0', toe: '#ff8a3c',
};
export const FROGS = [
  { name: 'Peach', main: '#ff8fa3', dark: '#ec6f88', css: '#ff8fa3' },
  { name: 'Custard', main: '#ffd23f', dark: '#eab422', css: '#ffd23f' },
  { name: 'Bluebell', main: '#6fb7ff', dark: '#4c97e8', css: '#6fb7ff' },
];
const CARS = ['#ff6b5e', '#ffc145', '#4cc3c0', '#f7efe2', '#9b7bea'];

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
export class Kit {
  constructor() { this.parts = []; }
  add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    g = g.index ? g.toNonIndexed() : g.clone();
    g.deleteAttribute('uv');
    g.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.parts.push(g); return this;
  }
  box(w, h, d, color, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz); }
  rbox(w, h, d, r, color, x, y, z, rx, ry, rz) { return this.add(new RoundedBoxGeometry(w, h, d, this.fine ? 2 : 1, r), color, x, y, z, rx, ry, rz); }
  ball(r, color, x, y, z, sx = 1, sy = 1, sz = 1, det = 14) { return this.add(new THREE.SphereGeometry(r, det, Math.max(6, det - 4)), color, x, y, z, 0, 0, 0, sx, sy, sz); }
  cyl(r1, r2, h, color, x, y, z, rx, ry, rz, seg = 12) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), color, x, y, z, rx, ry, rz); }
  geo() { return mergeGeometries(this.parts); }
}
export const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
export const mesh = (kit, shadow = true) => { const m = new THREE.Mesh(kit.geo(), MAT); m.castShadow = shadow; m.receiveShadow = true; return m; };

// ---------- frogs ----------
export function makeFrog(main, dark, belly = PAL.belly, hero = false) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const k = new Kit();
  k.ball(0.3, main, 0, 0.27, 0.02, 1.08, 0.82, 1.15, 18);
  k.ball(0.27, belly, 0, 0.21, -0.07, 1.0, 0.72, 1.1, 16);
  k.ball(0.27, main, 0, 0.38, -0.12, 1.12, 0.72, 0.95, 18);
  for (const s of [-1, 1]) {
    k.ball(0.115, main, s * 0.17, 0.56, -0.13, 1, 1, 1);
    k.ball(0.092, '#ffffff', s * 0.18, 0.575, -0.175);
    k.ball(0.055, PAL.ink, s * 0.185, 0.585, -0.235, 1, 1.15, 0.7, 10);
    k.ball(0.018, '#ffffff', s * 0.17, 0.612, -0.272, 1, 1, 1, 8);
    k.ball(0.04, '#ff9d8a', s * 0.25, 0.37, -0.29, 1, 0.7, 0.6, 8);
  }
  k.rbox(0.2, 0.018, 0.02, 0.008, PAL.ink, 0, 0.36, -0.385);
  for (const [x, z] of [[0.1, 0.1], [-0.12, 0.16], [0, 0.26]]) k.ball(0.06, dark, x, 0.465 - z * 0.24, z, 1, 0.45, 1, 10);
  if (hero) { // little backpack straps and a red bandana so you can find yourself
    k.add(new THREE.TorusGeometry(0.262, 0.04, 8, 20), '#ff5a4d', 0, 0.3, -0.05, Math.PI / 2 - 0.25, 0, 0, 1.02, 0.98, 1);
    k.add(new THREE.ConeGeometry(0.1, 0.2, 4), '#ff5a4d', 0, 0.27, 0.36, 2.2, 0, 0, 1, 1, 0.5);
  }
  body.add(mesh(k));
  const legs = [];
  for (const s of [-1, 1]) {
    const l = new Kit(); // back leg, hinged at the hip
    l.ball(0.15, main, 0, 0, 0.02, 0.72, 0.95, 1.2, 12);
    l.ball(0.075, dark, s * 0.05, -0.1, 0.14, 1, 0.7, 1.5, 10);
    l.rbox(0.17, 0.05, 0.24, 0.024, PAL.toe, s * 0.06, -0.15, -0.02);
    const lm = mesh(l); lm.position.set(s * 0.29, 0.18, 0.15); body.add(lm); legs.push(lm);
    const f = new Kit();
    f.cyl(0.045, 0.05, 0.2, main, 0, 0, 0, 0.2, 0, 0, 8);
    f.rbox(0.13, 0.045, 0.15, 0.02, PAL.toe, 0, -0.1, -0.05);
    const fm = mesh(f); fm.position.set(s * 0.2, 0.125, -0.22); body.add(fm); legs.push(fm);
  }
  g.userData = { body, legs };
  return g;
}

// ---------- traffic ----------
// all vehicles are modelled driving towards +x
const cache = {};
export function vehicleGeo(type, color) {
  const id = type + color; if (cache[id]) return cache[id];
  const k = new Kit(), c = CARS[color]; k.fine = true; const glass = '#3c3a5e';
  const wheels = (xs, r, w) => { for (const x of xs) for (const s of [-1, 1]) { k.cyl(r, r, 0.14, PAL.ink, x, r, s * w, Math.PI / 2, 0, 0, 14); k.cyl(r * 0.5, r * 0.5, 0.15, '#e9dccb', x, r, s * w, Math.PI / 2, 0, 0, 10); } };
  const lights = (x, y, w) => { for (const s of [-1, 1]) { k.rbox(0.06, 0.12, 0.16, 0.025, '#fff6c4', x, y, s * w); k.rbox(0.06, 0.1, 0.14, 0.025, '#e0313c', -x, y, s * w); } };
  if (type === 'car') {
    k.rbox(1.7, 0.34, 0.8, 0.13, c, 0, 0.36, 0);
    k.rbox(0.95, 0.34, 0.7, 0.13, glass, -0.08, 0.64, 0);
    k.rbox(0.72, 0.1, 0.68, 0.045, c, -0.1, 0.82, 0);
    k.rbox(1.74, 0.09, 0.66, 0.04, '#e9dccb', 0, 0.24, 0);
    wheels([0.52, -0.52], 0.17, 0.37); lights(0.84, 0.4, 0.26);
  } else if (type === 'van') {
    k.rbox(1.45, 0.95, 0.84, 0.12, c, -0.3, 0.74, 0);
    k.rbox(0.72, 0.55, 0.82, 0.13, c, 0.67, 0.52, 0);
    k.rbox(0.5, 0.34, 0.76, 0.1, glass, 0.52, 0.88, 0);
    k.rbox(1.0, 0.22, 0.86, 0.04, PAL.cream, -0.35, 0.72, 0);
    wheels([0.62, -0.62], 0.19, 0.38); lights(1.02, 0.42, 0.28);
  } else { // school bus
    k.rbox(2.75, 1.05, 0.92, 0.14, '#ffb52e', -0.22, 0.82, 0);
    k.rbox(0.62, 0.5, 0.84, 0.12, '#ffb52e', 1.3, 0.54, 0);
    k.rbox(2.5, 0.32, 0.95, 0.05, glass, -0.22, 1.02, 0);
    for (let i = 0; i < 5; i++) k.box(0.08, 0.34, 0.965, '#ffb52e', -1.0 + i * 0.42, 1.02, 0);
    k.box(2.72, 0.07, 0.95, PAL.ink, -0.22, 0.62, 0);
    k.rbox(2.3, 0.08, 0.76, 0.035, PAL.cream, -0.22, 1.36, 0);
    wheels([1.05, -1.0], 0.21, 0.4); lights(1.6, 0.48, 0.3);
  }
  return cache[id] = k.geo();
}
export function mowerGeo() { // a garden gnome on a ride-on mower
  if (cache.mower) return cache.mower;
  const k = new Kit();
  k.rbox(0.86, 0.14, 0.78, 0.06, '#c9b8a8', 0, 0.17, 0);
  k.rbox(0.42, 0.28, 0.44, 0.09, '#ff6b5e', 0.24, 0.38, 0);
  k.rbox(0.3, 0.12, 0.42, 0.05, PAL.ink, -0.18, 0.34, 0);
  for (const [x, r] of [[0.3, 0.12], [-0.28, 0.17]]) for (const s of [-1, 1]) k.cyl(r, r, 0.12, PAL.ink, x, r, s * 0.4, Math.PI / 2, 0, 0, 12);
  gnome(k, -0.16, 0.36, 0, Math.PI / 2, 0.95);
  return cache.mower = k.geo();
}
function gnome(k, x, y, z, turn = 0, s = 1) {
  const dx = Math.sin(turn), dz = Math.cos(turn);
  k.ball(0.17 * s, '#4d7fd6', x, y + 0.15 * s, z, 1, 1.1, 1, 12);
  k.ball(0.115 * s, '#ffc9a3', x, y + 0.38 * s, z, 1, 1, 1, 12);
  k.ball(0.12 * s, '#fffaf0', x + dx * 0.05 * s, y + 0.3 * s, z + dz * 0.05 * s, 1, 1.15, 1, 10);
  k.ball(0.035 * s, '#ff9d8a', x + dx * 0.13 * s, y + 0.39 * s, z + dz * 0.13 * s, 1, 1, 1, 8);
  k.add(new THREE.ConeGeometry(0.14 * s, 0.4 * s, 12), '#ff5a4d', x, y + 0.62 * s, z);
}

// ---------- garden things ----------
export function addProp(k, type, x, z, rnd) {
  if (type === 'hedge') { k.rbox(0.88, 0.62, 0.74, 0.18, '#2f7a4c', x, 0.31, z); k.rbox(0.7, 0.16, 0.56, 0.07, '#43965a', x, 0.6, z); for (let i = 0; i < 4; i++) k.ball(0.05, '#ffd9e3', x - 0.3 + rnd() * 0.6, 0.68, z - 0.2 + rnd() * 0.4, 1, 1, 1, 6); }
  if (type === 'tree') { k.cyl(0.09, 0.13, 0.5, '#8a5a4a', x, 0.25, z, 0, 0, 0, 8); k.ball(0.43, '#2f8a58', x, 0.86, z, 1, 0.92, 1, 10); k.ball(0.29, '#46a566', x + 0.1, 1.17, z + 0.06, 1, 0.9, 1, 9); for (let i = 0; i < 5; i++) { const a = rnd() * 6.3; k.ball(0.06, '#ff7a5c', x + Math.cos(a) * 0.4, 0.72 + rnd() * 0.35, z + Math.sin(a) * 0.4, 1, 1, 1, 7); } }
  if (type === 'bin') { k.cyl(0.27, 0.22, 0.56, '#7f8fc0', x, 0.28, z, 0, 0, 0, 14); k.cyl(0.3, 0.3, 0.07, '#a4b2de', x, 0.59, z, 0, 0, 0, 14); k.rbox(0.16, 0.06, 0.06, 0.02, PAL.ink, x, 0.65, z); }
  if (type === 'mailbox') { k.box(0.09, 0.55, 0.09, '#a8745a', x, 0.27, z); k.rbox(0.3, 0.27, 0.46, 0.11, '#4cc3c0', x, 0.66, z); k.box(0.03, 0.2, 0.05, '#ff5a4d', x + 0.17, 0.82, z); }
  if (type === 'gnome') gnome(k, x, 0.02, z, rnd() < 0.5 ? 0 : Math.PI, 1.15);
  if (type === 'flamingo') { k.cyl(0.015, 0.015, 0.42, '#5a4a5e', x - 0.05, 0.2, z, 0, 0, 0, 6); k.cyl(0.015, 0.015, 0.42, '#5a4a5e', x + 0.05, 0.2, z, 0, 0, 0, 6); k.ball(0.19, '#ff7fa8', x, 0.5, z, 1.4, 0.85, 0.8, 12); k.cyl(0.035, 0.045, 0.36, '#ff7fa8', x + 0.24, 0.72, z, 0, 0, -0.15, 8); k.ball(0.075, '#ff7fa8', x + 0.29, 0.91, z, 1, 1, 1, 10); k.add(new THREE.ConeGeometry(0.035, 0.14, 8), PAL.ink, x + 0.38, 0.87, z, 0, 0, -2.1); }
}
export function addHouse(k, x, z, wall, roof, faceZ) {
  k.box(3.4, 1.9, 2.4, wall, x, 0.95, z);
  const s = new THREE.Shape(); s.moveTo(-2, 0); s.lineTo(2, 0); s.lineTo(0, 1.35); s.closePath();
  k.add(new THREE.ExtrudeGeometry(s, { depth: 2.9, bevelEnabled: false }), roof, x, 1.88, z - 1.45);
  k.box(0.4, 1.0, 0.4, '#b0685c', x + 1.05, 2.75, z);
  const f = z + faceZ * 1.22;
  k.rbox(0.6, 1.1, 0.08, 0.03, '#ff6b5e', x, 0.56, f);
  k.ball(0.045, '#ffe9a8', x + 0.2, 0.55, f + faceZ * 0.05, 1, 1, 1, 8);
  for (const s2 of [-1.08, 1.08]) { k.box(0.82, 0.72, 0.06, PAL.cream, x + s2, 1.12, f); k.box(0.66, 0.56, 0.09, '#ffe07a', x + s2, 1.12, f); k.box(0.05, 0.56, 0.11, PAL.cream, x + s2, 1.12, f); }
  k.box(0.5, 0.5, 0.07, '#ffe07a', x, 2.42, z + faceZ * 1.45);
}
export function addLamp(k, x, z, side) {
  k.cyl(0.05, 0.07, 2.2, PAL.ink, x, 1.1, z, 0, 0, 0, 8);
  k.rbox(0.62, 0.07, 0.07, 0.03, PAL.ink, x - side * 0.27, 2.2, z);
  k.ball(0.15, '#fff1a8', x - side * 0.55, 2.12, z, 1, 0.8, 1, 12);
}

// ---------- bugs ----------
export function makeBug(kind) {
  const g = new THREE.Group(), k = new Kit();
  const body = { fly: '#4a3a66', beetle: '#e8434f', firefly: '#ffe14a', dragonfly: '#35d0e6' }[kind];
  if (kind === 'fly') { k.ball(0.105, body, 0, 0, 0, 1, 0.95, 1.25, 10); k.ball(0.06, '#ff7a5c', 0.05, 0.05, -0.1, 1, 1, 1, 8); k.ball(0.06, '#ff7a5c', -0.05, 0.05, -0.1, 1, 1, 1, 8); }
  if (kind === 'beetle') { k.ball(0.19, body, 0, 0, 0.03, 1, 0.75, 1.15, 14); k.ball(0.11, PAL.ink, 0, 0, -0.18, 1, 0.8, 0.8, 10); k.box(0.02, 0.02, 0.38, PAL.ink, 0, 0.14, 0.04); for (const [x, z] of [[0.09, 0], [-0.09, 0], [0.09, 0.13], [-0.09, 0.13]]) k.ball(0.036, PAL.ink, x, 0.115, z, 1, 0.6, 1, 8); }
  if (kind === 'firefly') { k.ball(0.09, PAL.ink, 0, 0, -0.1, 1, 0.9, 1.2, 10); k.ball(0.14, body, 0, -0.01, 0.09, 1, 0.9, 1.2, 12); }
  if (kind === 'dragonfly') { k.ball(0.1, body, 0, 0, -0.14, 1, 1, 1, 10); k.cyl(0.05, 0.025, 0.46, body, 0, 0, 0.14, Math.PI / 2, 0, 0, 8); for (const s of [-1, 1]) k.ball(0.05, '#ff5a4d', s * 0.07, 0.04, -0.2, 1, 1, 1, 8); }
  const b = mesh(k); g.add(b);
  const wingMat = new THREE.MeshBasicMaterial({ color: kind === 'dragonfly' ? '#d8fbff' : '#ffffff', transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false });
  const wings = [], wg = new THREE.CircleGeometry(0.13, 10);
  for (const s of [-1, 1]) for (const z of kind === 'dragonfly' ? [-0.1, 0.04] : [0]) {
    const w = new THREE.Mesh(wg, wingMat), piv = new THREE.Group();
    w.rotation.x = -Math.PI / 2; w.scale.set(kind === 'dragonfly' ? 1.8 : 1, 0.55, 1); w.position.x = s * (kind === 'dragonfly' ? 0.24 : 0.14);
    piv.add(w); piv.position.set(0, 0.08, z); piv.userData.s = s; g.add(piv); wings.push(piv);
  }
  if (kind !== 'fly') {
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.37, 28), new THREE.MeshBasicMaterial({ color: body, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = -0.52; g.add(halo); g.userData.halo = halo;
    g.scale.setScalar(1.25);
  }
  g.userData.wings = wings;
  return g;
}

export function makeHeron() {
  const g = new THREE.Group(), k = new Kit(), grey = '#8fa3c4';
  k.ball(0.42, grey, 0, 1.5, 0.25, 0.85, 0.75, 1.4, 14);
  k.cyl(0.07, 0.12, 0.9, '#f4f1ea', 0, 1.35, -0.45, -0.9, 0, 0, 10);
  k.ball(0.16, '#f4f1ea', 0, 1.02, -0.78, 1, 1, 1.2, 12);
  k.add(new THREE.ConeGeometry(0.085, 0.75, 10), '#ff9f3c', 0, 0.6, -0.95, Math.PI - 0.35, 0, 0);
  for (const s of [-1, 1]) { k.ball(0.035, PAL.ink, s * 0.12, 1.08, -0.86, 1, 1, 1, 8); k.rbox(1.25, 0.06, 0.62, 0.028, grey, s * 0.85, 1.72, 0.25, 0, 0, s * 0.35); k.rbox(0.5, 0.05, 0.5, 0.024, PAL.ink, s * 1.6, 2.0, 0.28, 0, 0, s * 0.35); k.cyl(0.025, 0.025, 0.8, '#ff9f3c', s * 0.12, 1.2, 0.95, 1.2, 0, 0, 6); }
  g.add(mesh(k)); return g;
}
