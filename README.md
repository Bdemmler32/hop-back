# Hop Back

A 3D frog-crossing game prototype. Find the missing frogs and carry each one to the pond. The camera turns 180° after every rescue, and again when you pick up the next frog.

This version has one Suburbs level with procedurally generated layouts.

## Play

Open `index.html` in a browser. It is one self-contained file and works offline. GitHub Pages can serve it straight from the root of `main`.

| | Touch | Keyboard | Controller |
|---|---|---|---|
| Hop | Swipe, or tap for forward | Arrows or WASD | D-pad or left stick |
| Tongue | Round button | Space or E | A or X |
| Pause | Pause button | Esc or P | Start |

## Build

```
npm install
npm run build    # writes index.html
npm test         # a bot plays 60 generated levels
npm run shots    # screenshots to /tmp (run `npx playwright install chromium` first)
```

## Code

- `src/sim.js`: game rules and level generator. Tuning values are in `TUNE` at the top.
- `src/view.js`: three.js scene, camera and flip
- `src/models.js`: all models, built from primitives
- `src/audio.js`: generated music and sound effects
- `src/main.js`: input, HUD, screens and saves
- `src/template.html`: page markup and styles

Built with three.js (MIT) and the Grandstander font (SIL OFL).
