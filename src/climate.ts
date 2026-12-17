import * as T from 'three'
import { smoothstep, V, timber, wood, lacquer, stone, strata, darkRock, lerp, sin } from './art'

export function climate(
  scene: T.Scene,
  sun: T.DirectionalLight,
  sky: T.ShaderMaterial,
  fill: T.DirectionalLight,
  hemi: T.HemisphereLight,
) {
  const fog = scene.fog as T.FogExp2
  const geometry = new T.BufferGeometry()
  const drops = []
  for (let i = 0; i < 1100; i++) {
    const x = Math.random() * 22 - 11,
      y = Math.random() * 16,
      z = Math.random() * 22 - 15
    drops.push(x, y, z, x - 0.069, y + 0.42, z - 0.018)
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(drops, 3))
  const material = new T.ShaderMaterial({
    uniforms: { t: { value: 0 }, rain: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
   uniform float t;
   varying float a;
   void main(){
     vec3 p=position;
     float head=mod(float(gl_VertexID),2.);
     float y=mod(p.y-head*.42-t*12.,16.);
     p.y=y-5.+head*.42;
     p.x-=y*.165+sin(t*2.+position.z)*.3;
     a=(1.-head*.86)*smoothstep(0.,4.,y)*(1.-smoothstep(6.,14.,length(p.xz)));
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
    fragmentShader: `
   uniform float rain;
   varying float a;
   void main(){gl_FragColor=vec4(.75,.84,1.,a*.67*rain);}
   `,
  })
  const streaks = new T.LineSegments(geometry, material)
  streaks.frustumCulled = false
  scene.add(streaks)
  const reactive = [...wood, stone, strata, darkRock, timber, lacquer].map((m) => ({
    m,
    color: m.color.clone(),
    rough: m.roughness,
  }))
  const palette = [
    { sky: V(1, 1, 1), light: 0xffe4c0, fog: 0xf1e1cf, sun: 2.39, ambient: 2.12, intensity: 1 },
    { sky: V(1, 0.714, 0.63), light: 0xff9962, fog: 0xf9b194, sun: 2.18, ambient: 1.32, intensity: 0.82 },
    {
      sky: V(0.248, 0.354, 0.553),
      light: 0x9bbdff,
      fog: 0x3c5478,
      sun: 1.23,
      ambient: 0.69,
      intensity: 0.51,
    },
  ]
  let lighting = 0,
    weather = 0,
    rain = 0
  function update(t: number, pos: T.Vector3, q: number) {
    const season = t % 97
    rain =
      weather === 0 ? smoothstep(season, 56, 65) * (1 - smoothstep(season, 82, 94)) : weather === 2 ? 1 : 0
    rain *= 1 - smoothstep(-pos.z, 126, 136)
    streaks.visible = rain > 0.01
    streaks.position.copy(pos)
    geometry.setDrawRange(0, [580, 1024, 1680, 2200][q])
    material.uniforms.t.value = t
    material.uniforms.rain.value = rain
    const p = palette[lighting]
    sun.color.set(p.light)
    sun.intensity = p.sun * (1 - 0.54 * rain)
    fill.intensity = p.intensity * p.intensity * 1.18
    hemi.intensity = p.ambient
    hemi.color.set(lighting === 2 ? 0xb7d9ff : 0xfff4ea)
    scene.environmentIntensity = p.intensity * 0.38
    sky.uniforms.tint.value.copy(p.sky).multiplyScalar(1 - rain * 0.21)
    fog.color.set(p.fog).multiplyScalar(1 - rain * 0.33)
    fog.density = 0.018 + 0.009 * rain + 0.001 * sin(t * 0.24)
    for (const { m, color, rough } of reactive) {
      m.roughness = lerp(rough, 0.31, rain)
      m.color.copy(color).multiplyScalar(1 - 0.23 * rain)
    }
    return p.intensity * (1 - 0.23 * rain)
  }
  return {
    update,
    get weather() {
      return weather
    },
    get lighting() {
      return lighting
    },
    get rain() {
      return rain
    },
    setWeather(i: number) {
      weather = i
    },
    setLighting(i: number) {
      lighting = i
    },
  }
}
