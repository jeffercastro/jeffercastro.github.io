# Steven Castro — QA AI Engineer · 3D Interactive Portfolio

Interactive 3D WebGL portfolio built with **Three.js + TypeScript + Vite**, inspired by retro cyberpunk arcades and tailored for **QA Automation, AI Quality Engineering, and Game QA**.

🌐 **Live Site:** https://jeffercastro.github.io/

## Highlights
- **100% Procedural 3D Diorama** with custom GLSL shaders (Hologram Fresnel + glitch, CRT scanlines, rising steam, GPU neon rain, wet reflective puddles).
- **Performance Engineered:** Static geometry batching (`mergeGeometries`), 12-hitbox raycasting, staggered live canvas screen updates, lazy-loaded postprocessing, real-time QA telemetry (`FPS`, `DRAW`, `TRIS`), and auto-adaptive `HIGH / ECO` quality mode.
- **Bilingual (`ES / EN`)** live switcher, **3 neon color themes** (`CYBER / SYNTH / MATRIX`), **5 hidden 3D glitch-bugs** mini-hunt, **2D Quick-Read mode**, and direct links to live QA/AI GitHub repositories.

## Local Development
```bash
npm install
npm run dev
```

## Production Build
```bash
npm run build
```
