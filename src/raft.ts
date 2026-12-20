import * as T from 'three'
import type R from '@dimforge/rapier3d-compat'
import {
  V,
  PI,
  branch,
  cylinder,
  mesh,
  box,
  rope,
  wood,
  timber,
  paint,
  sin,
  cos,
  clamp,
  ink,
  choose,
} from './art'
import type { Floor } from './course'
import { surface } from './river'

export function lashLogs(deck: T.Group, d: number) {
  const rings = paint(128, (c) => {
    c.fillStyle = '#be9469'
    c.fillRect(0, 0, 128, 128)
    c.translate(64, 64)
    for (let i = 1; i < 24; i++) {
      c.strokeStyle = i > 20 ? '#402915' : '#734529aa'
      c.lineWidth = i > 20 ? 3 : 0.8
      c.beginPath()
      c.ellipse(sin(i * 0.23) * 3, 0, 3 * i, 2.78 * i, i * 0.05, 0, 2 * PI)
      c.stroke()
    }
    for (let j = 0; j < 3; j++) {
      c.rotate(j + 2)
      c.beginPath()
      c.moveTo(22 + j * 7, 0)
      c.lineTo(47, 6)
      c.lineTo(62, 2)
      c.stroke()
    }
  })
  const end = new T.MeshStandardMaterial({ map: rings, bumpMap: rings, bumpScale: 0.025, roughness: 0.61 })
  const bark = wood.map((m) => {
    const wood = m.clone()
    const grain = m.map!.clone()
    grain.rotation = PI / 2
    grain.repeat.set(1, 3)
    wood.map = grain
    for (const channel of ['normalMap', 'roughnessMap'] as const) {
      const texture = m[channel]!.clone()
      texture.rotation = grain.rotation
      texture.repeat.copy(grain.repeat)
      wood[channel] = texture
    }
    wood.roughness = 0.43
    wood.normalScale.setScalar(0.98)
    return wood
  })
  const binding = new T.TorusGeometry(0.188, 0.018, 5, 13)
  for (let i = 0; i < 12; i++) {
    const x = (i - 5.5) * 0.34
    const radius = 0.173 + 0.009 * sin(i * 16),
      length = d + 0.127 * cos(i * 18.2)
    const log = cylinder(deck, choose(bark), x, -radius, 0, radius, radius + 0.004, length, 14)
    log.rotation.x = PI / 2
    for (const dir of [-1, 1]) {
      mesh(deck, new T.CircleGeometry(radius, 14), end, x, -radius, dir * (length / 2 + 0.002)).rotation.y =
        dir < 0 ? PI : 0
      for (let j = -2; j <= 2; j++) {
        mesh(deck, binding, rope, x, -0.173, dir * 1.47 + j * 0.037).rotation.y = 0.073 * cos(i + j)
      }
      const cut = dir * (length * 0.5 - 0.03)
      branch(
        deck,
        timber,
        V(x - 0.03, -0.001, cut),
        V(x + 0.019, 0.002, cut - dir * (0.16 + 0.11 * cos(i))),
        0.013,
        0.002,
        3,
      )
      if (i % 3 === 0) {
        mesh(deck, new T.TorusGeometry(0.052, 0.021, 5, 9), rope, x + 0.12, 0.035, dir * 1.46).rotation.x =
          1.17
        branch(deck, rope, V(x + 0.12, 0.029, 1.46 * dir), V(x + 0.18, -0.043, 1.79 * dir), 0.023, 0.015)
      }
    }
    for (let k = 0; k < 4; k++) {
      const z = cos(i * 7 + k * 3.8) * 1.16
      const a = 0.62 * sin(i + k * 1.7)
      const scar = box(
        deck,
        timber,
        x + radius * sin(a),
        radius * (cos(a) - 1),
        z,
        0.014,
        0.006,
        0.28 + 0.2 * cos(i + k),
      )
      scar.rotation.z = -a
    }
  }
  for (const dir of [-1, 1]) {
    box(deck, timber, 0, -0.335, dir * 1.47, 4.26, 0.13, 0.224)
    box(deck, wood[4], 0, 0.026, dir * 1.48, 4.15, 0.069, 0.129)
    for (let i = -3; i <= 3; i++) cylinder(deck, ink, i * 0.64, 0.067, dir * 1.48, 0.027, 0.023, 0.017, 7)
  }
}

export function buoyancy() {
  let heave = 0,
    side = 0,
    pitch = 0,
    roll = 0,
    spinX = 0,
    spinZ = 0
  const center = V(),
    zero = V()
  function reset() {
    heave = side = pitch = roll = spinX = spinZ = 0
  }
  // Four float samples, damped springs and a weight-sensitive lateral rudder.
  // Rapier handles hull clearance, contacts with the deck and passenger motion.
  function move(
    dt: number,
    time: number,
    deck: T.Group,
    f: Floor,
    z: number,
    rider: T.Vector3 | undefined,
    obstacles: R.Collider[],
  ) {
    const dx = rider ? clamp(rider.x - f.x, -1.95, 1.95) : 0
    const dz = rider ? clamp(rider.z - f.z, -2.2, 2.2) : 0
    const left = surface(f.x - 1.54, z, time),
      right = surface(f.x + 1.54, z, time)
    const bow = surface(f.x, z - 1.95, time),
      stern = surface(f.x, z + 1.95, time)
    const height = (left + right + bow + stern) * 0.25 + 0.298 - (rider ? 0.041 : 0)
    heave += ((height - f.y) * 43 - heave * 5.6) * dt
    spinX += (((bow - stern) * 0.238 + dz * 0.012 - pitch) * 26 - spinX * 5.4) * dt
    spinZ += (((right - left) * 0.298 - dx * 0.016 - roll) * 26 - spinZ * 5.4) * dt
    side += (dx * 1.8 + 0.29 * sin(time * 1.72) - f.x * 1.43 - side * (1.85 + 0.09 * Math.abs(side))) * dt
    let x = f.x + side * dt
    const y = f.y + heave * dt
    // The fixed landing path stays open. Slide along the bank at the steering limit.
    for (const rock of obstacles) {
      const sweep = f.body.castShape(
        V(x - f.x, y - f.y, z - f.z),
        rock.shape,
        rock.translation(),
        rock.rotation(),
        zero,
        0.05,
        1,
        true,
      )
      if (sweep) {
        spinZ += 0.043 * side
        side = -side * 0.24
        x = f.x - Math.sign(rock.translation().x) * 0.026
      }
    }
    pitch = clamp(pitch + spinX * dt, -0.041, 0.041)
    roll = clamp(roll + spinZ * dt, -0.048, 0.048)
    deck.rotation.set(pitch, 0, roll)
    deck.position.set(x, y, z)
    center.set(0, -0.21, 0).applyQuaternion(deck.quaternion).add(deck.position)
    f.body.setTranslation(center)
    f.body.setRotation(deck.quaternion)
    return deck.position
  }
  return { move, reset }
}
