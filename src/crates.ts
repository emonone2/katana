import * as T from 'three'
import { V, group, box, batch, timber, wood, rand } from './art'
import type { Course } from './course'
import type { traveler } from './traveler'
import type { pilgrim } from './pilgrim'
import type { Soundscape } from './audio'
import type { Emit } from './waterfall'

export function crates(scene: T.Scene, course: Course, audio: Soundscape, emit: Emit) {
  const objects = [
    [2.74, 4.45, -28.45],
    [-2.51, 9, -43.33],
    [4.91, 10, -66.55],
    [-2.8, 10, -114.12],
  ].map(([x, y, z]) => {
    const root = group(scene, x, y + 0.55, z)
    for (let i = -2; i <= 2; i++) box(root, wood[i + 2], i * 0.196, 0, 0, 0.19, 1.07, 0.95)
    for (const sign of [-1, 1]) {
      for (const h of [-0.46, 0.46]) box(root, timber, 0, h, sign * 0.49, 1, 0.094, 0.08)
      box(root, timber, 0, 0, sign * 0.49, 1.23, 0.1, 0.08).rotation.z = sign * 0.78
    }
    batch(root)
    const body = course.wall(x, y + 0.55, z, 1, 1.1, 1)
    return { root, body, hp: 2 }
  })
  const pieces = Array.from({ length: 36 }, (_, i) => {
    const shard = box(scene, wood[i % 5], 0, 0, 0, 0.05, 0.29 + 0.21 * Math.sin(i), 0.037)
    shard.visible = false
    return { shard, v: V(), life: 0 }
  })
  let cursor = 0
  function reset() {
    for (const o of objects) {
      o.hp = 2
      o.root.rotation.z = 0
      o.body.setEnabled(true)
    }
    for (const s of pieces) s.life = 0
  }
  function tick(
    dt: number,
    p: ReturnType<typeof pilgrim>,
    hero: ReturnType<typeof traveler>,
    disturb: (at: T.Vector3, r: number) => void,
  ) {
    for (const obj of objects) {
      const { root, body } = obj
      const at = root.position
      root.visible = obj.hp > 0 && at.distanceToSquared(p.pos) < 900
      if (!root.visible || p.dead) continue
      const hit = hero.sword.contact(body)
      const slam = p.pose().speed > 5.7 && p.capsule.contactCollider(body, 0.04)
      if (!hit && !slam) continue
      obj.hp -= slam || hero.sword.swing.power >= 52 ? 2 : 1
      emit('dust', hit || at, 10, 0.24)
      disturb(at, 8)
      if (obj.hp > 0) {
        root.rotation.z = 0.052
        audio.at('knock', at)
        continue
      }
      body.setEnabled(false)
      root.visible = false
      audio.at('break', at)
      for (let i = 0; i < 12; i++) {
        const bit = pieces[cursor++ % pieces.length]
        bit.life = 1.9
        bit.shard.position.copy(at)
        bit.v.set(rand(-2.3, 2.3), rand(1, 4), rand(-2.3, 2.3))
      }
    }
    for (const s of pieces) {
      const { shard, v } = s
      shard.visible = s.life > 0
      if (!shard.visible) continue
      s.life = Math.max(0, s.life - dt)
      shard.scale.x = 0.05 * Math.min(1, s.life * 3)
      const pos = shard.position
      const y = pos.y
      v.y -= dt * 14
      pos.addScaledVector(v, dt)
      const floor = course.groundAt(pos)
      if (floor && y >= floor.y && pos.y < floor.y + 0.04) {
        pos.y = floor.y + 0.04
        v.multiplyScalar(0.54)
        v.y *= -0.54
        shard.rotation.x = Math.PI / 2
      } else shard.rotation.x += dt * 6
      shard.rotation.y += v.z * dt * 3
    }
  }
  return { tick, reset, objects }
}
