import * as T from 'three'
import {
  V,
  group,
  rand,
  paint,
  branch,
  box,
  mat,
  mesh,
  profile,
  shade,
  sin,
  cos,
  PI,
  stone,
  wood,
  timber,
  ink,
  choose,
  gold,
  batch,
  clamp,
} from './art'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { backdrop } from './river'
import type { Emit } from './waterfall'
import type { Soundscape } from './audio'

const clock = { value: 0 }
const green = mat(0x636442)
const grass = mat(0x747044)
grass.onBeforeCompile = (shader) => {
  shader.uniforms.seasonTime = clock
  shader.vertexShader =
    'uniform float seasonTime;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
 #include <begin_vertex>
 transformed.x+=.055*uv.y*uv.y*sin(position.z*1.7+seasonTime*2.5+position.x);
 `,
    )
}
const lichen = new T.IcosahedronGeometry(1, 0)
const fallen = new T.OctahedronGeometry(1, 0)
const red = mat(0xb53e1c)
const stains = paint(128, (c) => {
  for (let n = 0; n < 140; n++) {
    const a = rand(0, PI * 2),
      r = rand(0, 46)
    c.fillStyle = 'rgba(65,61,38,.18)'
    c.beginPath()
    c.arc(64 + r * cos(a), 64 + r * sin(a), rand(3, 18), 0, PI * 2)
    c.fill()
  }
})
const dirt = new T.MeshBasicMaterial({ map: stains, transparent: true, opacity: 0.66, depthWrite: false })
const slabTints = [stone, 0xd9d3bf, 0xbbbaba, 0xede1cd].map((v) =>
  typeof v === 'number' ? mat(v, stone.map!, 0.058) : v,
)
// Local occlusion baked in paving UVs, under bevels and along narrow joints.
const occlusion = paint(128, (c) => {
  c.fillStyle = '#fff'
  c.fillRect(0, 0, 128, 128)
  for (let n = 0; n < 8; n++) {
    c.strokeStyle = 'rgba(0,0,0,' + 0.48 * (1 - n / 8) ** 2 + ')'
    c.strokeRect(n, n, 128 - 2 * n, 128 - 2 * n)
  }
})
occlusion.colorSpace = T.NoColorSpace
for (const m of [...slabTints, ...wood]) {
  m.aoMap = occlusion
  m.aoMapIntensity = 0.83
}
export function paving(g: T.Group, x: number, y: number, z: number, w: number, d: number, board = false) {
  const height = board ? 0.18 : 0.26
  const geometry = new RoundedBoxGeometry(w, height, d, 1, board ? 0.017 : 0.046)
  const positions = geometry.attributes.position
  for (let i = 0; i < positions.count; i++) {
    const a = positions.getX(i),
      b = positions.getZ(i)
    const corner = Math.pow(Math.abs((4 * a * b) / (w * d)), 3)
    positions.setX(i, a - corner * Math.sign(a) * (0.042 + 0.033 * sin(b * 24 + x * 21 + z)))
    positions.setY(i, positions.getY(i) + sin(a * 5 + b * 7 + z) * 0.011 * corner)
  }
  const top = mesh(g, geometry, board ? choose(wood) : choose(slabTints), x, y - height / 2, z)
  top.rotation.y = rand(-0.005, 0.005)
  if (!board && rand() < 0.67) {
    const mark = mesh(g, new T.PlaneGeometry(0.8, 0.9), dirt, x + w * 0.26, y + 0.006, z)
    mark.rotation.x = -PI / 2
  }
  const side = rand() < 0.5 ? 1 : -1
  if (!board || rand() < 0.45) {
    let p = V(x + side * w * 0.45, y + 0.006, z + rand(-0.28, 0.28) * d)
    for (let i = 0; i < 6; i++) {
      const next = p
        .clone()
        .add(V(-side * w * rand(0.017, 0.086), 0, rand(-0.11, 0.11) * d * (board ? 0.16 : 1)))
      branch(g, board ? timber : ink, p, next, 0.009 - i * 0.001, 0.007 - i * 0.001, 3)
      p = next
    }
  }
  if (board && rand() < 0.3) {
    const leaf = mesh(g, fallen, red, x + rand(-1, 1), y + 0.018, z)
    leaf.scale.set(0.038, 0.009, 0.077)
    leaf.rotation.y = rand(0, PI)
  }
  return top
}

export function borders(g: T.Group, x: number, y: number, z: number, w: number, d: number) {
  for (const side of [-1, 1]) {
    for (let j = 0; j < Math.ceil(d * 2.6); j++) {
      const px = x + side * (w * 0.5 - rand(0.185, 0.5)),
        pz = z + rand(-0.43, 0.43) * d
      for (let k = 0; k < 6; k++) {
        const size = rand(0.025, 0.127)
        const piece = mesh(
          g,
          lichen,
          choose([green, green, stone, ink]),
          px + rand(-0.17, 0.17),
          y + 0.013,
          pz + rand(-0.16, 0.16),
        )
        piece.scale.set(size, size * rand(0.22, 0.61), size * rand(0.7, 2))
        piece.rotation.y = rand(-PI, PI)
      }
      for (let k = 0; k < 5; k++) {
        const a = V(px + rand(-0.072, 0.072), y, pz + rand(-0.092, 0.092))
        branch(
          g,
          grass,
          a,
          a.clone().add(V(rand(-0.18, 0.18), rand(0.081, 0.32), rand(-0.16, 0.16))),
          0.015,
          0.001,
          3,
        )
      }
      for (let k = 0; k < 4; k++) {
        const leaf = mesh(
          g,
          fallen,
          k === 0 ? gold : red,
          px - side * rand(0, w * 0.42),
          y + 0.019,
          pz + rand(-0.14, 0.14),
        )
        leaf.rotation.y = rand(-PI, PI)
        leaf.scale.set(0.049, 0.012, rand(0.068, 0.124))
      }
    }
  }
}

const flameGeometry = new T.SphereGeometry(1, 11, 12)
const fireMat = new T.ShaderMaterial({
  uniforms: { t: clock },
  transparent: true,
  depthWrite: false,
  vertexShader: `
 uniform float t; varying float level; varying float tongue;
 void main(){
   vec4 center=modelMatrix*vec4(0.,0.,0.,1.);
   float v=position.y*.5+.5, a=t*7.+center.x*31.+center.z*13.;
   vec3 p=position;
   p.xz*=1.15-.91*v+.16*sin(7.*v+a);
   p.y=(p.y+1.)*(.85+.14*sin(a)+.16*sin(a*1.67));
   p.x+=v*v*.62*sin(a*1.31-v*5.)+.45*v*v;
   p.z+=v*v*.36*sin(a-v*6.);
   level=v;
   tongue=sin(a+v*11.)*.5+.5;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
  fragmentShader: `
 varying float level;varying float tongue;
 void main(){
   vec3 core=vec3(1.,.98,.64);
   vec3 flame=mix(vec3(1.,.65,.068),vec3(1.,.117,.016),level);
   vec3 c=mix(core,flame,smoothstep(.13,.57,level+.09*tongue));
   gl_FragColor=vec4(c,(1.-smoothstep(.57,1.,level))*.92);
 }`,
})
const glow = paint(96, (c) => {
  const a = c.createRadialGradient(48, 48, 0, 48, 48, 48)
  a.addColorStop(0, '#ffcc66bf')
  a.addColorStop(0.32, '#ff731c6f')
  a.addColorStop(1, '#ff451300')
  c.fillStyle = a
  c.fillRect(0, 0, 96, 96)
})
export const fireSites = [
  V(-1.51, 0.92, -10.25),
  V(1.51, 0.92, -10.25),
  V(-3.8, 4.45, -29),
  V(4.29, 9, -44),
  V(-2.38, 10, -70.63),
  V(-2.65, 10, -76.23),
  V(3.25, 10, -113.55),
  V(-3.1, 10, -134.5),
  V(3.64, 17.2, -151),
]
export function braziers(scene: T.Scene) {
  const back = backdrop(scene)
  const heat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...back.uniforms, t: clock },
    vertexShader: `varying vec2 v;
   void main(){
      v=uv;
      vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);
      c.xy+=position.xy;
      gl_Position=projectionMatrix*c;
   }`,
    fragmentShader: `uniform float t;
   uniform vec2 resolution;uniform sampler2D backgroundMap;varying vec2 v;
   void main(){
     vec2 uv=gl_FragCoord.xy/resolution;
     vec2 offset=.0026*vec2(sin(t*8.-21.*v.y+v.x*7.),sin(t*7.+33.*v.x+v.y*14.));
     float fade=1.-smoothstep(.11,.51,length(v-.5));
     gl_FragColor=vec4(texture2D(backgroundMap,uv+offset*fade).rgb,.77*fade);
   }`,
  })
  const fires = fireSites.map((base) => {
    const root = group(scene, ...base.toArray())
    const basket = group(root)
    shade(basket, 0, 0, 0, 1.18, 1.18)
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * PI) / 3
      branch(
        basket,
        timber,
        V(0.29 * cos(a), 0, 0.29 * sin(a)),
        V(-0.18 * cos(a), 0.91, -0.18 * sin(a)),
        0.055,
        0.045,
        6,
      )
    }
    profile(
      basket,
      ink,
      [
        [0, 0.64],
        [0.221, 0.66],
        [0.36, 0.95],
        [0.33, 0.99],
        [0.29, 0.86],
        [0, 0.84],
      ],
      12,
    )
    for (let j = 0; j < 2; j++)
      mesh(
        basket,
        new T.TorusGeometry(0.31 + j * 0.045, 0.018, 6, 16),
        gold,
        0,
        0.85 + j * 0.106,
        0,
      ).rotation.x = PI * 0.5
    for (let j = 0; j < 7; j++) {
      const a = (j * PI * 2) / 7
      branch(
        basket,
        j % 2 ? timber : ink,
        V(-0.23 * cos(a), 0.88, -0.23 * sin(a)),
        V(0.31 * cos(a), 1.16, 0.31 * sin(a)),
        0.051,
        0.047,
      )
    }
    batch(basket)
    for (let j = 0; j < 8; j++) {
      const r = j === 0 ? 0 : 0.16
      const flame = mesh(root, flameGeometry, fireMat, r * cos(j * 2.4), 0.89, r * sin(j * 2.4))
      flame.scale.set(0.14, j === 0 ? 0.61 : rand(0.24, 0.51), 0.13)
      flame.castShadow = false
    }
    const halo = new T.Sprite(
      new T.SpriteMaterial({ map: glow, blending: T.AdditiveBlending, depthWrite: false }),
    )
    root.add(halo)
    halo.position.y = 1.26
    const shimmer = mesh(root, new T.PlaneGeometry(0.91, 1.33), heat, 0, 2.08, 0)
    shimmer.onBeforeRender = back.capture
    shimmer.renderOrder = -2
    shimmer.castShadow = false
    return { root, shimmer, halo, pos: base.clone().add(V(0, 1.28, 0)), d: 0 }
  })
  const lights = Array.from({ length: 3 }, () => {
    const light = new T.PointLight(0xff742a, 0, 6.2, 1.68)
    scene.add(light)
    return light
  })
  const nearest = lights[0]
  nearest.shadow.autoUpdate = false
  nearest.shadow.mapSize.set(256, 256)
  nearest.shadow.camera.near = 0.13
  nearest.shadow.normalBias = 0.032
  nearest.shadow.bias = -0.0011
  return (time: number, p: T.Vector3, emit: Emit, audio: Soundscape, quality: number) => {
    nearest.castShadow = quality === 3
    clock.value = time
    for (const f of fires) {
      f.d = p.distanceTo(f.pos)
      f.root.visible = f.d < 17 + quality * 5
      f.shimmer.visible = f.d < 9 && quality > 1
      if (f.d < 18) {
        if (rand() < 0.36) emit('ember', f.pos, 1, 0.21)
        if (rand() < 0.078) emit('smoke', f.pos, 1, 0.15)
        if (rand() < 0.046) audio.at('crackle', f.pos)
      }
    }
    fires.sort((a, b) => a.d - b.d)
    for (let i = 0; i < lights.length; i++) {
      const f = fires[i],
        t = time * 9.5 + f.pos.z
      const brightness = 1 + 0.15 * sin(t) + 0.17 * sin(t * 3.4) + 0.092 * cos(t * 6.26)
      f.halo.scale.setScalar(2.17 * brightness)
      if (i === 0) nearest.shadow.needsUpdate = f.d < 9
      lights[i].position.copy(f.pos)
      lights[i].intensity = 17 * brightness * clamp((17 - f.d) * 0.2, 0, 1)
    }
  }
}
