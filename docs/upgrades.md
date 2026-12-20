# Katana upgrade checklist

The baseline was commit `72c2efd`. Its full Chromium route passed before editing. The plan was to keep the seven checkpoints, three bell strikes, assets, fixed 60 Hz Rapier controller, shared rig and offline build. Work proceeded through rendering, environmental animation, combat, traversal, interaction and audio, then camera and release checks. The same browser route ran between phases.

## Checks

Run `npm ci`, `npm run build`, then `CHROMIUM_PATH=/usr/bin/chromium npm test` on a machine with system Chromium, or follow the Playwright setup in the README. With `CAPTURE=katana` the test also writes PNGs for visual review. The browser simulation advances physics directly, including the whole ascent. Individual cases also position the capsule at a feature to isolate its behavior.

“Verified” means a focused assertion passed for the behavior in the last column. “Tested” means the system ran during a route or render check. These labels cover the listed checks only.

| Feature | Status | Evidence and scope |
| --- | --- | --- |
| 01 Fog and sunlight | Tested | Compared the original bridge framing with Low and Medium captures. Medium through Ultra sample the directional shadow map through slices of air. |
| 02 Weather | Verified | Automatic storm, lighter showers, mist density and night rain. The High river and Ultra night captures exercise wet surfaces. |
| 03 Wind and clothing | Tested | Wind deforms vegetation, gate cords and paper, changes rain direction and moves the hat and scarf on the existing rig. Checked shader compilation and rendered poses. |
| 04 Shadows and reflections | Tested | Captured four quality tiers, including the High river and Ultra point shadows. Sun shadows snap to texels in one local map, with contact decals and material occlusion. |
| 05 Sword combos | Verified | Light chains defeat a guard. Directional heavy windup, commitment and crate contact passed. |
| 06 Stealth | Verified | Quiet rear approach, investigation of sound, concealment behind a crate and post, reacquisition and search after losing sight. |
| 07 Group combat | Verified | Both summit roles attacked in a guarded encounter without simultaneous attacks. |
| 08 Bridge | Verified | Loaded deck and collider agreed, unloaded plank rebounded, and the route crossed the bridge. A pinned spring chain drives 45 plank colliders and the batched ropes. |
| 09 Breakable objects | Verified | Heavy strike, sprint collision, disabled collider and new journey reset. The 36 pooled splinters bounce off floors. |
| 10 Raft | Verified | Weight steering, bank limits and arrival with a passenger. Four wave samples drive the bound logs. |
| 11 Camera | Tested | Inspected bridge, shrine, altar, river and summit captures. Orbit collision uses local space for rotating panels. |
| 12 Leaves and blossoms | Tested | Captured instanced leaves and petals. The bounded pool settles, lifts near the player and recycles around the route. |
| 13 Wildlife | Tested | The bell assertion checks a single flock alarm. Day and night runs also exercise butterflies and fireflies. |
| 14 Day and night | Verified | Checked clear dawn, night and wraparound at 288 seconds. |
| 15 Materials | Tested | Inspected wet paving, wood, character and metal under different light settings. Normal and surface maps derive from the original painted textures. |
| 16 Parry | Verified | Timed guard interrupted a real attack and enabled one 78-damage counter. Sustained guard also passed. |
| 17 Parkour | Verified | Grab, shimmy, drop, pull-ups and platform jumps on the original route. Hands and feet use blended joint angles. |
| 18 Surfaces | Verified | Sand and snow contacts created tracks and expired marks returned to the pool. Mud uses the same contact path. |
| 19 Hit response | Verified | Stagger, health loss, knockout and checkpoint protection. Directional lean and recovery also run on the animated rigs. |
| 20 Hidden temple | Verified | Solved the lantern puzzle, walked through the door, received the blessing and reset the journey. |
| 21 Lanterns and doors | Verified | First lamp alone kept the door locked. Two moved the chamber colliders. The unlocked main gate closed, blocked movement and reopened. |
| 22 River | Verified | Landed on a stepping stone, rode the raft and recovered from water entry. The current carries the player briefly before respawn. |
| 23 Ambience | Verified | Waterfall and rain layers activated in Web Audio. Weather, time and listener orientation drive spatial synthesis. |
| 24 Sword audio | Verified | A missed heavy attack produced exactly one swing event after windup and no hit event. |

## Release checks and limits

The type check, Vite single-file build and Chromium route passed. Touch emulation exercised Heavy, pause, weather, lighting, viewport rotation and resume on a locally served production bundle. No new runtime dependencies, external models, recordings or texture downloads are needed.

The test environment used software WebGL. It cannot establish 60 FPS on target GPUs, physical mobile performance, speaker balance or freedom from clipping at every orbit angle. Audio checks observe events and nodes. The local browser policy blocked direct file URLs, so use a local HTTP server for the tested launch path.
