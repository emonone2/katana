import { suspension } from './suspension'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {
  V,
  group,
  box,
  branch,
  cylinder,
  batch,
  mesh,
  shade,
  line,
  mat,
  paint,
  stone,
  snow,
  rope,
  timber,
  ink,
  wood,
  strata,
  darkRock,
  lacquer,
  gold,
  PI,
  cos,
  sin,
  choose,
  rand,
  smoothstep,
  lerp,
} from './art'
import { crag, pine, torii, bell, lantern, verge } from './scenery'
import { fireSites, borders, paving } from './path'
import { cascades } from './waterfall'
import { ruins } from './shrine'
import { buoyancy, lashLogs } from './raft'
import { riverSurface } from './river'

export type Floor = { x: number; z: number; y: number; w: number; d: number; kind: string; body: R.Collider }
export const stages = [
  { name: 'Cloud Gate', x: 0, y: 0, s: 0 },
  { name: 'The High Ledges', x: 0, y: 4.45, s: 25 },
  { name: 'Broken Peaks', x: 1, y: 9, s: 41.6 },
  { name: 'Bell Courtyard', x: 0, y: 10, s: 65 },
  { name: 'Suspended Path', x: 0, y: 10, s: 77 },
  { name: 'The Ink River', x: 0, y: 10, s: 111 },
  { name: 'Snow Sanctuary', x: 0, y: 10, s: 132 },
]
export const bells = [V(3.24, 10, -70), V(2.22, 10, -79), V(0, 17.2, -159)]
export const inFloor = (f: Floor, p: T.Vector3, margin = 0) =>
  Math.abs(p.x - f.x) <= f.w * 0.5 + margin && Math.abs(p.z - f.z) <= f.d * 0.5 + margin

function inkPool(g: T.Object3D, x: number, y: number, z: number) {
  const map = paint(256, (c) => {
    c.fillStyle = '#130f16'
    c.beginPath()
    c.arc(128, 128, 85, 0, PI * 2)
    c.fill()
    for (let i = 0; i < 58; i++) {
      c.lineWidth = rand(0.5, 7)
      c.strokeStyle = i % 6 === 0 ? '#b5ab9399' : '#151218'
      c.beginPath()
      c.arc(rand(120, 136), rand(120, 136), rand(63, 115), i, i + rand(0.5, 4))
      c.stroke()
    }
  })
  const pool = mesh(
    g,
    new T.PlaneGeometry(4.6, 4.6),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    x,
    y + 0.016,
    z,
  )
  pool.rotation.x = -PI / 2
  return pool
}

export function buildCourse(scene: T.Scene, world: R.World) {
  const falls = cascades(scene)
  const floors: Floor[] = []
  const solids: R.Collider[] = []
  function wall(x: number, y: number, z: number, w: number, h: number, d: number) {
    const shape = world.createCollider(R.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z))
    solids.push(shape)
    return shape
  }
  function floor(x: number, y: number, z: number, w: number, d: number, h = 22, kind = 'stone') {
    const body = wall(x, y - h / 2, z, w, h, d)
    const f = { x, y, z, w, d, body, kind }
    floors.push(f)
    return f
  }
  const chunks: { g: T.Group; s: number; details: boolean }[] = []
  function section(s: number, details = false) {
    const g = group(scene)
    chunks.push({ g, s, details })
    return g
  }
  function slab(x: number, from: number, to: number, y: number, w: number, icy = false) {
    const z = -(from + to) * 0.5,
      d = to - from
    const g = section(-z)
    floor(x, y, z, w, d, 22, icy ? 'snow' : 'stone')
    box(g, darkRock, x, y - 11, z, w * 0.98, 21.4, d * 0.98)
    const columns = Math.ceil(w / 1.45)
    for (let i = 0; i < columns; i++) {
      crag(
        g,
        x - w / 2 + (w / columns) * (i + 0.5),
        y - 0.31,
        z,
        (w / columns) * 0.84,
        d * 0.48,
        rand(19, 26),
        i % 3 === 1,
      )
    }
    box(g, strata, x, y - 0.38, z, w - 0.04, 0.46, d - 0.04)
    const nx = Math.ceil(w / 2.9),
      nz = Math.ceil(d / 2.6)
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const px = x - w / 2 + (w / nx) * (i + 0.5),
          pz = z - d / 2 + (d / nz) * (j + 0.5)
        if (icy) box(g, snow, px, y - 0.133, pz, w / nx - 0.012, 0.26, d / nz - 0.014)
        else paving(g, px, y, pz, w / nx - 0.006, d / nz - 0.006)
      }
    for (let i = 0; i < (icy ? w * 2.8 : 0); i++) {
      const px = x + rand(-0.48, 0.48) * w
      const len = rand(0.12, icy ? 1.32 : 0.57)
      cylinder(g, icy ? snow : darkRock, px, y - 0.14 - len * 0.5, -from, rand(0.04, 0.2), 0.004, len, 5)
    }
    if (!icy) borders(section(-z, true), x, y, z, w, d)
    if (w > 5) {
      for (const dir of [-1, 1]) verge(g, x + dir * (w / 2 - 0.41), y, z, rand(0.71, 1.1))
    }
    return g
  }
  const lamps: ReturnType<typeof lantern>[] = []
  function lamp(...args: Parameters<typeof lantern>) {
    const l = lantern(...args)
    lamps.push(l)
    return l
  }
  const gates: T.Group[] = []
  function arch(y: number, s: number, k = 1) {
    const g = group(scene, 0, y, -s)
    torii(g, 0, 0, 0, k)
    gates.push(batch(g))
    for (const side of [-1, 1]) wall(side * 2.8 * k, y + 3 * k, -s, 0.76 * k, 6 * k, 0.75 * k)
  }
  for (const p of fireSites) wall(p.x, p.y + 0.46, p.z, 0.45, 0.92, 0.45)
  const start = section(4)
  const bridgeRoot = group(scene)
  const crossing = suspension(bridgeRoot, floor)
  for (const dir of [-1, 1]) {
    wall(1.44 * dir, 0.6, 1.5, 0.14, 1.6, 15)
    lamp(start, dir * 1.89, 0.54, -9.66, 0.92)
    crag(start, dir * 1.82, 0.57, -9.6, 0.93, 0.98, 19)
  }
  for (let i = 0; i < 14; i++) {
    const y = 0.61 + i * 0.146
    floor(0, y, -9.25 - i * 0.5, 3.72, 0.5)
    box(start, strata, 0, y - 9.17, -9.25 - i * 0.5, 3.61, 18, 0.5)
    const split = rand(-1.35, 1.35)
    for (const s of [-1, 1]) {
      const b = box(
        start,
        stone,
        (split + 1.87 * s) * 0.5,
        y - 0.118,
        -9.25 - i * 0.5,
        1.88 - split * s,
        0.224,
        0.51,
      )
      b.rotation.y = rand(-0.012, 0.012)
    }
    if (i % 2 === 0) {
      for (const dir of [-1, 1])
        crag(start, dir * 2.23, y - 0.06, -9.25 - i * 0.5, rand(0.68, 1.16), 1, 20, i % 4 === 0)
    }
  }
  const takeoff = slab(0, 16, 19.4, 2.51, 4.95)
  verge(takeoff, 1.6, 2.51, -18.6)
  const gate = slab(0, 21.65, 31, 4.45, 11)
  arch(4.45, 24.85, 1.09)
  for (const i of [-1, 1]) {
    wall(i * 3.78, 5.43, -22.89, 0.64, 1.98, 0.64)
    lamp(gate, i * 3.78, 4.45, -22.89)
  }
  pine(gate, -5.35, 4.45, -24.25, 1.11, PI + 1.25)
  pine(gate, 4.79, 4.45, -28, 0.88, 0.44)
  const pool = inkPool(scene, 0, 4.45, -26.7)
  const rocks = section(15)
  for (const [x, y, z, w, d] of [
    [8, 6.3, -12, 2.75, 3],
    [6.3, 3.96, -10.5, 1.6, 2.6],
    [6.6, 4.67, -16, 3.5, 3.65],
    [11, 6.1, -15, 3, 3],
    [12, 7, -10, 2, 4],
    [4.28, 1.6, -13, 1.82, 3.4],
    [-9, -5.1, -19, 2.8, 3],
    [-16, -4.1, -11, 2.58, 3.4],
    [-12, -6.4, -14, 2.27, 3.6],
    [-6, -5.2, -15, 1.2, 2.6],
  ]) {
    crag(rocks, x, y, z, w, d, 23)
    if (x === 8 || x === -16) pine(rocks, x, y - 0.14, z, x === 8 ? 1.5 : 0.98, PI + 0.4)
  }
  pine(rocks, 5.3, 3.98, -15, 0.86, PI + 0.21)
  pine(rocks, -5.56, -5.27, -14.77, 0.9, PI - 0.38)
  falls.add(5.04, 5.33, -9.21, 3.1, 19, -0.68, true)
  for (let s = 39; s < 161; s += 13) {
    const g = section(s)
    for (const dir of [-1, 1]) {
      const x = dir * rand(12, 21),
        h = Math.min(s * 0.18, 12) + rand(-4, 6) - (s < 60 ? 16 : 0)
      crag(g, x, h, -s, rand(4.4, 6.3), 6.6, 29)
      crag(g, x - dir * 2.6, h - 2, -s + 3.8, 4, 4, 27, true)
      pine(g, x, h - 0.21, -s, rand(1.04, 1.76), rand(0, PI))
      if (s >= 52 && s <= 130) falls.add(x - dir * 4.62, h - 1.26, -s + 1.18, 3, 19, -dir * 1.22)
    }
  }

  const ledge = slab(-0.6, 31.78, 35.25, 6.82, 6.2)
  crag(ledge, -6.44, 8, -34.6, 3.77, 5, 31)
  pine(ledge, -5.68, 7.98, -34, 1.21)
  slab(1, 35.86, 39, 9, 6)
  const ledgeEnd = slab(1, 39, 45, 9, 9.6)
  pine(ledgeEnd, 5.2, 9, -42, 0.9, 0.4)
  slab(-0.48, 47.32, 50.4, 9.28, 4.3)
  slab(1.05, 52.7, 55.65, 9.63, 4.1)
  slab(-0.33, 58.1, 61, 10, 4.83)
  const court = slab(0, 63.25, 75, 10, 12)
  pine(court, -4.9, 10, -67, 1.14, PI)
  arch(10, 72, 0.91)
  for (const i of [-1, 1]) {
    box(court, strata, i * 4.44, 12.08, -72, 4.1, 4.16, 1.1)
    wall(i * 3.72, 11, -65, 0.66, 2, 0.66)
    wall(i * 4.44, 12.08, -72, 4.1, 4.16, 1.1)
    box(court, ink, i * 4.44, 14.21, -72, 4.22, 0.21, 1.51)
    lamp(court, i * 3.72, 10, -65)
  }
  line(court, ink, [V(-1.2, 9.94, -64), V(1.6, 9.94, -66.2), V(1.3, 9.95, -68), V(3.24, 9.93, -70)], 0.095)
  const doorBodies = [-1, 1].map((dir) => wall(dir * 1.195, 12, -72, 2.39, 4, 0.29))
  let gateUnlocked = false
  const doors = [-1, 1].map((dir) => {
    const g = group(scene, dir * 2.39, 10, -72)
    for (let i = 0; i < 8; i++) box(g, choose(wood), -dir * (i + 0.5) * 0.299, 1.99, 0, 0.29, 3.98, 0.22)
    for (const h of [0.31, 2.97, 3.76]) {
      box(g, ink, -dir * 1.21, h, 0, 2.42, 0.156, 0.28)
      for (let j = 0; j < 5; j++)
        cylinder(g, gold, -dir * (j * 0.48 + 0.26), h, 0.15, 0.04, 0.04, 0.044).rotation.x = PI / 2
    }
    return batch(g)
  })
  const dock = slab(0, 75, 80, 10, 8.42)
  lamp(dock, -2.65, 10, -78)
  const across = slab(0, 108, 115, 10, 9)
  arch(10, 110, 0.78)
  pine(across, -4.16, 10, -112, 0.88, 1.29)
  const gantry = section(96)
  for (const s of [79, 109]) {
    for (const i of [-1, 1]) {
      cylinder(gantry, lacquer, i * 3.48, 14, -s, 0.242, 0.316, 8)
      wall(i * 3.48, 14, -s, 0.56, 8, 0.56)
    }
    box(gantry, timber, 0, 17.77, -s, 8.5, 0.38, 0.55)
  }
  box(gantry, timber, 0, 17.78, -94, 0.5, 0.51, 31)
  const bellBodies: R.Collider[] = []
  const pivots = bells.map((b) => {
    wall(b.x + 0.86, b.y + 1.46, b.z, 0.32, 2.92, 0.32)
    bellBodies.push(
      world.createCollider(R.ColliderDesc.cylinder(0.58, 0.452).setTranslation(b.x, b.y + 1.71, b.z)),
    )
    return bell(scene, b.x, b.y, b.z)
  })
  const ferries = [
    [83.68, 91.03],
    [96.95, 104.32],
    [118.64, 125.39],
  ].map(([start, end], idx) => {
    const raft = idx === 2,
      w = raft ? 4 : 3.66,
      d = raft ? 4.67 : 4
    const deck = group(scene)
    if (raft) {
      lashLogs(deck, d)
    } else {
      for (let i = 0; i < 6; i++) box(deck, stone, ((i - 2.5) * w) / 6, -0.205, 0, w / 6 - 0.018, 0.41, d)
      for (const dir of [-1, 1]) {
        box(deck, timber, dir * 1.41, -0.47, 0, 0.28, 0.19, d + 0.12)
        for (const s of [-1, 1]) branch(deck, timber, V(dir * 1.84, -0.34, 1.9 * s), V(0, 4.21, 0), 0.047)
      }
      cylinder(deck, ink, 0, 4.22, 0, 0.17, 0.17, 0.39)
      cylinder(deck, rope, 0, 5.91, 0, 0.065, 0.065, 3.38)
    }
    batch(deck)
    const f = floor(0, 10, -start, w, d, 0.42, raft ? 'wood' : 'lift')
    return { deck, f, start, end, t: 0, raft }
  })
  const floating = buoyancy()
  const river = section(122)
  const banks = [-1, 1].map((side) => {
    for (let i = 0; i < 9; i++) {
      const rock = mesh(
        river,
        new T.DodecahedronGeometry(1, 0),
        darkRock,
        side * (4.13 + sin(i + side) * 0.28),
        9.12,
        -115.7 - i * 1.53 + 0.32 * cos(i * 31 + side),
      )
      rock.rotation.y = i
      rock.scale.set(1 + 0.17 * cos(i * 3), 0.83 + sin(i * 4 + side) * 0.41, 1.06 + 0.39 * sin(i * 14))
    }
    return wall(side * 3.71, 9.45, -122, 1.18, 0.75, 14.2)
  })
  for (const side of [-1, 1]) {
    crag(river, side * 10, 12.25, -122, 6, 12, 29)
    crag(river, side * 7, 10.68, -126, 3.6, 7, 28, true)
    box(river, darkRock, side * 8, 1.2, -122, 5, 18, 14.5)
  }
  // Optional bank route. Leave the entire swept centre lane open.
  for (let i = 0; i < 5; i++) {
    const x = 3.73 + 0.12 * cos(i * 3)
    const z = -116.45 - i * 2.74
    const y = 10.14 + 0.12 * sin(i * 3)
    floor(x, y, z, 1.24, 1.32, 0.7)
    box(river, stone, x, y - 0.37, z, 1.24, 0.74, 1.32)
  }
  const drift = group(scene)
  cylinder(drift, wood[4], 0, 0, 0, 0.18, 0.17, 1.72).rotation.x = PI / 2
  for (const z of [-0.57, 0.63]) cylinder(drift, timber, 0, 0, z, 0.19, 0.19, 0.07).rotation.x = PI / 2
  batch(drift)
  const driftBody = wall(-3, 9.78, -122, 0.35, 0.36, 1.72)
  banks.push(driftBody)
  const water = riverSurface(scene)
  box(river, darkRock, 0, 6.42, -122, 15, 1, 14)
  falls.add(0, 9.69, -115.38, 15, 25, 0)
  const snowline = slab(0, 129, 136, 10, 9, true)
  pine(snowline, 4.24, 10, -131, 0.92, PI / 2)
  for (let i = 0; i < 3; i++) {
    const g = slab(0, 136.6 + i * 4, 140 + i * 4, 12.4 + 2.4 * i, 6.65, true)
    crag(g, 6.2, 18.5, -138 - i * 4, 2.87, 4.7, 26)
    box(g, strata, 5.64, 18.63, -138 - i * 4, 4.26, 0.83, 4.02)
    box(g, snow, 5.61, 19.09, -138 - i * 4, 4.35, 0.31, 4.05)
    for (let k = 0; k < 12; k++) {
      const length = rand(1.27, 4.78)
      cylinder(
        g,
        snow,
        3.64 + rand(0, 0.51),
        18.37 - length / 2,
        -136 - i * 4 - rand(0, 4),
        rand(0.056, 0.21),
        0,
        length,
      )
    }
  }
  const summit = slab(0, 148, 164, 17.2, 12, true)
  arch(17.2, 153)
  for (const d of [-1, 1]) {
    lamp(summit, d * 2, 17.2, -157)
    pine(summit, d * 4.65, 17.2, -157, 1.3, d * 1.19)
  }
  for (const [x, y, s] of [
    [-5.35, 4.45, 24.25],
    [4.79, 4.45, 28],
    [5.2, 9, 42],
    [-4.9, 10, 67],
    [-4.16, 10, 112],
    [4.24, 10, 131],
    [4.65, 17.2, 157],
    [-4.65, 17.2, 157],
  ]) {
    wall(x, y + 1.48, -s, 0.64, 2.96, 0.64)
  }
  // A narrow shortcut off the left edge of Broken Peaks ends at a ruined shrine.
  const detour = slab(-8.42, 38.81, 42.53, 9, 3.46)
  floor(-5.23, 9, -40.42, 3.08, 1.29, 0.16, 'wood')
  for (let i = 0; i < 9; i++) {
    box(detour, wood[i % wood.length], -3.94 - i * 0.334, 8.93, -40.42, 0.311, 0.14, 1.3 + sin(i) * 0.13)
  }
  for (const side of [-1, 1]) box(detour, timber, -5.23, 8.78, -40.42 + side * 0.48, 3.35, 0.16, 0.14)
  ruins(section(41), section(68), section(151), lamp)
  wall(-8.39, 9.83, -41.27, 0.67, 1.66, 0.57)
  wall(4.82, 10.83, -68.51, 0.67, 1.66, 0.57)
  wall(-4.33, 18.03, -150.54, 0.67, 1.66, 0.57)
  for (const x of [-9.58, -7.16]) wall(x, 10.26, -41.39, 0.19, 2.52, 0.21)
  for (const { g } of chunks) batch(g)
  let opened = false,
    called = false,
    doorTime = 0,
    callTime = 0
  const pendulums = bells.map(() => ({ velocity: V(), angle: V(), age: 10 }))
  function ring(id: number, impact: T.Vector3) {
    const pendulum = pendulums[id]
    pendulum.age = 0
    const force = bells[id].clone().sub(impact)
    force.y = 0
    force.normalize()
    pendulum.velocity.set(-force.z * 2.35, 0, force.x * 2.35)
    if (id === 0) gateUnlocked = opened = true
    if (id === 1) called = true
  }
  function reset(stage: number) {
    for (const p of pendulums) {
      p.age = 10
      p.angle.setScalar(0)
      p.velocity.setScalar(0)
    }
    gateUnlocked = opened = stage >= 4
    called = stage >= 5
    doorTime = Number(opened)
    callTime = Number(called) * 3
    crossing.reset()
    floating.reset()
    for (const ferry of ferries) {
      ferry.t = 0
      if (ferry.raft) Object.assign(ferry.f, { x: 0, y: 10, z: -ferry.start })
    }
  }
  function tick(dt: number, time: number, standing?: Floor, rider?: T.Vector3) {
    const doorwayOccupied = rider && rider.z < -71.55 && rider.z > -74.82 && Math.abs(rider.x) < 2.83
    if (opened || !doorwayOccupied)
      doorTime = Math.max(0, Math.min(1, doorTime + dt * (opened ? 0.78 : -0.78)))
    if (called) callTime = Math.min(3, callTime + dt)
    pivots.forEach((g, i) => {
      const p = pendulums[i]
      p.age += dt
      p.velocity.addScaledVector(p.angle, -30 * dt).multiplyScalar(Math.exp(-1.67 * dt))
      p.angle.addScaledVector(p.velocity, dt)
      g.rotation.set(p.angle.x, 0.04 * sin(48 * p.age) * Math.exp(-3 * p.age), p.angle.z)
      const center = V(0, -0.65, 0).applyQuaternion(g.quaternion).add(bells[i])
      center.y += 2.36
      bellBodies[i].setTranslation(center)
      bellBodies[i].setRotation(g.quaternion)
    })
    doors.forEach((g, i) => {
      const sign = i ? 1 : -1
      g.rotation.y = -sign * smoothstep(doorTime, 0, 1) * 1.51
      doorBodies[i].setRotation(g.quaternion)
      doorBodies[i].setTranslation(
        V(-sign * 1.195, 2, 0)
          .applyQuaternion(g.quaternion)
          .add(g.position),
      )
    })
    pool.rotation.z = time * 0.089
    const carry = V(0, crossing.tick(dt, standing, rider), 0)
    drift.position.set(
      -3 + 0.23 * sin(time * 1.31),
      9.78 + 0.042 * sin(time * 3),
      -122 + 3.64 * sin(time * 0.54),
    )
    driftBody.setTranslation(drift.position)
    ferries.forEach((ferry, i) => {
      const { f, deck, start, end, raft } = ferry
      if (standing === f && ferry.t === 0 && (raft || callTime > 2.9)) ferry.t = 0.01
      if (ferry.t > 0) ferry.t += dt
      const travel = smoothstep(ferry.t, 0.64, raft ? 5 : 4.28)
      const summon = raft ? 0 : (1 - smoothstep(callTime, 0.15, 3)) * 5.3
      const z = -lerp(start, end, travel) - summon
      if (raft) {
        const deckPos = floating.move(dt, time, deck, f, z, standing === f ? rider : undefined, banks)
        const change = deckPos.clone().sub(V(f.x, f.y, f.z))
        if (standing === f) carry.copy(change)
        water.update(time, deckPos, change.length() / dt)
        f.x = deckPos.x
        f.y = deckPos.y
        f.z = z
        return
      }
      const y = 10 + 0.074 * sin(time * 1.69 + i)
      const x = 0.14 * sin(time * 1.04 + i)
      if (standing === f) carry.set(x - f.x, y - f.y, z - f.z)
      Object.assign(f, { x, y, z })
      deck.position.set(x, y, z)
      f.body.setTranslation(V(x, y - 0.21, z))
    })
    return carry
  }
  function visible(s: number, cameraZ: number, q = 1) {
    const reach = [34, 42, 49, 56][q]
    bridgeRoot.visible = s < reach
    crossing.render()
    for (let i = 0; i < bells.length; i++) pivots[i].parent!.visible = Math.abs(s + bells[i].z) < reach
    drift.visible = Math.abs(s - 122) < reach
    for (const f of ferries) f.deck.visible = Math.abs(s + f.f.z) < reach
    for (const door of doors) door.visible = Math.abs(s - 72) < reach
    pool.visible = Math.abs(s - 26.7) < reach
    for (const gate of gates) {
      const behind = s + gate.position.z
      gate.visible = Math.abs(behind) < reach && (behind < 1.1 || cameraZ < gate.position.z - 0.69)
    }
    for (const chunk of chunks) {
      const distance = Math.abs(s - chunk.s)
      chunk.g.visible = distance < (chunk.details ? 13 + q * 4 : reach)
    }
  }
  return {
    crossing,
    wall,
    floor,
    floors,
    lamps,
    get gateUnlocked() {
      return gateUnlocked
    },
    toggleGate() {
      if (gateUnlocked) opened = !opened
    },
    groundAt(point: T.Vector3) {
      return floors.find((f) => inFloor(f, point))
    },
    falls,
    water,
    solids,
    ring,
    bellBodies,
    pendulums,
    reset,
    tick,
    visible,
    ferries,
    get opened() {
      return opened
    },
    get called() {
      return called
    },
    get arrived() {
      return callTime === 3
    },
  }
}
export type Course = ReturnType<typeof buildCourse>
