# Inkbound · A Mountain Pilgrimage

A third-person ink-wash platformer. Ascend the mountain, open the gate, ride the suspended platforms and raft, then ring the bell in the snow. The course has seven automatic checkpoints. Progress lasts for the open tab.

## Running the game

Use Node.js 22.12+ or Node 24 and a modern browser with WebGL 2. From the repository root run `npm ci`, then `npm run dev`. Open the URL Vite prints. No API keys or backend are needed.

`npm run build` runs the TypeScript check and produces a self-contained `dist/index.html`. Open that file directly or run `npm run preview`. Assets, fonts, the physics engine and synthesized audio work offline. After authenticating with GitHub, maintainers can publish the build to the `gh-pages` branch with `npm run deploy`. GitHub Pages should serve the root of that branch.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | W A S D | Left stick |
| Look | Drag the view | Drag the view |
| Zoom / center | Wheel / R or double-click | Double tap to center |
| Run | Hold Shift | Hold the running figure |
| Jump | Space | Up arrow |
| Climb | Jump toward a lip and keep holding W | Jump and push the stick forward |
| Shimmy / drop | A or D / S | Stick sideways / back |
| Crouch | C | — |
| Ring bell | E when prompted | Ring |
| Pause | Esc or pause icon | Pause icon |

The first keypress or tap activates sound. The pause menu includes sound, four graphics levels, checkpoint recovery and restart. A desktop GPU is recommended for High and Ultra.

## Crossing the valley

The path starts beyond the bridge. Jump near the edge of the upper steps. Hold forward to finish a climb, or release it to hang. Follow the ink to the first bell. The second bell brings the suspended decks into position. Board one, stop near the center and wait for it to travel. Walk to its leading edge before jumping to the next deck. Cross the river the same way and climb the snow shelves to the final bell.

## Project

React renders the interface. Three.js draws the rigged traveler and a procedural course. Rapier resolves the capsule movement in fixed steps. Web Audio creates the score, tones and environmental sound. The reference breakdown and asset inventory are in [REFERENCE.md](REFERENCE.md). Bundled dependency notices are in [THIRD-PARTY.txt](THIRD-PARTY.txt).
