import * as T from 'three'
import {
  V,
  batch,
  box,
  group,
  mesh,
  sin,
  stone,
  strata,
  ink,
  timber,
  gold,
  lacquer,
  smoothstep,
  oval,
} from './art'
import type { Course } from './course'
import type { Soundscape } from './audio'
import type { pilgrim } from './pilgrim'
import type { Emit } from './waterfall'

export function temple(scene: T.Scene, course: Course, audio: Soundscape, emit: Emit) {
  const x = -8.37,
    z = -43.18
  const chamber = group(scene, x, 9, z)
  course.floor(x, 9, -45.39, 4.25, 5.74, 1)
  box(chamber, strata, 0, -0.52, -2.21, 4.25, 0.98, 5.74)
  for (let i = 0; i < 5; i++) box(chamber, stone, 0, -0.09, 0.07 - i * 1.14, 4.23, 0.18, 1.129)
  for (const side of [-1, 1]) {
    box(chamber, strata, side * 2, 1.71, -2.5, 0.26, 3.42, 5.16)
    course.wall(x + side * 2, 10.71, z - 2.5, 0.26, 3.42, 5.16)
    box(chamber, strata, side * 1.65, 1.38, 0, 0.76, 2.76, 0.38)
    course.wall(x + side * 1.65, 10.38, z, 0.76, 2.76, 0.38)
    for (let i = 0; i < 4; i++) box(chamber, timber, side * 1.79, 1.65, -1.52 * i, 0.15, 3.3, 0.15)
    box(chamber, lacquer, side * 0.92, 1.62, -4.68, 0.14, 3.24, 0.14)
  }
  box(chamber, ink, 0, 1.72, -4.96, 4, 3.44, 0.24)
  course.wall(x, 10.72, z - 4.96, 4, 3.44, 0.24)
  box(chamber, ink, 0, 3.07, 0, 4.22, 0.65, 0.6)
  box(chamber, gold, 0, 2.8, 0.32, 2.87, 0.036, 0.035)
  box(chamber, ink, 0, 0.28, -4.15, 1.89, 0.56, 1.05)
  box(chamber, gold, 0, 0.55, -4.15, 1.94, 0.04, 1.09)
  course.wall(x, 9.28, z - 4.15, 1.89, 0.56, 1.05)
  // Carved sunburst behind the offering, with a pair of votive candles.
  const crest = group(chamber, 0, 1.57, -4.8)
  mesh(crest, new T.TorusGeometry(0.65, 0.026, 6, 36), gold)
  for (let j = 0; j < 24; j++) {
    const a = (Math.PI * j) / 12
    box(crest, gold, 0.49 * sin(a), 0.49 * Math.cos(a), 0, 0.014, j % 2 ? 0.18 : 0.29, 0.024).rotation.z = -a
  }
  for (const side of [-1, 1]) {
    box(chamber, lacquer, side * 0.76, 0.69, -4.14, 0.09, 0.26, 0.09)
    oval(chamber, new T.MeshBasicMaterial({ color: 0xffda82 }), side * 0.76, 0.9, -4.14, 0.039, 0.096, 0.039)
    box(chamber, timber, side * 1.39, 1.35, 0.23, 0.15, 2.7, 0.12)
  }
  batch(chamber)
  const roof = group(scene, x, 12.39, z - 2.46)
  for (const side of [-1, 1]) {
    for (let j = 0; j < 10; j++) {
      const tile = group(roof, side * (j + 0.5) * 0.244, 0.59 - 0.093 * j + 0.24 * (j / 9) ** 4, 0)
      tile.rotation.z = side * (-0.36 + 0.41 * (j / 9) ** 3)
      box(tile, ink, 0, 0, 0, 0.29, 0.16, 5.85)
      box(tile, stone, 0, -0.047, 2.931, 0.27, 0.042, 0.029)
      box(tile, timber, 0, -0.16, 2.78, 0.28, 0.15, 0.13)
    }
  }
  box(roof, ink, 0, 0.74, 0, 0.34, 0.28, 6.09)
  box(roof, gold, 0, 0.73, 3.06, 0.17, 0.17, 0.042).rotation.z = Math.PI / 4
  batch(roof)
  const panels = [-1, 1].map((side) => {
    const pivot = group(scene, x + side * 1.28, 9, z)
    box(pivot, strata, -side * 0.64, 1.37, 0, 1.28, 2.74, 0.26)
    for (let i = 0; i < 3; i++)
      box(pivot, gold, -side * 0.19, 1.03 + i * 0.26, 0.144, 0.15, 0.15, 0.022).rotation.z = Math.PI / 4
    const body = course.wall(pivot.position.x - side * 0.64, 10.37, z, 1.28, 2.74, 0.26)
    return { side, pivot: batch(pivot), body }
  })
  const jewel = group(scene, x, 10.15, z - 4.15)
  const amber = new T.MeshStandardMaterial({ color: 0xffd676, emissive: 0xff910c, emissiveIntensity: 1.4 })
  mesh(jewel, new T.OctahedronGeometry(0.23), amber)
  mesh(jewel, new T.TorusGeometry(0.37, 0.027, 6, 32), gold)
  const lamps = course.lamps.map((l) => {
    const flame = oval(scene, amber, l.at.x, l.at.y, l.at.z, 0.067, 0.19, 0.079)
    flame.castShadow = false
    return { ...l, flame, on: true }
  })
  const puzzle = lamps.filter((l) => l.at.x < -6)
  const glow = new T.PointLight(0xffa442, 0, 5)
  scene.add(glow)
  let unlocked = false,
    open = false,
    age = 0,
    taken = false,
    messageUntil = 0
  function reset() {
    for (const lamp of lamps) lamp.on = true
    unlocked = open = taken = false
    age = messageUntil = 0
  }
  const entrance = V(x, 9, z)
  function nearby(player: ReturnType<typeof pilgrim>) {
    if (player.dead || player.finishing || player.nearby() >= 0 || !player.pose().ground) return
    const p = player.pos
    if (unlocked && Math.abs(p.x - x) < 1.67 && Math.abs(p.z - z) < 1.96 && Math.abs(p.y - 9) < 1) {
      if (p.z < z + 0.43 && p.z > z - 1.68 && open) return
      return {
        label: open ? 'Close the chamber' : 'Open the chamber',
        use() {
          open = !open
          audio.at('door', entrance)
        },
      }
    }
    if (
      course.gateUnlocked &&
      Math.abs(p.z + 72) < 3.8 &&
      Math.abs(p.x) < 2.4 &&
      ((p.z >= -71.59 && p.z < -70.24) || p.z < -74.82 || (!course.opened && p.z < -72.4))
    ) {
      return {
        label: course.opened ? 'Close gate' : 'Open gate',
        use() {
          course.toggleGate()
          audio.at('door', p)
        },
      }
    }
    const hand = V(p.x, p.y + 1, p.z)
    let closest,
      range = 1.69
    for (const l of lamps) {
      const distance = l.at.distanceTo(hand)
      if (distance < range) {
        closest = l
        range = distance
      }
    }
    if (!closest) return
    const lamp = closest
    const clue = puzzle.includes(lamp) && !unlocked ? ' · Let both flames sleep' : ''
    return {
      label: (lamp.on ? 'Extinguish' : 'Light') + ' lantern' + clue,
      use() {
        lamp.on = !lamp.on
        audio.at(lamp.on ? 'crackle' : 'flap', lamp.at)
        emit(lamp.on ? 'ember' : 'smoke', lamp.at, 7, 0.1)
        if (!unlocked && puzzle.every((l) => !l.on)) {
          unlocked = open = true
          audio.at('door', entrance)
          audio.play('chime')
        }
      },
    }
  }
  function update(player: ReturnType<typeof pilgrim>, dt: number, night: number) {
    const p = player.pos,
      t = player.time
    const near = p.distanceToSquared(entrance) < 640
    chamber.visible = near
    roof.visible = near && (Math.abs(p.x - x) > 2.5 || p.z > z + 0.74)
    const blocked = p.z < z + 0.42 && p.z > z - 1.66 && Math.abs(p.x - x) < 1.65
    if (!blocked || open) age = Math.min(1, Math.max(0, age + dt * (open ? 1 : -1)))
    for (const { side, pivot, body } of panels) {
      pivot.visible = near
      pivot.rotation.y = -side * smoothstep(age, 0, 1) * 1.57
      body.setTranslation(
        V(-side * 0.64, 1.37, 0)
          .applyQuaternion(pivot.quaternion)
          .add(pivot.position),
      )
      body.setRotation(pivot.quaternion)
    }
    jewel.visible = near && !taken
    jewel.rotation.y = t * 1.75
    jewel.position.y = 10.17 + sin(t * 3) * 0.08
    if (unlocked && !taken && !player.dead && p.distanceTo(jewel.position) < 1.77) {
      taken = true
      messageUntil = t + 3.6
      player.bless()
      audio.play('chime')
      emit('spark', jewel.position, 44, 0.24)
    }
    let nearest = unlocked && !taken ? jewel.position : undefined
    let distance = nearest ? nearest.distanceTo(p) : Infinity
    for (const l of lamps) {
      const d = l.at.distanceTo(p)
      const flicker = 1 + 0.15 * sin(13 * t + l.at.x) + 0.07 * sin(t * 29)
      l.flame.visible = l.on && d < 21
      l.flame.scale.y = 0.18 * flicker
      l.light.color.set(l.on ? 0xffb74d : 0x47372c).multiplyScalar(l.on ? flicker * (1 + night) : 1)
      if (l.on && d < distance) {
        distance = d
        nearest = l.at
      }
    }
    if (nearest) glow.position.copy(nearest)
    glow.intensity = (1 - smoothstep(distance, 4, 9)) * (5 + night * 8) * (1 + 0.11 * sin(19 * t))
  }
  return {
    reset,
    nearby,
    update,
    panels,
    lamps,
    get unlocked() {
      return unlocked
    },
    message(t: number) {
      return t < messageUntil ? 'Amber blessing · One fatal blow prevented' : ''
    },
  }
}
