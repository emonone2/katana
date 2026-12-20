import { paving } from './path'
import { sway } from './wind'
import * as T from 'three'
import {
  batch,
  PI,
  V,
  rand,
  choose,
  cos,
  sin,
  mat,
  group,
  box,
  branch,
  mesh,
  oval,
  cylinder,
  profile,
  line,
  paint,
  shade,
  darkRock,
  strata,
  ink,
  rope,
  paper,
  stone,
  timber,
  wood,
  lacquer,
  gold,
} from './art'

const bark = mat(0x38282a)
const foliage = paint(512, (c) => {
  // Loose combs of needles around overlapping lobes.
  for (let i = 0; i < 88; i++) {
    const angle = rand(0, 2 * PI),
      size = rand(0, 1) ** 0.55
    const x = 256 + cos(angle) * size * 178,
      y = 268 + sin(angle) * size * 141 + Math.abs(x - 256) * 0.34
    for (let k = 0; k < 52; k++) {
      const a = rand(0, 2 * PI),
        r = rand(0, 55)
      const dx = x + cos(a) * r,
        dy = y + sin(a) * r * 0.79
      c.fillStyle = choose(['#14171a', '#252829', '#303431', '#181e20', '#11141b'])
      c.globalAlpha = rand(0.54, 1)
      c.beginPath()
      c.ellipse(dx, dy, rand(5, 19), rand(2, 11), rand(-0.5, 0.5), 0, 2 * PI)
      c.fill()
      c.strokeStyle = c.fillStyle
      for (let j = 0; j < 6; j++) {
        c.beginPath()
        c.lineWidth = rand(0.65, 2.5)
        c.moveTo(dx, dy)
        c.lineTo(dx + rand(-18, 18), dy + rand(-26, 5))
        c.stroke()
      }
    }
  }
})
const leaves = new T.MeshBasicMaterial({ map: foliage, alphaTest: 0.38, side: T.DoubleSide })
const twig = timber.clone()
const canopy = '.075*(1.+.28*sin(at.y*2.))'
for (const material of [leaves, twig]) sway(material, canopy)
sway(paper, '.092*(1.-uv.y)')
const cord = rope.clone()
sway(cord, '.036*(1.-smoothstep(1.,2.68,abs(position.x)))')
const moss = mat(0x51513e)
const sprig = new T.PlaneGeometry()
export function pine(g: T.Group, x: number, y: number, z: number, scale = 1, angle = 0) {
  const p = group(g, x, y, z)
  p.rotation.y = angle
  p.scale.setScalar(scale)
  function bough(a: T.Vector3, b: T.Vector3, r: number, t: number) {
    branch(p, r < 0.06 && t < 0.06 ? twig : bark, a, b, r, t, r < 0.06 ? 4 : 7)
    if (r < 0.06) return
    branch(
      p,
      timber,
      a.clone().add(V(-r * 0.72, 0.04, r * 0.36)),
      b.clone().add(V(-t * 0.7, 0, t * 0.32)),
      r * 0.28,
      t * 0.26,
      5,
    )
  }
  const spine = [
    V(),
    V(-0.28, 0.62, 0.1),
    V(-0.2, 1.11, 0.02),
    V(0.46, 1.64, -0.1),
    V(0.69, 2.02),
    V(0.66, 2.38),
    V(0.28, 2.8),
    V(0.22, 3.14),
    V(0.64, 3.48),
    V(0.85, 3.9),
  ]
  for (let i = 0; i < 9; i++) {
    bough(spine[i], spine[i + 1], 0.32 - i * 0.032, 0.29 - i * 0.031)
    if (i < 6) oval(p, bark, ...spine[i].toArray(), 0.31 - i * 0.032, 0.23, 0.31 - i * 0.032)
    const a = i * 2.4
    if (i < 5) bough(V(cos(a) * 1.15, -0.06, sin(a) * 1.15), spine[1], 0.022, 0.19)
  }
  const tier = [
    [2, -2.35, 1.96, 0.35],
    [3, 2.6, 2.48, 0.25],
    [5, 1.8, 3.04, -1.1],
    [6, -1.59, 3.29, -0.6],
    [7, -0.5, 3.68, 0.4],
    [8, 1.83, 3.64, 0.28],
    [9, 0.76, 4.11, 0],
  ]
  for (const [j, xx, yy, zz] of tier) {
    const start = spine[j],
      end = V(xx, yy, zz)
    const mid = start
      .clone()
      .lerp(end, 0.58)
      .add(V(0.03, -0.21, 0.06))
    bough(start, mid, 0.13 - j * 0.008, 0.074)
    for (let i = 0; i < 5; i++) {
      const t = end.clone().add(V(rand(-0.88, 0.9), rand(-0.23, 0.29), rand(-0.68, 0.68)))
      const q = mid
        .clone()
        .lerp(t, 0.6)
        .add(V(0, -0.13, 0))
      bough(mid, q, 0.049, 0.03)
      bough(q, t, 0.032, 0.013)
      for (let k = 0; k < 2; k++) {
        const o = mesh(p, sprig, leaves, t.x, t.y + 0.16, t.z)
        o.scale.set(rand(1.55, 2.15), rand(0.82, 1.37), 1)
        o.rotation.set(rand(-0.35, 0.3), (k * PI) / 2 + rand(-0.45, 0.45), rand(-0.15, 0.15))
      }
    }
  }
}

for (const material of [strata, darkRock]) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying float vHeight;\n' +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvHeight=(modelMatrix*vec4(transformed, 1.)).y;',
      )
    shader.fragmentShader =
      'varying float vHeight;\n' +
      shader.fragmentShader.replace(
        '#include <fog_fragment>',
        `
      #include <fog_fragment>
      float cloud = smoothstep(5., 18., cameraPosition.y-vHeight);
      gl_FragColor.rgb = mix(gl_FragColor.rgb,fogColor,cloud);
    `,
      )
  }
}
const cragMaterials = [strata, darkRock].map((m) => {
  const clone = m.clone()
  clone.vertexColors = true
  clone.onBeforeCompile = m.onBeforeCompile
  return clone
})
// Fractured columns, with irregular exposed brows and darker eroded seams.
export function crag(
  g: T.Group,
  x: number,
  y: number,
  z: number,
  rx: number,
  rz: number,
  height: number,
  dark = false,
) {
  const pts: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const n = 12
  const ridges = Array.from({ length: n }, () => rand(0.76, 1.19))
  const bands = [
    [0, 0.64],
    [0.055, 0.91],
    [0.18, 1],
    [0.49, 1.04],
    [0.78, 1.09],
    [1, 1.25],
  ]
  for (let j = 0; j < bands.length; j++) {
    const [depth, r] = bands[j]
    for (let i = 0; i <= n; i++) {
      const angle = (i / n) * 2 * PI,
        size = r * ridges[i % n]
      pts.push(
        cos(angle) * size * rx + sin(j * 1.36) * rx * 0.086,
        -height * depth + cos(angle * 4 + j) * 0.18,
        sin(angle) * size * rz,
      )
      const tone = (j === 0 ? 1.35 : j === 1 ? 1 : j === 2 ? 0.69 : j === 5 ? 0.4 : 0.86) * ridges[i % n]
      colors.push(tone, tone, tone)
      uv.push((i / n) * 1.37 + sin(j + i) * 0.018, 1 - depth * 2.4)
      const a = j * (n + 1) + i
      if (i < n && j > 0) indices.push(a, a - n - 1, a + 1, a + 1, a - n - 1, a - n)
      if (i > 0 && i < n - 1 && j === 0) indices.push(0, i + 1, i)
    }
  }
  const geo = new T.BufferGeometry()
  for (const [name, array, stride] of [
    ['position', pts, 3],
    ['color', colors, 3],
    ['uv', uv, 2],
  ] as const)
    geo.setAttribute(name, new T.Float32BufferAttribute(array, stride))
  geo.setIndex(indices)
  const faces = geo.toNonIndexed()
  faces.computeVertexNormals()
  mesh(g, faces, cragMaterials[Number(dark)], x, y, z)
}
const pebble = new T.DodecahedronGeometry(1, 0)
export function verge(g: T.Group, x: number, y: number, z: number, r = 1) {
  for (let i = 0; i < 11; i++) {
    const size = rand(0.066, 0.27) * r
    const o = mesh(
      g,
      pebble,
      choose([strata, darkRock, moss]),
      x + rand(-0.6, 0.6) * r,
      y + size * 0.18,
      z + rand(-0.56, 0.56) * r,
    )
    o.scale.set(size * 1.6, size * 0.69, size)
    o.rotation.y = rand(0, 6)
  }
  for (let i = 0; i < 22; i++) {
    const a = V(x + rand(-0.5, 0.5) * r, y, z + rand(-0.39, 0.39) * r)
    branch(
      g,
      choose([moss, bark]),
      a,
      a.clone().add(V(rand(-0.24, 0.24), rand(0.12, 0.47), rand(-0.16, 0.16)).multiplyScalar(r)),
      0.024 * r,
      0.001,
      3,
    )
  }
}
export function lantern(parent: T.Group, x: number, y: number, z: number, scale = 1) {
  const g = group(parent, x, y, z)
  g.scale.setScalar(scale)
  shade(g, 0, 0, 0, 1.7, 1.6)
  profile(
    g,
    strata,
    [
      [0, 0],
      [0.5, 0],
      [0.5, 0.13],
      [0.32, 0.23],
      [0.22, 0.29],
      [0.14, 0.81],
      [0.31, 0.89],
      [0.39, 0.96],
      [0.39, 1.04],
      [0, 1.04],
    ],
    8,
  )
  const light = new T.MeshBasicMaterial({
    color: 0xffbb56,
    transparent: true,
    opacity: 0.66,
    depthWrite: false,
  })
  box(g, light, 0, 1.29, 0, 0.45, 0.54, 0.45)
  for (const i of [-1, 1]) for (const j of [-1, 1]) box(g, ink, 0.24 * i, 1.32, 0.24 * j, 0.06, 0.6, 0.06)
  profile(
    g,
    darkRock,
    [
      [0, 1.54],
      [0.61, 1.54],
      [0.57, 1.63],
      [0.27, 1.76],
      [0.12, 1.92],
      [0, 1.92],
    ],
    4,
  ).rotation.y = PI / 4
  oval(g, strata, 0, 1.96, 0, 0.1, 0.13, 0.1)
  return { light, at: V(x, y + 1.29 * scale, z) }
}
export function torii(parent: T.Group, x: number, y: number, z: number, k = 1) {
  const g = group(parent, x, y, z)
  g.scale.setScalar(k)
  for (const side of [-1, 1]) {
    const px = side * 2.8
    shade(g, px, 0, 0, 2.5, 1.8)
    cylinder(g, darkRock, px, 0.2, 0, 0.49, 0.62, 0.4, 8)
    const post = group(g, px, 0.38, 0)
    post.rotation.z = side * 0.048
    cylinder(post, lacquer, 0, 2.62, 0, 0.25, 0.33, 5.24, 24)
    cylinder(post, ink, 0, 0.48, 0, 0.36, 0.36, 0.97, 24)
    for (const h of [0.94, 3.76, 4.96]) {
      cylinder(post, ink, 0, h, 0, 0.356, 0.356, 0.15)
      cylinder(post, gold, 0, h + 0.082, 0, 0.356, 0.356, 0.035)
    }
    box(post, ink, 0, 5.09, 0, 0.87, 0.22, 0.78)
    box(post, lacquer, 0, 5.27, 0, 1.2, 0.2, 0.86)
  }
  box(g, lacquer, 0, 4.45, 0, 7.53, 0.37, 0.42)
  box(g, ink, 0, 4.65, 0, 7.55, 0.07, 0.46)
  box(g, lacquer, 0, 5.07, 0, 0.48, 1.22, 0.42)
  box(g, gold, 0, 5.04, 0.27, 0.66, 1.13, 0.1)
  box(g, ink, 0, 5.04, 0.34, 0.59, 1.06, 0.08)
  for (let i = 0; i < 3; i++) box(g, gold, 0, 4.86 + i * 0.17, 0.39, 0.19, 0.19, 0.025).rotation.z = PI / 4
  for (let i = -12; i <= 12; i++) {
    const bend = 0.65 * (i / 12) ** 4
    const roof = group(g, i * 0.377, 5.76 + bend, 0)
    roof.rotation.z = 0.54 * (i / 12) ** 3
    box(roof, lacquer, 0, -0.19, 0, 0.49, 0.31, 0.72)
    box(roof, ink, 0, 0.067, 0, 0.5, 0.23, 0.88)
    box(roof, timber, 0, 0.22, 0, 0.49, 0.09, 0.98)
    box(roof, ink, 0, 0.32, 0, 0.48, 0.13, 1.06)
  }
  const pos = (t: number) => V(2.68 * t, 3.55 + 0.61 * t * t, 0.32)
  for (let j = 0; j < 3; j++) {
    const pts = Array.from({ length: 121 }, (_, i) => {
      const angle = i * 1.52 + (j * 2 * PI) / 3
      return pos(i / 60 - 1).add(V(0, cos(angle) * 0.038, sin(angle) * 0.038))
    })
    line(g, cord, pts, 0.042)
  }
  for (let i = -3; i <= 3; i++) {
    const flag = group(g, ...pos(i / 3.9).toArray())
    flag.rotation.z = rand(-0.18, 0.18)
    if (i % 2 === 0) {
      cylinder(flag, gold, 0, -0.22, 0, 0.045, 0.098, 0.44)
      cylinder(flag, ink, 0, -0.135, 0, 0.065, 0.066, 0.048)
    } else
      for (let j = 0; j < 4; j++) {
        box(flag, paper, (j % 2) * 0.077, -0.1 - j * 0.145, 0, 0.125, 0.235, 0.025).rotation.z =
          j % 2 ? 0.55 : -0.57
      }
  }
}
export function bridge(g: T.Group) {
  const height = (z: number) => 0.008 * (z + 1.5) ** 2 - 0.018
  for (let i = 0; i < 45; i++) {
    const z = -8.84 + i / 3
    const board = paving(g, 0, height(z) - 0.005, z, rand(3.08, 3.28), 0.315, true)
    board.rotation.set(-0.016 * (z + 1.5), rand(-0.012, 0.012), rand(-0.014, 0.014))
    for (const sign of [-1, 1]) {
      cylinder(g, ink, 1.16 * sign, height(z) + 0.004, z, 0.038, 0.036, 0.03, 7)
      if (i % 5 > 0) continue
      const x = 1.43 * sign
      cylinder(g, timber, x, height(z) + 0.44, z, 0.085, 0.109, 1.52, 9)
      cylinder(g, ink, x, height(z) + 1.18, z, 0.099, 0.099, 0.098, 9)
      for (let j = 0; j < 5; j++)
        cylinder(g, j === 0 ? ink : rope, x, height(z) + 1.06 - j * 0.049, z, 0.119, 0.119, 0.044)
    }
  }
  for (const sign of [-1, 1]) {
    for (const h of [-0.21, 0.46, 1]) {
      const pts = []
      for (let i = 0; i <= 144; i++) {
        const z = -8.84 + (i * 15) / 144
        const sag = h < 0 ? 0 : sin((i * PI) / 16) ** 2 * 0.085
        pts.push(V(sign * 1.42, height(z) + h - sag, z))
        if (h > 0 && i % 4 === 0 && i % 16 !== 0 && h === 1)
          branch(g, rope, V(sign * 1.42, height(z), z), pts[i], 0.024)
      }
      line(g, h < 0 ? ink : timber, pts, h < 0 ? 0.116 : h === 1 ? 0.068 : 0.039, 8)
      if (h === 1) {
        for (let i = 1; i < pts.length; i++) {
          const p = pts[i]
          for (let k = 0; k < 2; k++)
            branch(
              g,
              rope,
              p.clone().add(V(-0.07, 0.024, k * 0.045)),
              p.clone().add(V(0.07, 0.024, k * 0.045 + 0.07)),
              0.018,
              0.017,
              5,
            )
        }
      }
    }
  }
}
export function bell(parent: T.Object3D, x: number, y: number, z: number) {
  const g = group(parent, x, y, z)
  box(g, lacquer, 0.86, 1.54, 0, 0.22, 3.08, 0.22)
  box(g, strata, 0.86, 0.22, 0, 0.54, 0.44, 0.54)
  box(g, timber, 0.25, 2.79, 0, 2, 0.18, 0.23)
  branch(g, timber, V(0.86, 2, 0), V(0.26, 2.79, 0), 0.085)
  cylinder(g, ink, 0, 2.58, 0, 0.038, 0.038, 0.42)
  const pivot = group(g, 0, 2.36, 0)
  profile(
    pivot,
    bronze,
    [
      [0, 0],
      [0.28, -0.12],
      [0.39, -0.36],
      [0.43, -0.98],
      [0.49, -1.14],
      [0.5, -1.23],
      [0.4, -1.23],
      [0.34, -0.62],
      [0, -0.4],
    ].reverse(),
    28,
  )
  for (const h of [0.4, 0.99, 1.16])
    cylinder(pivot, gold, 0, -h, 0, 0.368 + h * 0.12, 0.37 + h * 0.12, 0.036, 28)
  cylinder(pivot, rope, 0, -1.48, 0, 0.036, 0.036, 0.7)
  cylinder(pivot, lacquer, 0, -1.85, 0, 0.04, 0.09, 0.28)
  for (let i = 0; i < 28; i++) {
    const q = (i * PI) / 14
    const dx = sin(q),
      dz = cos(q)
    const boss = group(pivot, 0.422 * dx, -0.68, 0.422 * dz)
    boss.rotation.y = q
    if (i % 7 === 0) {
      cylinder(boss, bronze, 0, 0, 0.009, 0.153, 0.122, 0.057, 24).rotation.x = PI / 2
      for (let k = 0; k < 12; k++) {
        const a = (k * PI) / 6
        oval(boss, patina, sin(a) * 0.094, cos(a) * 0.094, 0.032, 0.021, 0.041, 0.015).rotation.z = -a
      }
      oval(boss, gold, 0, 0, 0.04, 0.054, 0.054, 0.015)
    } else {
      for (let j = 0; j < 3; j++) oval(boss, patina, 0, 0.19 - j * 0.086, 0, 0.021, 0.022, 0.019)
      box(boss, patina, 0, -0.18, 0, 0.047, 0.047, 0.012).rotation.z = PI / 4
    }
  }
  for (const y of [0.47, 0.93, 1.06]) {
    mesh(pivot, new T.TorusGeometry(0.397 + y * 0.029, 0.012, 5, 40), patina, 0, -y, 0).rotation.x = PI / 2
  }
  mesh(pivot, new T.TorusGeometry(0.137, 0.037, 7, 20), bronze, 0, 0.065, 0)
  return batch(pivot)
}
const patina = mat(0xb89248)
const bronze = mat(0xb2965e, stone.map!, 0.03)
bronze.roughness = 0.43
bronze.metalness = 0.69
bronze.metalnessMap = stone.roughnessMap
