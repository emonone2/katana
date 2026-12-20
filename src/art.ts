import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const { sin, cos, PI } = Math
export const { clamp, lerp, damp, smoothstep } = T.MathUtils
let seed = 5835
export function rand(a = 0, b = 1) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return a + ((b - a) * seed) / 4294967296
}
export function paint(size: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  draw(canvas.getContext('2d')!)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 1
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  return tex
}

// Broad translucent washes, dry brush marks, narrow grain and fine paper noise.
function wash(kind: 'rock' | 'grain' | 'wall' | 'linen') {
  return paint(512, (c) => {
    c.fillStyle = '#edebe6'
    c.fillRect(0, 0, 512, 512)
    for (let n = 4; n <= 256; n *= 2) {
      const s = document.createElement('canvas')
      s.width = n
      s.height = kind === 'wall' ? n / 4 : kind === 'grain' ? n * 2 : n
      const pen = s.getContext('2d')!
      for (let i = 0; i < n; i++)
        for (let j = 0; j < s.height; j++) {
          pen.fillStyle = 'rgba(43,37,31,' + rand(0, 0.18) + ')'
          pen.fillRect(i, j, 1, 1)
        }
      c.drawImage(s, 0, 0, 512, 512)
    }
    if (kind === 'wall') {
      c.translate(512, 0)
      c.rotate(PI / 2)
    }
    for (let i = 0; i < 1800; i++) {
      const x = rand(-255, 500),
        y = rand(0, 512)
      const len = rand(10, 340)
      c.strokeStyle = i % 3 === 0 ? '#ffffeb' : '#211d1f'
      c.globalAlpha = rand(0.02, kind === 'linen' ? 0.08 : 0.26)
      c.lineWidth = rand(0.3, kind === 'wall' ? 14 : 1.9)
      if (kind === 'rock') {
        c.lineWidth = rand(0.15, 1)
        c.globalAlpha *= 0.6
      }
      const angle = kind === 'rock' ? rand(-3, 3) : rand(-0.013, 0.013)
      c.beginPath()
      c.moveTo(x, y)
      for (let k = 0; k < 14; k++)
        c.lineTo(x + (len * k) / 14, y + sin(angle) * k * 2 + sin(k * 0.45) * rand(0, 2))
      c.stroke()
    }
    if (kind === 'rock' || kind === 'wall') {
      for (let i = 0; i < 14; i++) {
        let x = rand(0, 450),
          y = rand(0, 512)
        c.strokeStyle = '#1b1821'
        const slope = kind === 'rock' ? rand(-1, 1) : 0
        for (let j = 0; j < 19; j++) {
          c.globalAlpha = rand(0.18, 0.7)
          c.lineWidth = rand(0.1, 2.7) * (1 - j / 20)
          c.beginPath()
          c.moveTo(x, y)
          x += rand(-4, 18)
          y += rand(-6, 6) + slope * 8
          c.lineTo(x, y)
          c.stroke()
        }
      }
    }
    c.resetTransform()
    c.globalAlpha = 1
    const pixels = c.getImageData(0, 0, 512, 512)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const s = rand(-17, 17) + (kind === 'linen' && i % 12 === 0 ? -26 : 0)
      for (let j = 0; j < 3; j++) pixels.data[i + j] += s
    }
    c.putImageData(pixels, 0, 0)
  })
}
function cliffWash() {
  const texture = wash('wall')
  const c = texture.image.getContext('2d') as CanvasRenderingContext2D
  c.fillStyle = '#dbdbd8ab'
  c.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 65; i++) {
    const x = rand(-64, 512),
      w = rand(3, 89)
    const shape = new Path2D()
    shape.moveTo(x, 0)
    for (let j = 0; j < 13; j++) shape.lineTo(x + rand(-10, 10) + sin(j) * 11, j * 47)
    shape.lineTo(x + w, 512)
    for (let j = 12; j >= 0; j--) shape.lineTo(x + w + rand(-11, 11) + sin(j) * 12, j * 47)
    shape.closePath()
    c.fillStyle = chooseColor()
    c.globalAlpha = rand(0.04, 0.28)
    c.fill(shape)
  }
  function chooseColor() {
    return rand() < 0.46 ? '#231f27' : '#edeae0'
  }
  for (let i = 0; i < 24; i++) {
    let x = rand(0, 512),
      y = rand(-120, 425)
    for (let j = 0; j < 15; j++) {
      c.beginPath()
      c.moveTo(x, y)
      x += rand(-12, 12)
      y += rand(2, 23)
      c.lineTo(x, y)
      c.globalAlpha = rand(0.3, 0.72)
      c.strokeStyle = '#171721'
      c.lineWidth = rand(0.63, 3.8) * (1 - j / 16)
      c.stroke()
    }
  }
  return texture
}
const grain = wash('grain'),
  rock = wash('rock'),
  wall = cliffWash(),
  linen = wash('linen')
// Derive wrapped tangent normals and roughness/metal wear from the same
// brush strokes as the albedo. Share maps across tints and rig instances.
const relief = new Map<T.Texture, { normal: T.Texture; finish: T.Texture }>()
function detail(map: T.Texture) {
  if (!relief.has(map)) {
    const canvas = map.image as HTMLCanvasElement
    const size = canvas.width
    const pixels = canvas.getContext('2d')!.getImageData(0, 0, size, size).data
    const height = (x: number, y: number) => pixels[4 * (((x + size) % size) + size * ((y + size) % size))]
    const normal = paint(size, (c) => {
      const image = c.createImageData(size, size)
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const i = 4 * (x + size * y)
          image.data[i] = 128 + (height(x - 1, y) - height(x + 1, y)) * 0.68
          image.data[i + 1] = 128 + (height(x, y + 1) - height(x, y - 1)) * 0.68
          image.data[i + 2] = image.data[i + 3] = 255
        }
      c.putImageData(image, 0, 0)
    })
    const finish = paint(size, (c) => {
      const image = c.createImageData(size, size)
      for (let i = 0; i < pixels.length; i += 4) {
        image.data[i + 1] = 255 - pixels[i] * 0.21
        image.data[i + 2] = 166 + pixels[i] * 0.47
        image.data[i + 3] = 255
      }
      c.putImageData(image, 0, 0)
    })
    normal.colorSpace = finish.colorSpace = T.NoColorSpace
    relief.set(map, { normal, finish })
  }
  return relief.get(map)!
}
export function mat(color: number, map?: T.Texture, bump = 0.012) {
  const maps = map && [grain, rock, linen, wall].includes(map as T.CanvasTexture) ? detail(map) : undefined
  return new T.MeshStandardMaterial({
    color,
    roughnessMap: maps?.finish ?? null,
    normalMap: maps?.normal ?? null,
    normalScale: new T.Vector2(bump * 17, bump * 17),
    roughness: 0.91,
    map: map ?? null,
    bumpMap: maps ? null : (map ?? null),
    bumpScale: bump,
  })
}
export const ink = mat(0x1c1920),
  timber = mat(0x754736, grain),
  lacquer = mat(0xd33b21, grain)
export const gold = mat(0xd6a150),
  paper = mat(0xfff1cf, linen),
  rope = mat(0xc79f72, grain)
export const strata = mat(0xadaaa3, wall, 0.039),
  darkRock = mat(0x656673, wall, 0.031)
export const stone = mat(0xe0dacd, rock, 0.048),
  snow = mat(0xf1f5ff)
export const cloth = (color: number) => mat(color, linen)
export const wood = [0xdec3a4, 0xc1a48c, 0xd0b896, 0xb29982, 0x947867].map((c) => mat(c, grain, 0.025))
gold.metalness = 0.72
gold.roughness = 0.32
export const choose = <T>(array: T[]) => array[Math.floor(rand(0, array.length))]
export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}
export function mesh(parent: T.Object3D, geo: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) {
  const obj = new T.Mesh(geo, m)
  obj.position.set(x, y, z)
  obj.castShadow = obj.receiveShadow = true
  parent.add(obj)
  return obj
}
const cube = new T.BoxGeometry()
const sphere = new T.SphereGeometry(1, 12, 9)
const smallSphere = new T.SphereGeometry(1, 7, 5)
export function box(
  parent: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const o = mesh(parent, cube, m, x, y, z)
  o.scale.set(w, h, d)
  return o
}
export function oval(
  parent: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const o = mesh(parent, Math.min(w, h, d) < 0.054 ? smallSphere : sphere, m, x, y, z)
  o.scale.set(w, h, d)
  return o
}
export function cylinder(
  parent: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  top: number,
  bottom: number,
  h: number,
  segments = 12,
) {
  return mesh(parent, new T.CylinderGeometry(top, bottom, h, segments), m, x, y, z)
}
const up = V(0, 1, 0)
export function branch(
  parent: T.Object3D,
  m: T.Material,
  a: T.Vector3,
  b: T.Vector3,
  r: number,
  end = r,
  n = 7,
) {
  const o = cylinder(parent, m, 0, 0, 0, end, r, a.distanceTo(b), n)
  o.position.lerpVectors(a, b, 0.5)
  o.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize())
  return o
}
export function line(parent: T.Object3D, m: T.Material, points: T.Vector3[], r: number, n = 5) {
  const path = new T.CatmullRomCurve3(points)
  return mesh(
    parent,
    new T.TubeGeometry(path, points.length > 120 ? points.length : points.length * 2, r, n),
    m,
  )
}
export function profile(parent: T.Object3D, m: T.Material, rings: number[][], n = 20) {
  return mesh(
    parent,
    new T.LatheGeometry(
      rings.map(([r, y]) => new T.Vector2(r, y)),
      n,
    ),
    m,
  )
}

// Bake stationary geometry per landmark. Each material needs only one draw per section.
export function batch(g: T.Group) {
  const buckets = new Map<T.Material, T.BufferGeometry[]>()
  g.updateWorldMatrix(true, true)
  const base = g.matrixWorld.clone().invert()
  g.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return
    const geo = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone()
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(base, obj.matrixWorld))
    if (!geo.attributes.uv)
      geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2))
    if (!buckets.has(obj.material)) buckets.set(obj.material, [])
    buckets.get(obj.material)!.push(geo)
  })
  g.clear()
  for (const [m, geos] of buckets) {
    const combined = mesh(g, mergeGeometries(geos), m)
    combined.castShadow = !m.transparent
    combined.matrixAutoUpdate = false
    combined.updateMatrix()
    for (const geo of geos) geo.dispose()
  }
  return g
}

export const contactMap = paint(128, (c) => {
  const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, '#171122ed')
  gradient.addColorStop(0.56, '#231d2970')
  gradient.addColorStop(1, '#211d2a00')
  c.fillStyle = gradient
  c.fillRect(0, 0, 128, 128)
})
export function shade(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  opacity = 0.65,
) {
  const mat = new T.MeshBasicMaterial({ map: contactMap, transparent: true, depthWrite: false, opacity })
  const o = mesh(parent, new T.PlaneGeometry(w, d), mat, x, y + 0.014, z)
  o.rotation.x = -PI / 2
  o.castShadow = o.receiveShadow = false
  return o
}
