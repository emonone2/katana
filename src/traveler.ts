import { katana, trail } from './sword'
import { breeze } from './wind'
import * as T from 'three'
import {
  PI,
  V,
  group,
  mesh,
  box,
  oval,
  line,
  branch,
  cylinder,
  profile,
  cloth,
  mat,
  batch,
  shade,
  ink,
  rope,
  timber,
  gold,
  rand,
  cos,
  sin,
  lerp,
  clamp,
  damp,
} from './art'

const navy = cloth(0x495577),
  blue = cloth(0x626c88),
  trim = cloth(0x363447),
  sash = cloth(0xef3529)
const wrappings = cloth(0xb09671),
  cream = cloth(0xffedc5),
  skin = mat(0xb4724d)
function joint(parent: T.Object3D, x: number, y: number, z: number) {
  const b = new T.Bone()
  b.position.set(x, y, z)
  parent.add(b)
  return b
}
function kasa(head: T.Bone) {
  const hat = group(head, 0, 0.173, 0)
  const straw = cloth(0xffcc78)
  const radius = 0.52
  profile(
    hat,
    straw,
    [
      [0, -0.015],
      [radius, -0.015],
      [radius, 0.004],
      [0.43, 0.03],
      [0.21, 0.119],
      [0.056, 0.203],
      [0, 0.22],
    ],
    64,
  )
  profile(
    hat,
    ink,
    [
      [0, -0.032],
      [0.507, -0.032],
      [0.525, -0.014],
      [0.525, 0.003],
      [0.509, 0.003],
      [0.5, -0.014],
    ],
    64,
  )
  for (let i = 0; i < 116; i++) {
    const a = (i * PI) / 58
    const pt = (r: number, y: number) => V(sin(a) * r, y, cos(a) * r)
    line(
      hat,
      i % 4 === 0 ? timber : rope,
      [pt(0.038, 0.218), pt(0.21, 0.125), pt(0.425, 0.034), pt(0.509, 0.007)],
      rand(0.001, 0.004),
      3,
    )
  }
  for (let i = 1; i < 8; i++) {
    const r = 0.45 - 0.052 * i
    const hoop = mesh(hat, new T.TorusGeometry(r, 0.0035, 4, 56), rope, 0, 0.029 + (0.43 - r) * 0.42, 0)
    hoop.rotation.x = PI / 2
  }
  cylinder(hat, timber, 0, 0.212, 0, 0.047, 0.068, 0.045)
  batch(hat)
  hat.rotation.x = -0.053
}
function robe(root: T.Group, hips: T.Bone, thighs: T.Bone[], fabricColor: T.MeshStandardMaterial) {
  const geometry = new T.BufferGeometry()
  const vertices: number[] = [],
    indices: number[] = [],
    weights: number[] = [],
    uv: number[] = [],
    skinIndex: number[] = []
  const seg = 72
  for (let row = 0; row <= 7; row++) {
    const v = row / 7
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * 2 * PI
      const r = 0.197 + 0.139 * v + (0.014 + 0.014 * v) * sin(a * 14)
      const x = sin(a) * r,
        z = cos(a) * r * (0.74 + 0.17 * v)
      vertices.push(
        x,
        0.954 - v * (0.61 + cos(a) * 0.092) + sin(a * 7) * v * 0.02 + rand(-0.04, 0.04) * v ** 9,
        z,
      )
      uv.push(i / seg, v)
      const amount = v * 0.88
      const right = clamp(x / 0.134 + 0.5, 0, 1)
      weights.push(1 - amount, amount * (1 - right), amount * right, 0)
      skinIndex.push(0, 1, 2, 0)
      const p = row * (seg + 1) + i
      if (row && i < seg && i !== seg / 2 && i !== 0)
        indices.push(p, p + 1, p - seg - 1, p - seg - 1, p + 1, p - seg)
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(skinIndex, 4))
  geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const fabric = fabricColor.clone()
  fabric.side = T.DoubleSide
  const coat = new T.SkinnedMesh(geometry, fabric)
  root.add(coat)
  root.updateMatrixWorld()
  coat.bind(new T.Skeleton([hips, ...thighs]))
  coat.castShadow = coat.receiveShadow = true
  coat.frustumCulled = false
}

export type Posture = {
  speed: number
  vertical: number
  ground: boolean
  hang: boolean
  pull: number
  duck: boolean
  balance: boolean
  land: number
}
const uniform = cloth(0x1a1a24),
  charcoal = cloth(0x262934),
  mask = cloth(0x11131a)
export function traveler(scene: T.Scene, guard = false) {
  const coatColor = guard ? charcoal : blue
  const tunic = guard ? uniform : navy
  const root = group(scene)
  const hips = joint(root, 0, 0.905, 0),
    chest = joint(hips, 0, 0.11, 0),
    head = joint(chest, 0, 0.435, 0)
  const body = group(chest)
  profile(body, tunic, [
    [0, -0.08],
    [0.186, -0.08],
    [0.199, 0.037],
    [0.239, 0.25],
    [0.25, 0.338],
    [0.109, 0.435],
    [0, 0.456],
  ]).scale.z = 0.72
  for (let j = 0; j < 3; j++)
    oval(body, j === 2 ? trim : coatColor, 0, 0.37 + j * 0.037, 0, 0.195 - j * 0.01, 0.072, 0.169 - j * 0.009)
  for (const d of [-1, 1])
    box(body, coatColor, 0.086 * d, 0.25, -0.138, 0.061, 0.34, 0.034).rotation.z = d * -0.6
  const crest = mesh(body, new T.TorusGeometry(0.061, 0.006, 5, 24), cream, 0, 0.254, 0.182)
  crest.scale.y = 0.93
  for (const j of [-1, 0, 1])
    oval(body, cream, j * 0.021, 0.25, 0.184, 0.009, 0.032, 0.005).rotation.z = -j * 0.51
  batch(body)
  oval(head, skin, 0, 0.065, -0.014, 0.116, 0.152, 0.113)
  oval(head, ink, 0, 0.096, 0.021, 0.129, 0.162, 0.129)
  oval(head, trim, 0, 0.024, -0.072, 0.12, 0.069, 0.082)
  for (const d of [-1, 1])
    line(head, ink, [V(d * 0.126, 0.178, -0.04), V(d * 0.103, 0.037, -0.084), V(0, -0.066, -0.096)], 0.008)
  if (guard) {
    const hood = group(head)
    oval(hood, uniform, 0, 0.11, 0.024, 0.161, 0.196, 0.165)
    oval(hood, mask, 0, 0.018, -0.073, 0.134, 0.103, 0.109)
    for (const d of [-1, 1]) {
      oval(hood, mask, 0.114 * d, 0.013, -0.025, 0.055, 0.154, 0.109)
      oval(hood, gold, 0.048 * d, 0.098, -0.14, 0.032, 0.009, 0.012).rotation.z = d * 0.21
    }
    oval(hood, charcoal, 0, 0.158, -0.075, 0.163, 0.049, 0.103)
    batch(hood)
  } else kasa(head)
  const belt = group(hips)
  for (let i = 0; i < 6; i++) {
    const band = cylinder(
      belt,
      i === 5 ? gold : i === 2 ? trim : sash,
      0,
      0.01 + i * 0.032,
      0,
      0.219,
      0.221,
      0.046,
      24,
    )
    band.scale.z = 0.81
    band.rotation.z = 0.044 * sin(i * 2.5)
  }
  oval(belt, sash, -0.045, 0.077, 0.181, 0.102, 0.057, 0.038)
  batch(belt)
  const gourd = joint(hips, 0.238, 0.108, 0.106)
  branch(gourd, rope, V(), V(0.048, -0.103, 0.022), 0.01)
  oval(gourd, gold, 0.05, -0.162, 0.04, 0.061, 0.082, 0.059)
  oval(gourd, gold, 0.05, -0.286, 0.04, 0.089, 0.096, 0.085)
  cylinder(gourd, sash, 0.05, -0.216, 0.04, 0.067, 0.067, 0.024)

  gourd.visible = !guard
  const limbs = [-1, 1].map((dir) => {
    const thigh = joint(hips, dir * 0.105, 0, 0)
    const knee = joint(thigh, 0, -0.409, 0),
      foot = joint(knee, 0, -0.406, 0)
    const shoulder = joint(chest, dir * 0.217, 0.308, 0),
      elbow = joint(shoulder, 0, -0.319, 0)
    const hand = joint(elbow, 0, -0.284, 0)
    cylinder(thigh, trim, 0, -0.197, 0, 0.12, 0.111, 0.43)
    const leg = group(knee)
    cylinder(leg, trim, 0, -0.185, 0, 0.097, 0.051, 0.424)
    for (let j = 0; j < 8; j++)
      cylinder(
        leg,
        j % 3 === 0 ? navy : wrappings,
        0,
        -0.148 - j * 0.031,
        0,
        0.088 - 0.004 * j,
        0.083 - 0.004 * j,
        0.023,
      ).rotation.z = 0.13 * dir
    batch(leg)
    const sandal = group(foot)
    oval(sandal, ink, 0, -0.061, -0.044, 0.075, 0.033, 0.157)
    oval(sandal, trim, 0, -0.018, -0.058, 0.072, 0.051, 0.142)
    box(sandal, rope, 0, 0.015, -0.115, 0.141, 0.02, 0.043)
    batch(sandal)
    const arm = group(shoulder)
    oval(arm, tunic, 0, -0.15, 0, 0.116, 0.259, 0.137)
    profile(
      arm,
      coatColor,
      [
        [0, -0.411],
        [0.139, -0.396],
        [0.126, -0.244],
        [0.091, 0.011],
        [0, 0.048],
      ],
      16,
    ).scale.z = 1.14
    cylinder(arm, trim, 0, -0.385, 0, 0.142, 0.143, 0.038).scale.z = 1.14
    batch(arm)
    cylinder(elbow, trim, 0, -0.163, 0, 0.071, 0.046, 0.256)
    for (let i = 0; i < 3; i++)
      cylinder(elbow, i === 1 ? gold : timber, 0, -0.24 + i * 0.039, 0, 0.06, 0.061, 0.034)
    oval(hand, skin, 0, -0.028, 0, 0.05, 0.071, 0.052)
    oval(hand, skin, -0.038 * dir, -0.006, -0.02, 0.025, 0.042, 0.026)
    return { thigh, knee, foot, shoulder, elbow, hand, dir }
  })
  robe(
    root,
    hips,
    limbs.map((l) => l.thigh),
    coatColor,
  )
  const right = limbs[1]
  const sword = katana(hips, right.hand, cream)
  const updateTrail = trail(scene, sword)
  const scarfGeo = new T.PlaneGeometry(0.146, 1.08, 5, 22)
  const scarfMat = (guard ? sash : cream).clone()
  scarfMat.side = T.DoubleSide
  const scarf = mesh(chest, scarfGeo, scarfMat, -0.13, 0.41, 0.126)
  if (guard) scarf.scale.set(0.81, 0.55, 0.9)
  scarf.frustumCulled = false
  const shadow = shade(scene, 0, 0, 0, 0.98, 0.68, 0.82)
  let stride = 0,
    swing = 0,
    air = 0,
    hanging = 0,
    crouch = 0,
    speed = 0
  let lean = 0,
    twist = 0
  function impact(from: T.Vector3, force: number) {
    const local = from.clone().applyQuaternion(root.quaternion.clone().invert())
    lean = -local.x * force * 0.52
    twist = local.z * force * 0.24
  }
  let reach = 0
  const contact = V()
  function update(t: number, dt: number, state: Posture, block = false, recoil = 0) {
    const { pull, ground } = state
    speed = damp(speed, state.speed, 16, dt)
    swing = damp(swing, Math.min(1, speed / 2.5), 17, dt)
    air = damp(air, ground ? 0 : 1, 14, dt)
    hanging = damp(hanging, state.hang ? 1 - pull : 0, 16, dt)
    crouch = damp(crouch, state.duck ? 1 : 0, 13, dt)
    const pace = clamp(speed / 6.46, 0, 1)
    const last = stride
    stride += (dt * speed * PI) / lerp(0.87, 1.34, pace)
    const effort = sin(pull * PI)
    const bend = state.land * 0.23 + crouch * 0.23 + effort * 0.196
    hips.position.y = 0.904 - bend + 0.008 * sin(t * 2.2) - swing * (0.024 + 0.035 * cos(2 * stride))
    chest.rotation.x = -pace * 0.233 - 0.39 * bend - 0.21 * effort + 0.13 * hanging
    chest.rotation.y = sin(stride) * swing * 0.13
    head.rotation.x = -chest.rotation.x * 0.59 - 0.038 + 0.045 * sin(t * 2)
    gourd.rotation.x = 0.26 * sin(stride + 0.44) * swing + 0.079 * sin(t * 1.6)
    const wind = breeze.value * cos(root.rotation.y)
    const slash = sword.swing.active ? sin(PI * sword.swing.phase) : 0
    head.rotation.z = damp(head.rotation.z, -wind * 0.044 + state.land * 0.08 + slash * 0.06, 9, dt)
    const jog = swing * (1 - air)
    for (const { thigh, knee, foot, shoulder, elbow, dir } of limbs) {
      const wave = cos(stride) * dir
      const lift = Math.max(0, sin(stride) * -dir)
      const flex = 0.11 + lift * jog * 1.03 + 2.77 * bend
      const vault = air * (dir === 1 ? 1.08 : 0.18) + effort * 0.84
      thigh.rotation.x = wave * jog * (0.53 + 0.25 * pace) + flex * 0.5 + vault
      knee.rotation.x = -flex - (dir === 1 ? 1.22 : 0.85) * air
      foot.rotation.x = -(thigh.rotation.x + knee.rotation.x) * 0.86 + air * 0.3
      shoulder.rotation.x =
        -wave * jog * (0.36 + 0.39 * pace) + 0.041 * sin(t * 2 + dir) + hanging * 2.74 + effort * 0.83
      shoulder.rotation.z =
        dir * (0.171 + 0.4 * air + 0.12 * jog + (state.balance ? 0.82 : 0)) * (1 - hanging * 0.85)
      elbow.rotation.x = 0.24 + 0.51 * pace + 0.36 * air + 0.05 * cos(t * 2.2)
      // Brace the soles and keep the reach stable through the shimmy.
      shoulder.rotation.x = lerp(shoulder.rotation.x, 2.46, hanging)
      elbow.rotation.x = lerp(elbow.rotation.x, 0.41, hanging)
      thigh.rotation.x = lerp(thigh.rotation.x, 1.13 + dir * 0.14, hanging)
      knee.rotation.x = lerp(knee.rotation.x, -1.31, hanging)
      foot.rotation.x = lerp(foot.rotation.x, 0.42, hanging)
    }
    if (reach > 0) {
      reach = Math.max(0, reach - dt * 2.7)
      right.shoulder.rotation.x += 1.34 * sin(reach * PI)
    }
    chest.rotation.z = lean
    chest.rotation.y += twist
    lean = damp(lean, 0, 10, dt)
    twist = damp(twist, 0, 8, dt)
    chest.rotation.x += 0.61 * recoil
    head.rotation.x += 0.25 * recoil
    sword.pose(root, chest, right.shoulder, right.elbow, block)
    updateTrail()
    const p = scarfGeo.attributes.position
    for (let j = 0; j <= 22; j++)
      for (let i = 0; i <= 5; i++) {
        const u = i / 5,
          v = j / 22
        const x = (u - 0.5) * 0.16 - v * (0.16 + 0.15 * sin(t * 2 - v * 3.7) + pace * 0.33)
        const y = -v * (1.11 - 0.57 * pace) + v * v * 0.055 * sin(t * 4.2 - v * 8 + u)
        const z =
          0.057 + v * (0.38 + pace * 0.68) + 0.038 * cos(u * 8 + v * 5) + 0.071 * v * sin(t * 3.8 - v * 8)
        p.setXYZ(
          j * 6 + i,
          x + v * v * (wind * 0.24 + slash * 0.32),
          y + v * v * (clamp(-state.vertical * 0.04, -0.22, 0.56) + state.land * 0.28 + slash * 0.18),
          z,
        )
      }
    p.needsUpdate = true
    scarfGeo.computeVertexNormals()
    const landed = ground && speed > 0.5 && Math.floor((stride + 0.9) / PI) !== Math.floor((last + 0.9) / PI)
    if (landed) limbs[Math.floor((stride + 0.9) / PI) % 2 ? 0 : 1].foot.getWorldPosition(contact)
    return landed
  }
  return {
    root,
    shadow,
    update,
    sword,
    contact,
    impact,
    resetPose() {
      lean = twist = reach = 0
      updateTrail()
    },
    reach() {
      reach = 1
    },
  }
}
