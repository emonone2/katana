import * as T from 'three'
import { V, cos, sin, damp, paint } from './art'
import { breeze } from './wind'
import type { Soundscape } from './audio'

// Small colonies stay anchored to the verges as the camera moves past.
export function wildlife(scene: T.Scene, audio: Soundscape, camera: T.Camera) {
  const glow = paint(64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, '#ffffda')
    g.addColorStop(0.16, '#edff9bdd')
    g.addColorStop(1, '#ceff6500')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  })
  const lights = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: glow,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    96,
  )
  const wings = new T.InstancedMesh(
    new T.CircleGeometry(0.066, 7).translate(0.06, 0, 0),
    new T.MeshStandardMaterial({ side: T.DoubleSide, color: 0xffc861, emissive: 0x522109 }),
    48,
  )
  lights.frustumCulled = wings.frustumCulled = false
  scene.add(lights, wings)
  const sites = [
    V(2, 1, -11),
    V(-4, 4.5, -25),
    V(3, 4.5, -30),
    V(-3, 9, -41),
    V(4, 9, -43),
    V(-4, 10, -66),
    V(3, 10, -74),
    V(-3, 10, -113),
  ]
  const colonies = sites.map((base) => ({ base, flight: 0 }))
  const dummy = new T.Object3D()
  return (p: T.Vector3, t: number, dt: number, night: number, rain: number, q: number) => {
    let n = 0,
      m = 0
    for (const colony of colonies) {
      const { base } = colony
      const d = base.distanceTo(p)
      if (d > 22) continue
      const startled = d < 2.4
      if (startled && colony.flight < 0.05 && night < 0.4 && rain < 0.4) audio.at('flap', base)
      colony.flight = damp(colony.flight, Number(startled), startled ? 4 : 1, dt)
      const escape = colony.flight
      for (let i = 0; i < 9 + q * 5; i++) {
        const a = i * 7.53 + base.z
        const u = a + t * (0.39 + 0.21 * sin(i))
        dummy.position.set(
          base.x + sin(a) * 1.9 + sin(u) + escape * Math.sign(base.x) + breeze.value * 0.15,
          base.y + 1.02 + 0.39 * cos(u * 2) + 0.47 * cos(a) + escape * 1.4,
          base.z + cos(a) * 2.7 + sin(u * 2),
        )
        if (night > 0.03 && n < 96) {
          dummy.quaternion.copy(camera.quaternion)
          dummy.scale.setScalar((0.19 + 0.14 * sin(t * 3 + a)) * night * (1 - rain * 0.8))
          dummy.updateMatrix()
          lights.setMatrixAt(n++, dummy.matrix)
        }
        if (i < 3 && night < 0.8 && rain < 0.7) {
          dummy.scale.setScalar((1 - night) * (1 - rain))
          for (const sign of [-1, 1]) {
            dummy.rotation.set(1.3, u, sign * (1.1 + 0.8 * sin(t * 29 + a)), 'YXZ')
            dummy.updateMatrix()
            wings.setMatrixAt(m++, dummy.matrix)
          }
        }
      }
    }
    lights.count = n
    wings.count = m
    lights.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true
  }
}
