# Inkbound · Reference study

The supplied 97-second, 1024 × 576, 30 fps video was sampled at two-second intervals, with additional stills for the traveler, gate, ledges, bells, raft and snow. The separate archive exceeded the 32 MiB transfer limit. The cuts leave distances, timing between areas and some controls open to interpretation. The course below joins those shots into one original continuous ascent.

| Footage | Scene, staging and interaction |
| --- | --- |
| 0–14 s | Slatted bridge, a steep stair and a leap to a high vermilion gate. A pine hangs over an ink pool and birds break away. A low chase view keeps the brim below the horizon. |
| 14–26 s | The camera turns to show a shelf on a steep, dark-streaked rock wall. The traveler catches the lip, moves sideways and pulls up. |
| 26–44 s | High views over broken stone steps alternate with close ledge views. Use spaced slabs, a taller catch and a narrow crossing. |
| 44–55 s | A trail of ink leads across a stone court to a bronze bell on the right. The paired wooden doors open. |
| 55–83 s | Bells summon rope-slung platforms. Wide views show gaps, boarding and the relative movement of the platforms and cliffs. |
| 83–90 s | A bound-log raft crosses black water between pale rocks. |
| 90–97 s | Snow softens the edges of several shelves. Cold upward climbs, footprints and icicles replace the warm palette. The recording cuts off mid-ascent. |

## Art and movement

- Preserve the negative space of pale washes between dark vertical strokes. Use warm ivory daylight, a muted cool fill, a low red sun, dark cast shadows reaching right and forward toward the camera, and soft contact darkening at the feet. Separate mid-distance forms with mist. Near architecture carries the strongest vermilion.
- Model a broad ribbed kasa above a dark blue split robe, wrapped shins and sandals, an oxblood obi, a pale streaming cloth, sword and gourd. Blend stride, push-off, tuck, hang, pull, bent-knee recovery and rest on an articulated rig.
- Begin behind the traveler, then ease higher to read gaps. Shorten the orbit near obstacles. A suspended pose leaves the feet below the edge. Pull over the lip before resuming a stride.
- Use a fixed physics step with capsule sweeps, ground contact, slope limits, falling velocity and surface-relative motion for moving decks. Recover at the last safe checkpoint after a fall.

## Asset inventory

The panorama is a generated ink-wash painting. The remaining models, textures, effects and audio are authored procedurally. The video guides staging and palette. No original 3D meshes, animation clips or recorded soundtrack were supplied. The final summit and ending are an interpretation beyond the last cut.

## Expansion

The original seven checkpoints and three bell objectives remain in the same locations. The added shrine detour, six sentinels, three seals, weather, lighting options and combat extend the recorded journey.

- The traveler and sentinels share the same articulated rig. The equipped blade moves from scabbard to wrist. Two line segments sampled along its curve test Rapier colliders during the cutting phase. Each collider reacts once per swing. Bell angular velocity drives the visible pivot and the cylinder collider.
- Nearby ravens lift off with staggered timing. They steer using separation, alignment and cohesion before returning to their perches. Distant silhouettes and drifting leaves use instancing.
- The Ink River is the existing navigable water crossing. Four Gerstner components drive water displacement and supply four flotation samples for the bound logs. Damped vertical and angular springs approximate buoyancy, while Rapier checks bank clearance and passenger contact. The original forward trip is automatic. Lateral control comes from shifting weight.
- Surface shading uses a shoreline depth estimate, a refracted copy of the opaque scene, Fresnel highlights, foam and expanding contact rings. Higher settings also project a clipped mirror view when supported. Submerged details are viewed from above. Water entry briefly applies buoyancy and current before recovery.
- The game uses local occlusion maps, baked rock shading, contact decals and a moving sun shadow map. Three nearby fires share a pool of point lights. Sound comes from Web Audio synthesis with positional panners and distance-limited environmental layers. Performance depends on the browser, GPU, display size and quality tier.
