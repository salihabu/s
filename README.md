# 🦢🥀

An interactive WebGL 2 bouquet drawn entirely by code: every petal, fold, ribbon and wing is a parametric surface
evaluated on the GPU and shown as faceted diamond beads. The panel below the scene shows the real source files.

## Run
- Built copy, no install (needs Node 18+): `node tools/serve.mjs`, or double-click `start.cmd` on Windows. It prints the address for phones on the same Wi-Fi.
- Development: `npm ci`, then `npm run dev`. Production build: `npm run build`.

## Touch
Drag to turn, pinch or wheel to zoom, tap a flower, the butterfly or the background, double-tap to replay.
Panel icons: follow the scene, copy the file, expand, hide.

## Checks
`npm test` compares the panel with `src/` byte by byte. `node tests/devices.mjs [chrome|msedge|webkit]` checks sizes and touch.
`node tests/bench.mjs` and `node tests/live.mjs` measure speed. Add `?quality=low|medium|high|ultra` to force a tier.
Run `npm run build` first; WebKit needs `npx playwright-core install webkit`.

## Publish
Push to `main` in a GitHub repository and choose *Settings > Pages > Source: GitHub Actions*. The workflow builds and deploys.
