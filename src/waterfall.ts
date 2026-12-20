import * as T from 'three'
import { V, group, mesh, rand, sin, cos, PI, darkRock, batch } from './art'

export const waterNoise = `
float hash(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
 q+=dot(q,q.yzx+19.19);
 return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 f=fract(p),i=floor(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
`
const clock = { value: 0 }
const fallsMaterial = new T.ShaderMaterial({
  transparent: true,
  side: T.DoubleSide,
  depthWrite: false,
  forceSinglePass: true,
  uniforms: { t: clock, tint: { value: V(1, 1, 1) }, sky: { value: null } },
  vertexShader: `
  uniform float t;
  varying vec2 v;
  varying float distanceToEye;
  varying vec3 viewRay;
  void main(){
    vec3 p=position;
    v=uv;
    p.z+=.052*sin(uv.x*37.+uv.y*19.-t*5.)+.035*sin(uv.x*58.+t*3.);
    vec4 world=modelMatrix*vec4(p,1.);
    viewRay=cameraPosition-world.xyz;
    distanceToEye=length(viewRay);
    gl_Position=projectionMatrix*viewMatrix*world;
  }`,
  fragmentShader: `
  uniform float t;
  uniform sampler2D sky;
  uniform vec3 tint;
  varying vec2 v;
  varying float distanceToEye;
  varying vec3 viewRay;
  ${waterNoise}
  void main(){
    float k=v.y;
    vec2 q=vec2(v.x,sqrt(k+.008)-t*.34);
    q.x+=.038*noise(q*vec2(13.,19.))+.018*sin(k*14.+v.x*12.);
    float flow=noise(q*vec2(22.,6.))*.55+noise(q*vec2(79.,16.))*.3+noise(q*vec2(159.,52.))*.15;
    float spray=noise(q*vec2(53.,150.));
    float foam=smoothstep(.52,.79,flow+.21*spray);
    float edge=smoothstep(.0,.13,.51-abs(q.x-.51));
    float tear=smoothstep(.18,.46,flow+.15*(1.-k));
    float light=.28+.43*flow+.3*foam+.24*exp(-k*22.);
    vec3 normal=normalize(cross(dFdx(viewRay),dFdy(viewRay)));
    float sheen=pow(1.-abs(dot(normalize(viewRay),normal)),3.);
    vec3 col=mix(vec3(.18,.34,.37),vec3(.98,.989,.965),light+sheen*.32);
    vec3 r=reflect(-normalize(viewRay),normal);
    vec3 reflected=texture2D(sky,vec2(.475+atan(r.x,-r.z)/2.094,.665+asin(clamp(r.y,-1.,1.))/1.19)).rgb;
    col=mix(col,reflected,.24*sheen*(1.-foam));
    col+=.14*smoothstep(.68,.85,flow);
    float fade=smoothstep(0.,.27,1.-k)*(1.-smoothstep(25.,53.,distanceToEye));
    gl_FragColor=vec4(col*mix(vec3(1.),tint,.83),edge*tear*(.58+foam*.4)*fade);
  }`,
})
const rock = new T.DodecahedronGeometry(1, 1)
const points = rock.attributes.position
for (let i = 0; i < points.count; i++) {
  const v = V().fromBufferAttribute(points, i)
  v.multiplyScalar(0.98 + 0.18 * sin(v.x * 14 + v.y * 4) * cos(v.z * 8))
  points.setXYZ(i, v.x, v.y, v.z)
}
rock.computeVertexNormals()
const wet = darkRock.clone()
wet.roughness = 0.37
wet.color.set(0x485057)

export function cascades(scene: T.Scene) {
  fallsMaterial.uniforms.sky.value = scene.userData.panorama
  const falls: { root: T.Group; lip: T.Group; impact: T.Vector3; hero: boolean }[] = []
  function add(x: number, y: number, z: number, w: number, h: number, angle: number, hero = false) {
    const root = group(scene, x, y, z)
    root.rotation.y = angle
    const lip = group(root)
    function curtain(parent: T.Group, width: number, length: number, depth: number, offset: number) {
      const geo = new T.PlaneGeometry(width, length, hero ? 32 : 14, hero ? 40 : 18)
      const { position, uv } = geo.attributes
      for (let i = 0; i < position.count; i++) {
        const u = uv.getX(i),
          k = 1 - uv.getY(i)
        const arc = 1 - Math.exp(-17 * k)
        const drift = 0.2 * sin(k * 9 + u * 6) * k
        const rib = 0.12 * cos(u * 21) + 0.042 * sin(u * 31)
        position.setXYZ(
          i,
          offset + (u - 0.5) * width * (0.93 + 0.33 * k) + drift,
          -k * length + rib * (1 - arc),
          depth + 0.98 * arc + rib - 0.6 * k,
        )
        uv.setY(i, k)
      }
      const surface = mesh(parent, geo, fallsMaterial)
      surface.castShadow = surface.receiveShadow = false
      surface.renderOrder = 1
    }
    curtain(root, w, h, -0.55, 0)
    curtain(lip, w * 0.73, h * 0.9, -0.33, -w * 0.13)
    if (hero) {
      curtain(lip, w * 0.32, h * 0.82, -0.22, w * 0.43)
      curtain(lip, 0.63, h * 0.52, -0.13, -w * 0.53)
    }
    const shelf = group(lip)
    for (let i = 0; i < (hero ? 16 : 6); i++) {
      const base = hero && i % 2 === 1
      const size = rand(0.24, 0.57)
      const stone = mesh(
        shelf,
        rock,
        rand() > 0.35 ? wet : darkRock,
        rand(-w * 0.56, w * 0.56),
        base ? -5.08 + rand(-0.39, 0.37) : -0.31 - size * 0.3,
        base ? 0.41 : -0.73,
      )
      stone.scale.set(size * 1.71, size * (0.96 + 0.38 * cos(i * 3)), size * 1.62)
      stone.rotation.z = rand(-0.37, 0.46)
    }
    if (hero) {
      mesh(shelf, rock, wet, 0, -2.9, -2.1).scale.set(w * 0.8, 3, 1.72)
      const ledge = mesh(shelf, rock, wet, 0, -5.76, -0.55)
      ledge.scale.set(w * 0.86, 1.48, 2.04)
      const spill = group(lip, 0, -4.68, 1.12)
      curtain(spill, w * 0.85, h * 0.72, -0.39, 0.15)
    }
    batch(shelf)
    const impact = root.localToWorld(V(0, -4.55, 0.94))
    falls.push({ root, lip, impact, hero })
  }
  function update(t: number, p: T.Vector3, q: number) {
    fallsMaterial.uniforms.tint.value.copy(scene.userData.tint)
    clock.value = t
    for (const f of falls) {
      const d = f.root.position.distanceTo(p)
      f.root.visible = d < 49
      f.lip.visible = f.hero || d < 12 + q * 5
    }
  }
  return { add, falls, update }
}

const styles = {
  drop: [0xcae3ff, 0.029, 0.19, 0.62, 9],
  spray: [0xd1eeea, 0.048, 0.54, 1.9, 8],
  vapor: [0xd7eeed, 1.97, 1.62, 0.65, -0.35],
  dust: [0xb99a73, 0.29, 0.51, 0.45, -0.36],
  smoke: [0x605856, 0.64, 1.52, 0.55, -0.82],
  ember: [0xff9b43, 0.049, 1.12, 1.15, -1.92],
  spark: [0xffcb67, 0.076, 0.29, 3.6, 11],
  snow: [0xffffff, 0.092, 0.4, 0.68, 2],
}
export type Puff = keyof typeof styles
export function particles(scene: T.Scene) {
  const capacity = 950
  const pool = Array.from({ length: capacity }, () => ({
    p: V(),
    v: V(),
    age: 2,
    life: 0,
    size: 0,
    gravity: 0,
    color: new T.Color(),
    mist: false,
  }))
  const geo = new T.BufferGeometry()
  const position = new T.Float32BufferAttribute(new Float32Array(capacity * 3), 3)
  const tint = new T.Float32BufferAttribute(new Float32Array(capacity * 4), 4)
  const size = new T.Float32BufferAttribute(new Float32Array(capacity), 1)
  geo.setAttribute('position', position)
  geo.setAttribute('tint', tint)
  geo.setAttribute('diameter', size)
  const shader = new T.ShaderMaterial({
    uniforms: { pixels: { value: 400 } },
    vertexShader: `
    uniform float pixels;
    attribute float diameter;
    attribute vec4 tint;
    varying vec4 col;
    void main(){
      col=tint;
      vec4 v=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*v;
      gl_PointSize=clamp(pixels*diameter/max(.3,-v.z),1.,210.);
    }`,
    fragmentShader: `
     varying vec4 col;
     void main(){
       float radius=length(gl_PointCoord-.5)*2.;
       float a=1.-smoothstep(.07,1.,radius);
       gl_FragColor=vec4(col.rgb,col.a*a);
     }`,
    transparent: true,
    depthWrite: false,
  })
  const points = new T.Points(geo, shader)
  points.renderOrder = 3
  points.frustumCulled = false
  scene.add(points)
  let next = 0
  function emit(type: Puff, where: T.Vector3, count = 1, radius = 0.05) {
    const [hex, sz, life, speed, gravity] = styles[type]
    for (let i = 0; i < count; i++) {
      const item = pool[next++ % capacity]
      const a = rand(0, 2 * PI)
      const r = rand(0, radius)
      item.p.copy(where).add(V(r * cos(a), 0, r * sin(a)))
      item.v.set(rand(-1, 1) * speed, rand(0.27, 1.62) * speed, rand(-1, 1) * speed)
      item.size = sz * rand(0.61, 1.52)
      item.age = 0
      item.life = life * rand(0.68, 1.18)
      item.gravity = gravity
      item.color.setHex(hex).convertLinearToSRGB()
      item.mist = type === 'vapor' || type === 'smoke' || type === 'dust'
    }
  }
  function update(dt: number, pixels: number) {
    shader.uniforms.pixels.value = pixels
    let n = 0
    for (const a of pool) {
      if (a.age >= a.life) continue
      a.age += dt
      a.v.y -= dt * a.gravity
      a.p.addScaledVector(a.v, dt)
      const u = a.age / a.life
      const opacity = a.mist ? 0.28 * sin(PI * u) : 1 - u * u
      position.setXYZ(n, a.p.x, a.p.y, a.p.z)
      tint.setXYZW(n, a.color.r, a.color.g, a.color.b, Math.max(0, opacity))
      size.setX(n, a.size * (a.mist ? 0.37 + u : 1))
      n++
    }
    geo.setDrawRange(0, n)
    position.needsUpdate = tint.needsUpdate = size.needsUpdate = true
  }
  return { emit, update }
}
export type Emit = ReturnType<typeof particles>['emit']
