import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {
  V,
  group,
  stone,
  ink,
  gold,
  timber,
  batch,
  cylinder,
  mesh,
  clamp,
  smoothstep,
  lerp,
  sin,
  PI,
} from './art'

type Cut = 'swing' | 'heavy' | 'counter'
export class Swing {
  age = 1
  combo = 0
  duration = 0.62
  kind: Cut = 'swing'
  side = 0
  queued?: { kind: Cut; side: number }
  get cue() {
    return this.kind === 'swing' && this.combo ? 'combo' : this.kind
  }
  get power() {
    return this.kind === 'counter' ? 78 : this.kind === 'heavy' ? 64 : this.combo === 2 ? 52 : 34
  }
  connected = new Set<R.Collider>()
  get active() {
    return this.age < this.duration
  }
  get phase() {
    return clamp(this.age / this.duration, 0, 1)
  }
  get cutting() {
    return this.phase >= 0.28 && this.phase <= 0.74
  }
  begin(kind: Cut = 'swing', side = 0) {
    if (this.active) {
      if (this.phase > 0.28 && this.phase < 0.92 && this.combo < 2 && this.kind !== 'heavy')
        this.queued = { kind, side }
      return
    }
    this.age = 0
    this.connected.clear()
    this.kind = kind
    this.side = side
    this.duration = kind === 'heavy' ? 0.94 : kind === 'counter' ? 0.42 : this.combo === 2 ? 0.71 : 0.59
  }
  tick(dt: number) {
    const before = this.phase
    this.age += dt
    if (!this.active) {
      if (this.queued) {
        this.combo++
        const { kind, side } = this.queued
        this.queued = undefined
        this.begin(kind, side)
      } else this.combo = 0
    }
    return before < 0.27 && this.phase >= 0.27
  }
  reset() {
    this.queued = undefined
    this.kind = 'swing'
    this.side = 0
    this.age = 1
    this.combo = 0
    this.connected.clear()
  }
}

const steel = new T.MeshStandardMaterial({
  color: 0xccd7e1,
  metalness: 0.81,
  metalnessMap: stone.roughnessMap,
  roughnessMap: stone.roughnessMap,
  roughness: 0.22,
  emissive: 0x495459,
  side: T.DoubleSide,
})
const edge = new T.MeshBasicMaterial({ color: 0xfffbdf, side: T.DoubleSide })
const bladeLength = 1.12
export function katana(hips: T.Bone, hand: T.Bone, wrap: T.Material) {
  const mount = group(hips, -0.18, 0.079, 0.009)
  mount.rotation.set(-1.16, 0, -0.39)
  cylinder(mount, ink, 0, -0.435, 0, 0.039, 0.026, 1.15)
  for (const y of [-1, -0.97, 0.113]) cylinder(mount, gold, 0, y, 0, 0.043, 0.042, 0.024)
  const weapon = group(mount, 0, 0.246, 0)
  cylinder(weapon, gold, 0, -0.133, 0, 0.091, 0.09, 0.024, 20)
  cylinder(weapon, timber, 0, 0.014, 0, 0.028, 0.032, 0.31)
  for (let j = 0; j < 8; j++)
    cylinder(weapon, wrap, 0, -0.107 + j * 0.036, 0, 0.032, 0.033, 0.011).rotation.z = 0.41
  cylinder(weapon, gold, 0, 0.17, 0, 0.031, 0.031, 0.028)
  batch(weapon)
  const blade = group(weapon, 0, -0.14, 0)
  for (const strip of [0, 1]) {
    const geo = new T.PlaneGeometry(1, 1, 1, 16)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const k = Math.floor(i / 2) / 16
      const width = (1 - k * 0.32) * (1 - smoothstep(k, 0.91, 1))
      const x = [-0.029, 0.011, 0.024][strip + (i % 2)]
      pos.setXYZ(i, x * width + 0.062 * k * k, -k * bladeLength, 0)
    }
    geo.computeVertexNormals()
    mesh(blade, geo, strip ? edge : steel)
  }
  const swing = new Swing()
  let drawn = false
  const start = V(),
    end = V(),
    mid = V()
  const handWorld = new T.Quaternion()
  function pose(root: T.Group, chest: T.Bone, shoulder: T.Bone, elbow: T.Bone, block: boolean) {
    const show = swing.active || block
    if (show !== drawn) {
      drawn = show
      if (show) {
        hand.add(weapon)
        weapon.position.set(0, -0.035, 0)
      } else {
        mount.add(weapon)
        weapon.position.set(0, 0.246, 0)
        weapon.quaternion.identity()
      }
    }
    blade.visible = show
    if (!show) return
    const u = swing.phase
    const cut = smoothstep(u, 0.24, 0.73)
    const wind = smoothstep(u, 0, 0.26)
    const blend = block ? 1 : smoothstep(u, 0, 0.18) * (1 - smoothstep(u, 0.76, 1))
    const side = swing.side || (swing.combo === 1 ? -1 : 1)
    const heavy = swing.kind === 'heavy'
    const sweep = block ? -0.63 : side * (wind * 1.18 - 2.34 * cut) * (heavy ? 0.49 : 1)
    const height = block ? 0.88 : heavy ? lerp(1.19, -0.86, cut) : lerp(0.63, -0.31, cut)
    chest.rotation.y -= sweep * 0.45 * blend
    chest.rotation.x -= sin(cut * PI) * 0.13 * blend
    shoulder.rotation.x = lerp(shoulder.rotation.x, 1.44 + 0.14 * wind, blend)
    shoulder.rotation.z = lerp(shoulder.rotation.z, sweep * 0.79, blend)
    elbow.rotation.x = lerp(elbow.rotation.x, block ? 0.76 : 0.22 + 0.79 * Math.abs(cut - 0.5), blend)
    const aim = V(Math.sin(sweep) * Math.cos(height), Math.sin(height), -Math.cos(sweep) * Math.cos(height))
    aim.applyQuaternion(root.quaternion)
    hand.getWorldQuaternion(handWorld)
    weapon.quaternion.setFromUnitVectors(V(0, -1, 0), aim).premultiply(handWorld.invert())
    blade.updateWorldMatrix(true, false)
    start.set(0, 0, 0).applyMatrix4(blade.matrixWorld)
    mid.set(0.016, -bladeLength / 2, 0).applyMatrix4(blade.matrixWorld)
    end.set(0.062, -bladeLength, 0).applyMatrix4(blade.matrixWorld)
  }
  // The two chords share the bent blade's model coordinates, including its animated wrist transform.
  function contact(collider: R.Collider) {
    if (!swing.cutting || !drawn || swing.connected.has(collider)) return
    for (const [from, to] of [
      [start, mid],
      [mid, end],
    ]) {
      const ray = new R.Ray(from, to.clone().sub(from))
      const hit = collider.castRay(ray, 1, true)
      if (hit >= 0 && hit <= 1) {
        swing.connected.add(collider)
        return from.clone().lerp(to, hit)
      }
    }
  }
  function clash(other: { start: T.Vector3; end: T.Vector3 }) {
    if (!swing.cutting || !drawn) return
    const segment = new T.Line3(other.start, other.end)
    const sample = V(),
      closest = V()
    for (let i = 0; i <= 12; i++) {
      sample.lerpVectors(start, end, i / 12)
      segment.closestPointToPoint(sample, true, closest)
      if (closest.distanceToSquared(sample) < 0.028) return closest
    }
  }
  return { pose, swing, contact, start, end, clash }
}

// Sample the animated blade in world space at physics frequency.
export function trail(scene: T.Scene, sword: ReturnType<typeof katana>) {
  const geo = new T.BufferGeometry()
  const vertices = new T.Float32BufferAttribute(new Float32Array(8 * 6), 3)
  const indices = []
  for (let i = 0; i < 14; i += 2) indices.push(i, i + 1, i + 2, i + 1, i + 2, i + 3)
  geo.setIndex(indices)
  geo.setAttribute('position', vertices)
  const material = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
  })
  const ribbon = mesh(scene, geo, material)
  ribbon.frustumCulled = ribbon.visible = ribbon.castShadow = false
  let count = 0
  return () => {
    const { swing, start, end } = sword
    if (!swing.cutting) {
      count = 0
      ribbon.visible = false
      return
    }
    vertices.array.copyWithin(6, 0, 42)
    start.toArray(vertices.array, 0)
    end.toArray(vertices.array, 3)
    vertices.needsUpdate = true
    count = Math.min(8, count + 1)
    geo.setDrawRange(0, (count - 1) * 6)
    material.color.set(swing.kind === 'counter' ? 0xffc362 : 0xbbecff)
    material.opacity = 0.32 * sin((PI * (swing.phase - 0.28)) / 0.46)
    ribbon.visible = count > 1
  }
}
