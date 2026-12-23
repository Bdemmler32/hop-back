import { Game, TUNE } from './sim.js';
import { View } from './view.js';
import { Sound } from './audio.js';
import { FROGS } from './models.js';

const $ = id => document.getElementById(id);
const store = { get(k, d) { try { const v = localStorage.getItem('hopback.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('hopback.' + k, JSON.stringify(v)); } catch { } } };

let view;
try { view = new View($('c')); } catch (e) { $('title').innerHTML = '<h1>Hop Back</h1><p class="lead">This browser could not start 3D graphics. Try a current version of Chrome with hardware acceleration on.</p>'; throw e; }
const snd = new Sound(); snd.music = store.get('music', true); snd.fx = store.get('fx', true);
let seed = store.get('seed', 11), game, mode = 'title', acc = 0, last = 0, hintT = 0, croakT = 3;
const seen = new Set();

// ---------- HUD ----------
const frogSvg = c => `<svg viewBox="0 0 40 34" aria-hidden="true"><g fill="${c}"><ellipse cx="20" cy="21" rx="17" ry="12"/><circle cx="10" cy="9" r="7"/><circle cx="30" cy="9" r="7"/></g><circle cx="10" cy="9" r="4.4" fill="#fff"/><circle cx="30" cy="9" r="4.4" fill="#fff"/><circle cx="10" cy="9.4" r="2.4" fill="#2d2140"/><circle cx="30" cy="9.4" r="2.4" fill="#2d2140"/><path d="M12 22q8 6 16 0" fill="none" stroke="#2d2140" stroke-width="2.2" stroke-linecap="round"/></svg>`;
const heart = '<svg viewBox="0 0 32 29" aria-hidden="true"><path d="M16 28C6 20 1 15 1 9a8 8 0 0 1 15-4 8 8 0 0 1 15 4c0 6-5 11-15 19z"/></svg>';
$('hearts').innerHTML = heart.repeat(TUNE.hearts);
$('frogs').innerHTML = FROGS.map(f => `<i>${frogSvg(f.css)}</i>`).join('');
const seg = $('meter'), n = TUNE.bugsPerHeart, P = (a, r) => `${50 + Math.cos(a) * r} ${50 + Math.sin(a) * r}`;
seg.innerHTML = Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + i / n * Math.PI * 2 + 0.07, b = a + Math.PI * 2 / n - 0.14; return `<path d="M${P(a, 45)}A45 45 0 0 1 ${P(b, 45)}"/>`; }).join('');

function hud() {
  [...$('hearts').children].forEach((h, i) => h.classList.toggle('off', i >= game.hearts));
  $('hearts').setAttribute('aria-label', `${game.hearts} of ${TUNE.hearts} hearts`);
  [...$('frogs').children].forEach((el, i) => { const s = game.frogs[i].state; el.className = s === 'home' ? 'home' : s === 'carried' ? 'carried' : ''; });
  $('frogs').setAttribute('aria-label', `${game.rescued} of ${game.frogs.length} frogs rescued`);
  [...seg.children].forEach((p, i) => p.classList.toggle('on', i < game.meter));
  $('lick').classList.toggle('full', game.meter >= n);
  $('pSlow').hidden = !(game.slow > 0); $('pSlow').style.setProperty('--k', game.slow / TUNE.fireflyTime);
  $('pDragon').hidden = !(game.dragon > 0); $('pDragon').style.setProperty('--k', game.dragon / TUNE.dragonflyTime);
  $('pShield').hidden = !game.shield;
  document.body.classList.toggle('slow', game.slow > 0);
  arrow();
}
function target() {
  if (game.carry) return { c: Math.max(-4, Math.min(4, game.p.x)), r: game.L.N - 1, color: '#5fd4e6' };
  const w = game.frogs.filter(f => f.state === 'wait'); if (!w.length) return null;
  w.sort((a, b) => Math.abs(a.r - game.p.r) - Math.abs(b.r - game.p.r));
  return { c: w[0].c, r: w[0].r, color: FROGS[w[0].id].css, id: w[0].id };
}
function arrow() {
  const el = $('arrow'), t = target();
  if (!t || mode !== 'play' || game.state !== 'play') { el.hidden = true; return; }
  const s = view.screen(t.c, t.r), top = 0.72, bot = -0.62;
  if (Math.abs(s.x) < 0.94 && s.y < top && s.y > bot) { el.hidden = true; return; }
  // direction comes from the tiles, so it stays right even when the target is far off screen
  const dx = (t.c - game.p.x) * game.face, dy = (t.r - game.p.r2) * game.face, a = Math.atan2(dx, dy);
  const x = Math.max(-0.8, Math.min(0.8, Math.abs(s.x) < 3 ? s.x : dx)), y = dy > 0 ? top : bot;
  el.hidden = false; el.style.transform = `translate(${(x + 1) / 2 * innerWidth}px,${(1 - y) / 2 * innerHeight}px)`;
  el.style.color = t.color; $('arrowTip').style.transform = `rotate(${a}rad)`; $('arrowN').textContent = Math.round(Math.abs(dx) + Math.abs(dy));
}
function say(text, secs = 2.6, key) { if (key) { if (seen.has(key)) return; seen.add(key); } $('hint').textContent = text; $('hint').classList.add('on'); hintT = secs; }

// ---------- flow ----------
const show = id => { for (const s of ['title', 'pause', 'end']) $(s).hidden = s !== id; document.body.classList.toggle('playing', !id); };
function load() { game = new Game(seed); view.load(game); acc = 0; hud(); }
function play() { snd.start(); snd.back = snd.carry = snd.slow = false; mode = 'play'; view.zoom = 1; show(null); say('Swipe to hop. Tap to hop forward.', 5); $('lick').focus({ preventScroll: true }); $('lick').blur(); }
function pause() { if (mode !== 'play') return; mode = 'pause'; snd.pause(true); show('pause'); $('resume').focus({ preventScroll: true }); }
function resume() { mode = 'play'; snd.pause(false); show(null); last = 0; }
const clockText = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function end(won) {
  mode = 'end'; const st = won ? game.stars() : 0;
  $('endT').textContent = won ? 'Everyone is home' : 'Out of hearts';
  $('endP').textContent = won ? '' : `You rescued ${game.rescued} of ${game.frogs.length} frogs.`;
  $('stars').hidden = !won;
  $('stars').innerHTML = [['Rescued all three', true], ['Never got hit', game.hits === 0], [`Ate 12 bugs (you ate ${game.bugsEaten})`, game.bugsEaten >= 12]].map(([t, ok]) => `<li class="${ok ? 'ok' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.6l3.1 6.6 7.3.9-5.4 5 1.4 7.2-6.4-3.6-6.4 3.6L7 14.100 1.600 9.100l7.300-.9z"/></svg>${t}</li>`).join('');
  if (won) { const k = 'best.' + seed, b = store.get(k, null), t = game.time; if (b == null || t < b) store.set(k, t); $('endP').textContent = `Time ${clockText(t)}. ${b == null || t < b ? 'That is your best on this street.' : 'Best on this street: ' + clockText(b) + '.'}`; store.set('stars.' + seed, Math.max(st, store.get('stars.' + seed, 0))); }
  show('end'); $('again').focus({ preventScroll: true });
}
$('go').onclick = () => { load(); play(); };
$('resume').onclick = resume; $('pauseB').onclick = pause;
$('restart').onclick = $('again').onclick = () => { snd.pause(false); load(); play(); };
$('newP').onclick = $('newE').onclick = () => { seed = 1 + Math.floor(Math.random() * 99999); store.set('seed', seed); snd.pause(false); load(); play(); };
for (const [id, k, name] of [['mus', 'music', 'Music'], ['sfx', 'fx', 'Sound effects']]) { const b = $(id), up = () => { b.textContent = `${name} ${snd[k] ? 'on' : 'off'}`; b.setAttribute('aria-pressed', snd[k]); }; b.onclick = () => { snd.set(k, !snd[k]); store.set(k, snd[k]); up(); }; up(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ---------- input ----------
const hop = (x, y) => { if (mode === 'play') game.input(x, y); };
const lick = () => { if (mode === 'play') game.lick(); };
let touch = null;
const pad = $('c'), STEP = 26;
pad.addEventListener('pointerdown', e => { if (touch) return; touch = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }; try { pad.setPointerCapture(e.pointerId); } catch { } });
pad.addEventListener('pointermove', e => {
  if (!touch || e.pointerId !== touch.id) return; const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
  // one hop per swipe; keep dragging a good way further to hop again
  if (Math.max(Math.abs(dx), Math.abs(dy)) < (touch.moved ? STEP * 2.6 : STEP)) return;
  Math.abs(dx) > Math.abs(dy) ? hop(Math.sign(dx), 0) : hop(0, -Math.sign(dy)); touch.x = e.clientX; touch.y = e.clientY; touch.moved = true;
});
pad.addEventListener('pointerup', e => { if (touch && e.pointerId === touch.id) { if (!touch.moved) hop(0, 1); touch = null; } });
pad.addEventListener('pointercancel', () => { touch = null; });
$('lick').addEventListener('pointerdown', e => { e.preventDefault(); lick(); });
addEventListener('contextmenu', e => e.preventDefault());
const KEYS = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
addEventListener('keydown', e => {
  if (e.code === 'Escape' || e.code === 'KeyP') { mode === 'play' ? pause() : mode === 'pause' && resume(); return; }
  if (mode !== 'play') return;
  if (KEYS[e.code]) { e.preventDefault(); if (!e.repeat || !game.p.hop) hop(...KEYS[e.code]); }
  if (e.code === 'Space' || e.code === 'KeyE') { e.preventDefault(); if (!e.repeat) lick(); }
});
let gpPrev = {};
function gamepad() {
  const g = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; if (!g) return;
  const b = i => !!(g.buttons[i] && g.buttons[i].pressed), ax = g.axes[0] || 0, ay = g.axes[1] || 0;
  const now = { u: b(12) || ay < -0.6, d: b(13) || ay > 0.6, l: b(14) || ax < -0.6, r: b(15) || ax > 0.6, a: b(0) || b(2), s: b(9) }, hit = k => now[k] && !gpPrev[k];
  if (mode === 'play') { if (hit('u')) hop(0, 1); else if (hit('d')) hop(0, -1); else if (hit('l')) hop(-1, 0); else if (hit('r')) hop(1, 0); if (hit('a')) lick(); if (hit('s')) pause(); }
  else if (hit('a') || hit('s')) { const f = { title: 'go', pause: 'resume', end: 'again' }[mode]; if (f) $(f).click(); }
  gpPrev = now;
}

// ---------- events from the rules ----------
function handle(e) {
  view.on(e); snd.play(e);
  if (e.type === 'flip') { snd.back = e.face < 0; say(e.face < 0 ? 'Head back and find the next frog' : 'Carry it to the pond', 2.4); }
  if (e.type === 'pickup') { snd.carry = true; if (game.state !== 'flip') say(`${FROGS[e.id].name} is aboard. Carry it to the pond`, 2.8); }
  if (e.type === 'deliver' || e.type === 'drop') snd.carry = false;
  if (e.type === 'drop') say(`${FROGS[e.id].name} hopped off. Pick it up again`, 3);
  if (e.type === 'eat' && e.kind !== 'fly') say({ beetle: 'Beetle: blocks one hit', firefly: 'Firefly: traffic slows down', dragonfly: 'Dragonfly: nothing can hurt you' }[e.kind], 2.4);
  if (e.type === 'heal') say('Heart restored', 1.6);
  if (e.type === 'heronwarn') say('Heron overhead. Move', 2.6);
  if (e.type === 'hurt' && navigator.vibrate) { try { navigator.vibrate(60); } catch { } $('flash').animate([{ opacity: 0.55 }, { opacity: 0 }], 380); }
  if (e.type === 'over') setTimeout(() => mode === 'play' && end(false), 500);
  if (e.type === 'won') setTimeout(() => mode === 'play' && end(true), 2400);
}
function tick(dt) {
  if (mode === 'play') {
    acc += dt; const H = 1 / 120; while (acc >= H) { game.step(H); acc -= H; }
    for (const e of game.drain()) handle(e);
    snd.slow = game.slow > 0;
    const near = game.bugs.some(b => (b.c === game.p.c && Math.abs(b.r - game.p.r) <= 3) || (b.r === game.p.r && Math.abs(b.c - game.p.c) <= 3));
    if (near && game.time > 4) say('Press the tongue button to grab bugs', 3.5, 'tongue');
    croakT -= dt; const t = target(); if (croakT < 0 && t && t.id != null) { croakT = 3.4; const d = Math.abs(t.r - game.p.r); snd.croak((t.c - game.p.c) * game.face / 5, 1.3 - t.id * 0.2, Math.max(0.08, 0.4 - d * 0.025)); }
    if (hintT > 0 && (hintT -= dt) <= 0) $('hint').classList.remove('on');
    hud();
  }
  if (mode === 'title') game.moveTraffic(dt);
  view.draw(dt);
}
function loop(now) {
  if (window.__stop) return; requestAnimationFrame(loop);
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now; if (dt < 0.05) view.perf(dt * 1000); else if (mode === 'play') view.perf(50); gamepad(); tick(dt);
}
addEventListener('resize', () => view.resize());
load(); view.zoom = 0.62; show('title');
window.__hb = { get game() { return game; }, view, tick, load(s) { seed = s; load(); }, play, end, pause };
requestAnimationFrame(loop);
