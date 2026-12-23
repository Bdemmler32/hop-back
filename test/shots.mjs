import { chromium } from 'playwright';
const b = await chromium.launch({ ...(process.env.CH ? { executablePath: process.env.CH } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const only = process.argv[2];
const errs = [];
async function page(w, h) { const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true }); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); await p.addInitScript(() => { window.__stop = false; }); await p.goto(new URL('../index.html', import.meta.url).href); await p.evaluate(() => { window.__stop = true; }); return p; }
const shot = (p, n) => p.screenshot({ path: `/tmp/${n}.png` });
const run = (p, s) => p.evaluate(s => { const n = Math.round(s / .05); for (let i = 0; i < n; i++) __hb.tick(.05); }, s);
const p = await page(412, 892);
await run(p, .3); await shot(p, 'title');
await p.click('#go'); await run(p, .5); await shot(p, 'start');
// real swipe and tap through the DOM
const r0 = await p.evaluate(() => __hb.game.p.r); await p.mouse.click(200, 500); await run(p, .3);
await p.mouse.move(200, 500); await p.mouse.down(); await p.mouse.move(250, 500); await p.mouse.up(); await run(p, .3);
console.log('tap/swipe', r0, await p.evaluate(() => [__hb.game.p.c, __hb.game.p.r]));
const put = (p, c, r) => p.evaluate(([c, r]) => { const g = __hb.game; Object.assign(g.p, { c, r, x: c, r2: r, hop: null }); g.last = { c, r }; g.heron.idle = 0; g.grace = .01; }, [c, r]);
await p.evaluate(() => { const g = __hb.game, f = g.frogs[0]; const d = g.L.rows[f.r].props[f.c - 1] ? 1 : -1; Object.assign(g.p, { c: f.c + d, r: f.r, x: f.c + d, r2: f.r }); g.last = { c: f.c, r: f.r }; });
await run(p, .5); await shot(p, 'near');
await p.evaluate(() => { const g = __hb.game; g.input(Math.sign(g.frogs[0].c - g.p.c), 0); }); await run(p, .5); await shot(p, 'carry');
await p.evaluate(() => { const g = __hb.game; Object.assign(g.p, { c: 0, r: g.L.N - 2, x: 0, r2: g.L.N - 2 }); g.L.rows[g.L.N-2].props = {}; g.input(0, 1); });
await run(p, .7); await shot(p, 'flipmid'); await run(p, 1); await shot(p, 'back');
console.log('face', await p.evaluate(() => [__hb.game.face, __hb.game.wave, __hb.game.state]));
await p.evaluate(() => { const g = __hb.game; g.eat({ kind: 'dragonfly' }); g.eat({ kind: 'firefly' }); g.eat({ kind: 'beetle' }); const b = g.bugs[0]; g.bugs = [b]; b.kind='fly'; b.c = g.p.c; b.r = g.p.r - 2; g.lick(); }); await run(p, .1); await shot(p, 'tongue');
await run(p, .4); await p.evaluate(() => { const g = __hb.game; g.dragon = 0; g.shield = false; g.heron.active = true; g.heron.t = 2; }); await run(p, .3); await shot(p, 'heron');
await p.evaluate(() => { const g = __hb.game; g.state = 'won'; g.rescued = 3; __hb.end(true); }); await run(p, .1); await shot(p, 'end');
const q = await page(892, 412); await q.click('#go'); await run(q, .5); await shot(q, 'land');
console.log('draw', await q.evaluate(() => __hb.view.r.info.render), 'errors', errs);
await b.close();
