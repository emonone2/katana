import { setWind, breeze } from './wind'
import { shafts } from './shafts'
import { slabTints } from './path'
import * as T from 'three'
import { smoothstep, V, timber, wood, lacquer, strata, darkRock, lerp, sin } from './art'

export function climate(
  scene: T.Scene,
  sun: T.DirectionalLight,
  sky: T.ShaderMaterial,
  fill: T.DirectionalLight,
  hemi: T.HemisphereLight,
) {
  const scatter = shafts(scene, sun)
  const fog = scene.fog as T.FogExp2
  const geometry = new T.BufferGeometry()
  const drops = []
  for (let i = 0; i < 1100; i++) {
    const x = Math.random() * 22 - 11,
      y = Math.random() * 16,
      z = Math.random() * 22 - 15
    drops.push(x, y, z, x, y + 0.42, z - 0.018)
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(drops, 3))
  const material = new T.ShaderMaterial({
    uniforms: { breeze, t: { value: 0 }, rain: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
   uniform float t,breeze;
   varying float a;
   void main(){
     vec3 p=position;
     float head=mod(float(gl_VertexID),2.);
     float y=mod(p.y-head*.42-t*12.,16.);
     p.y=y-5.+head*.42;
     p.x-=(y+head*.42)*.14*breeze+sin(t*2.+position.z)*.3;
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
  const reactive = [...wood, ...slabTints, strata, darkRock, timber, lacquer].map((m) => ({
    m,
    color: m.color.clone(),
    rough: m.roughness,
  }))
  // Shallow irregular films in paving hollows reflect the environment probe.
  for (const m of slabTints) {
    m.onBeforeCompile = (shader) => {
      shader.uniforms.wet = material.uniforms.rain
      shader.fragmentShader =
        'uniform float wet;\n' +
        shader.fragmentShader.replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        vec2 p = vMapUv-.5;
        float film = 1.-smoothstep(.25,.31,length(p*vec2(1.4,1.))+sin(p.y*23.)*.034+sin(p.x*18.)*.054);
        roughnessFactor=mix(roughnessFactor,.085,film*wet);
        diffuseColor.rgb*=1.-.19*film*wet;
      `,
        )
    }
  }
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
    { sky: V(0.98, 1, 1.05), light: 0xfff1d8, fog: 0xe9e6df, sun: 2.62, ambient: 2.28, intensity: 1.05 },
    { sky: V(1, 0.92, 0.86), light: 0xffd4a3, fog: 0xf1d8bf, sun: 2.55, ambient: 1.84, intensity: 0.97 },
  ]
  // Each stop is 48 seconds. Night spans two stops.
  const stops = [0, 3, 4, 1, 2, 2, 0]
  const orbit = [V(), V(0.8, 0.02, 0), V(0.1, 0.1, 0), V(0.25, 0.44, 0), V(0.64, 0.32, 0)]
  const direction = V()
  const tint = new T.Color()
  let lighting = 5,
    weather = 0,
    rain = 0,
    night = 0,
    cloud = 0
  function update(t: number, pos: T.Vector3, q: number) {
    const season = t % 150
    const pulse = (a: number, b: number, c: number, d: number) =>
      smoothstep(season, a, b) * (1 - smoothstep(season, c, d))
    const auto = weather === 0
    rain = auto ? pulse(49, 67, 82, 104) : weather === 2 ? 1 : weather === 4 ? 0.38 : 0
    rain *= 1 - smoothstep(-pos.z, 126, 136)
    cloud = Math.max(rain, auto ? pulse(30, 51, 95, 115) * 0.8 : weather === 3 ? 0.94 : 0)
    const mist = auto ? pulse(86, 108, 119, 142) : Number(weather === 5)
    setWind(t, Math.max(rain, auto ? pulse(18, 29, 42, 54) : Number(weather === 6)))
    streaks.visible = rain > 0.01
    streaks.position.copy(pos)
    geometry.setDrawRange(0, 2 * Math.ceil([290, 512, 840, 1100][q] * Math.sqrt(rain)))
    material.uniforms.t.value = t
    material.uniforms.rain.value = Math.sqrt(rain)
    const cycle = (t / 48) % 6
    const i = Math.floor(cycle)
    const a = lighting === 5 ? stops[i] : lighting
    const b = lighting === 5 ? stops[i + 1] : lighting
    const k = smoothstep(cycle - i, 0, 1)
    const p = palette[a],
      r = palette[b]
    night = lerp(Number(a === 2), Number(b === 2), k)
    const intensity = lerp(p.intensity, r.intensity, k)
    const travel = sky.uniforms.orbit.value.lerpVectors(orbit[a], orbit[b], k)
    direction.set(-18 + travel.x * 44, 27 + travel.y * 19, -11).setLength(34)
    sun.color.set(p.light).lerp(tint.set(r.light), k)
    sun.intensity = lerp(p.sun, r.sun, k) * (1 - 0.54 * cloud)
    fill.intensity = intensity ** 2 * 1.18
    hemi.intensity = lerp(p.ambient, r.ambient, k)
    hemi.color.set(0xfff4ea).lerp(tint.set(0xb7d9ff), night)
    scene.environmentIntensity = intensity * 0.38
    sky.uniforms.tint.value.lerpVectors(p.sky, r.sky, k).multiplyScalar(1 - cloud * 0.21)
    sky.uniforms.overcast.value = cloud
    fog.color
      .set(p.fog)
      .lerp(tint.set(r.fog), k)
      .multiplyScalar(1 - cloud * 0.33)
    fog.density = 0.018 + 0.009 * cloud + 0.019 * mist + 0.001 * sin(t * 0.24)
    scatter(q, pos.y, (0.125 + 0.065 * mist) * (1 - night) * (1 - cloud * 0.95))
    for (const { m, color, rough } of reactive) {
      m.roughness = lerp(rough, 0.31, rain)
      m.color.copy(color).multiplyScalar(1 - 0.23 * rain)
    }
    return intensity * (1 - 0.23 * rain)
  }
  return {
    update,
    direction,
    get night() {
      return night
    },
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
