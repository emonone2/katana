import * as T from 'three'
import { V, paint, mesh, mat, sin, cos, clamp } from './art'
import type { Course } from './course'
import type { Emit } from './waterfall'
import type { Soundscape } from './audio'
import type { pilgrim } from './pilgrim'

export function surfaces(scene: T.Scene, course: Course, audio: Soundscape, emit: Emit) {
  const patches = [
    { p: V(-2.3, 4.45, -28.6), kind: 'mud' },
    { p: V(-1.65, 10, -113.1), kind: 'sand' },
  ]
  const soil = paint(128, (c) => {
    const image = c.createImageData(128, 128)
    for (let i = 0; i < 128 * 128; i++) {
      const x = (i % 128) - 64,
        y = Math.floor(i / 128) - 64
      const r = Math.hypot(x, y) + sin(x * 0.28) * 4 + cos(y * 0.4) * 3
      const grain = Math.random() * 58
      const v = 153 + grain + sin(x * 0.23 + y * 0.47) * 9
      image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = v
      image.data[i * 4 + 3] = clamp((64 - r) * 8 + grain - 52, 0, 235)
    }
    c.putImageData(image, 0, 0)
  })
  for (const { p, kind } of patches) {
    const m = mat(kind === 'mud' ? 0x825d45 : 0xe0ba86, soil, 0.034)
    m.transparent = true
    m.depthWrite = false
    m.roughness = kind === 'mud' ? 0.32 : 1
    const geo = new T.CircleGeometry(1.23, 36)
    const a = geo.attributes.position
    for (let j = 1; j < a.count; j++) {
      const r = 1 + 0.07 * sin((j * 2 * Math.PI) / 9) + 0.035 * cos((j * 2 * Math.PI) / 3)
      a.setXY(j, a.getX(j) * r, a.getY(j) * r)
    }
    const patch = mesh(scene, geo, m, p.x, p.y + 0.009, p.z)
    patch.rotation.x = -Math.PI / 2
    patch.castShadow = false
  }
  const sole = paint(64, (c) => {
    c.fillStyle = '#392925'
    c.beginPath()
    c.ellipse(32, 32, 23, 29, 0, 0, Math.PI * 2)
    c.fill()
    for (let i = 0; i < 8; i++) c.clearRect(0, 6 + i * 7, 64, 2)
  })
  const geo = new T.PlaneGeometry(0.19, 0.32)
  const pool = Array.from({ length: 32 }, () => {
    const m = new T.MeshBasicMaterial({ map: sole, transparent: true, depthWrite: false })
    const mark = mesh(scene, geo, m)
    mark.visible = mark.castShadow = false
    return { mark, m, life: 0 }
  })
  let cursor = 0
  function step(player: ReturnType<typeof pilgrim>, foot: T.Vector3, rain: number) {
    const f = player.standing
    if (!f) return
    const kind = patches.find(({ p }) => p.distanceToSquared(foot) < 1)?.kind ?? f.kind
    const wet = kind === 'mud' || rain > 0.24
    const at = foot.clone()
    at.y = f.y + 0.021
    if (kind === 'snow' || kind === 'mud' || kind === 'sand') {
      const slot = pool[cursor++ % pool.length]
      slot.mark.position.copy(at)
      slot.mark.rotation.set(-Math.PI / 2, player.facing, 0, 'YXZ')
      slot.mark.visible = true
      slot.life = 9
      slot.m.color.set(kind === 'snow' ? 0xa0c2ff : 0xffffff)
      audio.at(kind, at)
    } else audio.play(kind === 'wood' ? 'wood' : 'stone')
    if (kind === 'snow') emit('snow', at, 6, 0.1)
    else if (wet) emit('spray', at, 3, 0.09)
    else if (kind === 'sand' || kind === 'stone') emit('dust', at, 4, 0.1)
  }
  function update(dt: number, p: T.Vector3, rain: number) {
    for (const slot of pool) {
      if (!slot.mark.visible) continue
      slot.life -= dt
      slot.mark.visible = slot.life > 0
      slot.m.opacity = 0.48 * clamp(slot.life / 3, 0, 1)
    }
    if (Math.random() < rain * 0.68) {
      const hit = V(p.x + Math.random() * 10 - 5, 0, p.z + Math.random() * 10 - 6)
      const ground = course.groundAt(hit)
      if (ground) {
        hit.y = ground.y + 0.02
        emit('drop', hit, 3, 0.04)
      }
    }
  }
  return {
    step,
    update,
    get count() {
      return pool.filter((s) => s.mark.visible).length
    },
    reset() {
      for (const s of pool) s.mark.visible = false
    },
  }
}
