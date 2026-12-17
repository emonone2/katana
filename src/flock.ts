import * as T from 'three'
import { V, PI, batch, mesh, branch, oval, group, mat, rand, sin, cos, clamp, smoothstep } from './art'
import type { Soundscape } from './audio'

const feather = mat(0x171925)
const primary = mat(0x292936)
const eye = new T.MeshBasicMaterial({ color: 0xd4904c })
type State = 'rest' | 'idle' | 'alert' | 'takeoff' | 'flight' | 'landing'

function raven() {
  const root = new T.Group()
  const body = group(root)
  oval(body, feather, 0, 0.142, 0, 0.107, 0.121, 0.213).rotation.x = -0.28
  for (const side of [-1, 1]) {
    branch(body, feather, V(0.04 * side, 0, 0), V(0.037 * side, 0.105, 0.032), 0.012)
    branch(body, feather, V(0.04 * side, 0.006, 0), V(0.046 * side, 0.006, -0.063), 0.01)
  }
  batch(body)
  const head = group(root, 0, 0.247, -0.134)
  oval(head, feather, 0, 0.009, 0, 0.085, 0.085, 0.097)
  branch(head, feather, V(0, 0, -0.054), V(0, -0.026, -0.193), 0.045, 0.002)
  for (const side of [-1, 1]) oval(head, eye, 0.07 * side, 0.019, -0.047, 0.01, 0.009, 0.01)
  batch(head)
  const tail = group(root, 0, 0.117, 0.128)
  for (let j = -2; j <= 2; j++)
    oval(tail, feather, j * 0.021, 0, 0.097, 0.032, 0.015, 0.128).rotation.y = j * 0.118
  batch(tail)
  const wings = [-1, 1].map((side) => {
    const arm = group(root, side * 0.077, 0.188, -0.066)
    oval(arm, feather, 0.142 * side, 0, 0.02, 0.175, 0.048, 0.119)
    const wrist = group(arm, 0.238 * side, 0, 0)
    for (let i = 0; i < 8; i++) {
      const a = oval(
        wrist,
        i % 3 === 0 ? primary : feather,
        side * 0.115,
        0,
        i * 0.036 - 0.034,
        0.188 - 0.006 * i,
        0.012,
        0.036,
      )
      a.rotation.y = side * (0.07 - i * 0.073)
    }
    batch(wrist)
    return { arm, wrist, side }
  })
  return { root, head, tail, wings }
}

export function flock(scene: T.Scene, audio: Soundscape) {
  // Roosts use the same heights as the rail caps, rafters, ridge tiles and lanterns.
  const perches = [
    [-1.43, 1.544, -7.173],
    [1.43, 1.34, -5.507],
    [-1.43, 1.242, -3.84],
    [-2.3, 11.21, -24.85],
    [0.9, 11.17, -24.85],
    [3.78, 6.51, -22.89],
    [-2.3, 9, -43],
    [-4.9, 14.32, -72],
    [-3, 14.32, -72],
    [1.55, 15.64, -72],
    [0.42, 15.59, -72],
    [-3.72, 12.06, -65],
    [3.72, 12.06, -65],
    [3.67, 12.88, -70],
    [-2.65, 12.06, -78],
    [1.92, 12.88, -79],
    [-2, 17.98, -79],
    [2.6, 17.98, -79],
    [0.6, 17.98, -79],
    [-1.3, 17.98, -109],
    [3.62, 10, -113],
    [-1.8, 14.86, -110],
    [2, 19.26, -157],
    [-2, 19.26, -157],
    [0.28, 20.08, -159],
    [1.93, 23.39, -153],
    [-2.3, 23.4, -153],
    [-3, 17.2, -160],
  ]
  const birds = perches.map(([x, y, z], i) => {
    const model = raven()
    const home = V(x, y, z)
    const lod = new T.LOD()
    lod.addLevel(model.root, 0)
    const far = oval(lod, feather, 0, 0.14, 0, 0.12, 0.15, 0.26)
    far.geometry = new T.IcosahedronGeometry(1)
    far.geometry.translate(0, 1, 0)
    far.position.y = 0
    lod.addLevel(far, 13)
    lod.addLevel(new T.Group(), 36)
    lod.position.copy(home)
    lod.rotation.y = rand(-PI, PI)
    scene.add(lod)
    return {
      ...model,
      lod,
      home,
      pos: lod.position,
      velocity: V(),
      direction: V(),
      phase: i * 1.5,
      age: 0,
      state: 'rest' as State,
      delay: 0,
      flap: 0,
    }
  })
  function set(b: (typeof birds)[number], state: State) {
    b.state = state
    b.age = 0
  }
  function alert(pos: T.Vector3, radius: number) {
    for (const [i, b] of birds.entries()) {
      if (b.pos.distanceTo(pos) > radius || !['rest', 'idle'].includes(b.state)) continue
      b.delay = rand(0.04, 0.42)
      const a = rand(0, 2 * PI)
      b.direction.set(sin(a), rand(0.31, 0.81), cos(a)).normalize()
      if (radius > 5 && i % 4 === 1) b.direction.set((pos.x - b.pos.x) * 0.18, 0.43, 1).normalize()
      set(b, 'alert')
    }
  }
  function update(t: number, dt: number, player: T.Vector3) {
    for (const b of birds) {
      const { lod, pos, velocity, home, phase } = b
      const distance = pos.distanceTo(player)
      b.age += dt
      if (b.state === 'rest' || b.state === 'idle') {
        if (distance > 36) continue
        b.head.rotation.y = sin(t * 2 + phase) * 0.78
        b.head.rotation.x = b.state === 'rest' ? 0.51 : 0.21 * cos(t * 4 + phase)
        if (b.age > 2.7 + sin(phase)) set(b, b.state === 'rest' ? 'idle' : 'rest')
        if (distance < 1.94) alert(player, 2.9)
      } else if (b.state === 'alert') {
        b.head.rotation.x = -0.42
        if (b.age > b.delay) {
          set(b, 'takeoff')
          velocity.copy(b.direction).multiplyScalar(2.4)
          velocity.y += 3.5
          if (Math.random() < 0.64) audio.at('caw', pos)
          audio.at('flap', pos)
        }
      } else if (b.state === 'landing') {
        const u = smoothstep(b.age, 0, 2.8)
        pos.lerpVectors(b.direction, home, u)
        pos.y += sin(u * PI) * 2.3
        lod.rotation.y = Math.atan2(b.direction.x - home.x, b.direction.z - home.z)
        if (u === 1) {
          set(b, 'idle')
          velocity.setScalar(0)
        }
      } else {
        if (b.state === 'takeoff' && b.age > 0.65) set(b, 'flight')
        const avoid = V(),
          center = V(),
          align = V()
        let n = 0
        for (const other of birds) {
          if (b === other || other.state !== 'flight') continue
          const d = other.pos.distanceToSquared(pos)
          if (d > 48) continue
          if (d < 3.24) avoid.addScaledVector(pos.clone().sub(other.pos), 1 / Math.max(0.04, d))
          center.add(other.pos)
          align.add(other.velocity)
          n++
        }
        const goal = b.direction.clone().multiplyScalar(6.4)
        goal.x += 1.7 * sin(t * 1.38 + phase)
        goal.y += b.state === 'takeoff' ? 3.5 : cos(t * 2 + phase) - 0.71
        if (n) {
          goal.addScaledVector(center.divideScalar(n).sub(pos), 0.17)
          goal.lerp(align.divideScalar(n), 0.23).addScaledVector(avoid, 2)
        }
        velocity.lerp(goal, dt * 2.56)
        pos.addScaledVector(velocity, dt)
        lod.rotation.y = Math.atan2(-velocity.x, -velocity.z)
        if (b.age > 5.2 + 0.58 * sin(phase)) {
          b.direction.copy(pos)
          set(b, 'landing')
        }
      }
      const open = b.state === 'flight' || b.state === 'takeoff' || b.state === 'landing'
      const f = b.state === 'takeoff' ? 36 : 23 + sin(phase) * 3
      const prev = b.flap
      b.flap = (b.flap + dt * f) % (PI * 2)
      if (open && b.flap < prev && distance < 11) audio.at('flap', pos)
      const flap = sin(b.flap) * (b.state === 'flight' ? clamp(0.66 + sin(t * 3 + phase), 0.11, 1) : 1)
      for (const { arm, wrist, side } of b.wings) {
        arm.rotation.y = open ? 0 : -side * 1.29
        arm.rotation.z = side * (open ? 0.21 + flap * 0.99 : -0.24)
        wrist.rotation.y = open ? 0 : -side * 2.73
        wrist.rotation.z = open ? -side * (0.41 + 0.31 * cos(b.flap)) : 0
      }
      b.tail.rotation.x = open ? flap * 0.22 : 0.34 + 0.08 * cos(t + phase)
    }
  }
  return { alert, update }
}
