import * as T from 'three'
import { clamp, V, batch, lerp } from './art'
import { bridge } from './scenery'
import type { Floor } from './course'
import { breeze } from './wind'

// A pinned chain of 45 masses. Sample the same displacement field for
// Rapier, planks, fasteners, cables and posts without a draw call per joint.
export function suspension(
  root: T.Group,
  floor: (x: number, y: number, z: number, w: number, d: number, h: number, kind: string) => Floor,
) {
  bridge(root)
  batch(root)
  const joints = Array.from({ length: 45 }, (_, i) => {
    const z = -8.84 + i / 3
    const base = 0.008 * (z + 1.5) ** 2 - 0.018
    return { base, deck: floor(0, base, z, 3.1, 1 / 3, 0.18, 'wood'), offset: 0, v: 0 }
  })
  const arrays = root.children.map((obj) => {
    const attr = (obj as T.Mesh).geometry.attributes.position as T.BufferAttribute
    attr.setUsage(T.DynamicDrawUsage)
    const rest = new Float32Array(attr.count)
    const index = new Float32Array(attr.count)
    for (let j = 0; j < attr.count; j++) {
      rest[j] = attr.getY(j)
      index[j] = clamp((attr.getZ(j) + 8.84) * 3, 0, 44)
    }
    return { attr, rest, index }
  })
  let dirty = false
  function render() {
    if (!dirty || !root.visible) return
    for (const { attr, rest, index } of arrays) {
      for (let j = 0; j < attr.count; j++) {
        const k = Math.min(43, Math.floor(index[j]))
        attr.setY(j, rest[j] + lerp(joints[k].offset, joints[k + 1].offset, index[j] - k))
      }
      attr.needsUpdate = true
    }
    dirty = false
  }
  function sync() {
    for (const joint of joints) {
      const { deck, base, offset } = joint
      deck.y = base + offset
      deck.body.setTranslation(V(0, deck.y - 0.09, deck.z))
    }
    dirty = true
  }
  function reset() {
    for (const joint of joints) joint.v = joint.offset = 0
    sync()
  }
  function tick(dt: number, standing?: Floor, p?: T.Vector3) {
    if (!p || p.z < -16) return 0
    const loaded = joints.some((j) => j.deck === standing)
    for (let i = 1; i < 44; i++) {
      const j = joints[i]
      const tension = joints[i - 1].offset + joints[i + 1].offset - 2 * j.offset
      const weight = loaded ? Math.exp(-((p.z - j.deck.z) ** 2) * 3) * 6 : 0
      j.v += dt * (238 * tension - 23 * j.offset - 4.9 * j.v - weight + 0.055 * breeze.value)
    }
    let carry = 0
    for (const j of joints) {
      const before = j.offset
      j.offset = clamp(before + j.v * dt, -0.17, 0.066)
      if (standing === j.deck) carry = j.offset - before
    }
    sync()
    return carry
  }
  function step(f: Floor) {
    const joint = joints.find((j) => j.deck === f)
    if (!joint || joint === joints[0] || joint === joints[44]) return false
    joint.v -= 0.17
    return true
  }
  return { tick, render, reset, step }
}
