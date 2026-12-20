import * as T from 'three'
import {
  V,
  group,
  mesh,
  box,
  oval,
  profile,
  branch,
  cylinder,
  line,
  shade,
  batch,
  stone,
  ink,
  gold,
  rope,
  timber,
  paper,
  lacquer,
  wood,
  sin,
  PI,
  cos,
} from './art'
import { lantern } from './scenery'
import { type Emit } from './waterfall'

function guardian(parent: T.Group, x: number, y: number, z: number) {
  const g = group(parent, x, y, z)
  shade(g, 0, 0, 0, 1.35, 1.16)
  profile(
    g,
    stone,
    [
      [0.45, 0],
      [0.45, 0.18],
      [0.36, 0.22],
      [0.33, 0.35],
      [0.28, 0.68],
      [0.32, 0.84],
      [0.22, 0.97],
      [0.14, 1],
      [0, 1],
    ],
    12,
  )
  oval(g, stone, 0, 1.24, 0, 0.27, 0.314, 0.277)
  profile(
    g,
    lacquer,
    [
      [0.22, 0.79],
      [0.32, 0.86],
      [0.24, 0.99],
      [0.16, 1.02],
    ],
    12,
  )
  box(g, lacquer, 0, 0.74, 0.285, 0.29, 0.34, 0.021).rotation.x = -0.19
  for (const sign of [-1, 1]) {
    const eye = oval(g, ink, sign * 0.097, 1.24, 0.257, 0.049, 0.009, 0.012)
    eye.rotation.z = 0.17 * sign
    oval(g, stone, sign * 0.24, 1.19, 0, 0.07, 0.13, 0.063)
    branch(g, stone, V(sign * 0.24, 0.82, 0.07), V(sign * 0.073, 0.74, 0.36), 0.103, 0.094)
    oval(g, stone, sign * 0.048, 0.84, 0.39, 0.05, 0.149, 0.072)
  }
  line(g, ink, [V(-0.046, 1.146, 0.258), V(0, 1.134, 0.26), V(0.046, 1.146, 0.258)], 0.007)
  oval(g, gold, 0, 1.343, 0.258, 0.02, 0.02, 0.018)
  // Remnants of a broken sword at the foot of the statue.
  const hilt = group(g, 0.36, 0.22, 0.28)
  hilt.rotation.z = -0.56
  cylinder(hilt, ink, 0, 0.19, 0, 0.028, 0.029, 0.31)
  cylinder(hilt, gold, 0, 0.04, 0, 0.078, 0.083, 0.024)
  box(hilt, stone, 0, -0.131, 0, 0.05, 0.31, 0.01)
  for (let k = 0; k < 5; k++) cylinder(hilt, rope, 0, 0.086 + 0.056 * k, 0, 0.03, 0.03, 0.01)
  box(g, stone, -0.14, 0.023, 0.65, 0.052, 0.019, 0.64).rotation.y = -1.32
}

export function ruins(g: T.Group, court: T.Group, summit: T.Group, lamp: typeof lantern) {
  const shelter = group(g, -8.37, 9, -41.39)
  for (const side of [-1, 1]) {
    const x = side * 1.21
    box(shelter, timber, x, 1.23, 0, 0.196, 2.46, 0.21)
    branch(shelter, timber, V(x, 1.61, 0), V(x * 0.38, 2.36, 0), 0.078)
    for (const k of [0, 1, 2]) cylinder(shelter, rope, x, 1.89 + 0.046 * k, 0, 0.162, 0.16, 0.041)
    for (let j = 0; j < 6; j++) {
      if (j === 2 && side === 1) continue
      const pitch = side * (0.38 + 0.02 * cos(j * 2.32))
      const tile = box(
        shelter,
        wood[j % 4],
        (j - 2.5) * 0.54,
        2.64 + 0.04 * sin(j),
        side * 0.6,
        0.53,
        0.084,
        1.39,
      )
      tile.rotation.x = pitch
    }
  }
  box(shelter, timber, 0, 2.37, 0, 3, 0.161, 0.191)
  box(shelter, ink, 0, 2.93, 0, 3.47, 0.167, 0.21)
  const cord = []
  for (let k = -12; k <= 12; k++) {
    const x = k * 0.1,
      y = 1.86 + 0.16 * x * x
    cord.push(V(x, y, 0.14))
    if (k % 4 === 0)
      for (let j = 0; j < 3; j++)
        box(shelter, paper, x + j * 0.029, y - 0.087 * j - 0.046, 0.14, 0.066, 0.122, 0.012).rotation.z =
          (j % 2 === 0 ? 1 : -1) * 0.59
  }
  line(shelter, rope, cord, 0.029)
  guardian(g, -8.39, 9, -41.27)
  lamp(g, -9.68, 9, -39.33, 0.72)
  lamp(g, -7.1, 9, -39.33, 0.72)
  guardian(court, 4.82, 10, -68.51)
  guardian(summit, -4.33, 17.2, -150.54)
}

export const seals = [V(3.87, 4.45, -29.92), V(-8.36, 9, -40.24), V(-4.29, 17.2, -149.45)]
export function relics(scene: T.Scene) {
  const goldLeaf = new T.MeshStandardMaterial({
    color: 0xffd16a,
    emissive: 0xb5530d,
    metalness: 0.42,
    roughness: 0.36,
  })
  const items = seals.map((p) => {
    const root = group(scene, ...p.toArray())
    const charm = group(root)
    mesh(charm, new T.TorusGeometry(0.226, 0.024, 7, 26), goldLeaf)
    box(charm, lacquer, 0, 0, 0, 0.19, 0.19, 0.047).rotation.z = PI / 4
    for (const side of [-1, 1])
      box(charm, goldLeaf, 0, 0, 0.029 * side, 0.09, 0.09, 0.018).rotation.z = PI / 4
    cylinder(charm, goldLeaf, 0, -0.255, 0, 0.036, 0.042, 0.066)
    cylinder(charm, lacquer, 0, -0.33, 0, 0.022, 0.058, 0.134)
    batch(charm)
    return { root, charm, p, collected: false }
  })
  let count = 0,
    prompt = 0
  function update(t: number, pos: T.Vector3, emit: Emit, alive: boolean) {
    for (const item of items) {
      const d = item.p.distanceTo(pos)
      item.root.visible = !item.collected && d < 26
      if (!item.root.visible) continue
      item.charm.rotation.y = t * 1.57
      item.charm.position.y = 1 + 0.09 * sin(t * 2)
      if (d < 0.94 && alive) {
        item.root.visible = false
        item.collected = true
        count++
        prompt = t + 2.5
        emit('spark', item.p.clone().add(V(0, 1, 0)), 39)
        return true
      }
    }
    return false
  }
  function reset() {
    for (const item of items) item.collected = false
    count = prompt = 0
  }
  return {
    reset,
    update,
    get count() {
      return count
    },
    message: (t: number) => (t < prompt ? 'Mountain seal  ·  ' + count + ' / 3' : ''),
  }
}
