# Inkbound · A Mountain Pilgrimage

[Play Inkbound on GitHub Pages](https://emonone2.github.io/japaness-game/)

A third-person ink-wash platformer. Ascend the mountain, open the gate, ride the suspended platforms and raft, then ring the bell in the snow. The course has seven automatic checkpoints. Progress lasts for the open tab.

![Cloud Gate and the waterfall](docs/desktop.jpg)

| Night rain | Bell Courtyard | Ink River |
| --- | --- | --- |
| ![Rain over the lit bridge](docs/ultra.jpg) | ![Ravens taking off at the gate](docs/struck.jpg) | ![The log raft halfway across](docs/mirror.jpg) |

## Running the game

Use Node.js 22.12+ or Node 24 and a modern browser with WebGL 2. From the repository root run `npm ci`, then `npm run dev`. Open the URL Vite prints. No API keys or backend are needed.

`npm run build` runs the TypeScript check and produces a self-contained `dist/index.html`. Run `npm run preview` to serve that file locally. Browsers that permit local HTML can open it directly. Assets, fonts, the physics engine and synthesized audio work offline. After authenticating with GitHub, maintainers can publish the build to the `gh-pages` branch with `npm run deploy`. GitHub Pages should serve the root of that branch.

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
| Sword attack | F, tap again for a combo | Sword button |
| Guard | Hold Q | Hold shield |
| Ring bell | E when prompted or hit it with the blade | Ring or sword |
| Steer raft | Walk left or right on the deck | Stick left or right |
| Pause | Esc or pause icon | Pause icon |

The first keypress or tap activates sound. Pause and select Settings for volume, graphics, dawn/dusk/night lighting and automatic/clear/rain weather. Rain eases off at the snow line. For lower-power devices, start with Low or Medium. High adds heat shimmer, environment lighting and live reflections near the raft on compatible WebGL 2 hardware. Ultra also enables shadows near the closest fire.

## Crossing the valley

The path starts beyond the bridge. Jump near the edge of the upper steps. Hold forward to finish a climb, or release it to hang. Follow the ink to the first bell. The second bell brings the suspended decks into position. Board one, stop near the center and wait for it to travel. Walk to its leading edge before jumping to the next deck. The raft starts on boarding and responds to weight near its edges. Jump to shore and climb the snow shelves to the final bell.

Five sentinels patrol the journey. Guard a slash and follow with up to three cuts. The third can break a block. Falling or losing all health returns you to the current checkpoint with two seconds of protection. Three optional mountain seals each restore up to 35 health. Look for an old wooden walkway on the left of Broken Peaks. Pause to see your seal count.

## Verification

Run `npx playwright install chromium` once, then `npm test`. To use a system browser instead, set `CHROMIUM_PATH` to its executable path. The test starts a temporary local Vite server and drives the real fixed-step simulation in Chromium. It checks the route from Cloud Gate to the final strike, falls, water hazards, ledges, door collision, bell damping, the flock alarm, a side path, combat, raft steering, weather and audio triggers. Test instrumentation stays in the test server. Run `npm run build` separately to check types and bundle the release.

## Project

React renders the interface. Three.js draws the rigged traveler and a procedural course. Rapier resolves the capsule movement in fixed steps. Web Audio creates the score, tones and environmental sound. The reference breakdown and asset inventory are in [REFERENCE.md](REFERENCE.md). Bundled dependency notices are in [THIRD-PARTY.txt](THIRD-PARTY.txt).
