import * as T from 'three'
import { climate } from './climate'
import { sky, atmosphere } from './air'
import { V, clamp, damp, smoothstep } from './art'
import type { Course } from './course'

export async function createView(canvas: HTMLCanvasElement) {
  const probe = document.createElement('canvas').getContext('webgl2')
  const gpu = probe?.getExtension('WEBGL_debug_renderer_info')
  const software =
    gpu && /SwiftShader|llvmpipe|software/i.test(probe!.getParameter(gpu.UNMASKED_RENDERER_WEBGL))
  probe?.getExtension('WEBGL_lose_context')?.loseContext()
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: !software,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.21
  const scene = new T.Scene()
  scene.fog = new T.FogExp2(0xf1e1cf, 0.018)
  const camera = new T.PerspectiveCamera(51, 1, 0.06, 175)
  const sun = new T.DirectionalLight(0xffe4c0, 2.39)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { near: 0.5, far: 72, left: -18, right: 18, top: 19, bottom: -19 })
  sun.shadow.normalBias = 0.023
  sun.shadow.bias = -0.00018
  const fill = new T.DirectionalLight(0xd9e5ff, 1.18)
  fill.position.set(-1, 3, 6)
  const hemi = new T.HemisphereLight(0xfff4ea, 0xd3d7e8, 2.12)
  scene.add(fill, hemi, sun, sun.target)
  const dome = await sky(scene)
  const weather = climate(scene, sun, dome.material as T.ShaderMaterial, fill, hemi)
  const effects = atmosphere(scene)
  // Downsample before the renderer prefilters the panorama for rough metal and wet wood.
  const envCanvas = document.createElement('canvas')
  envCanvas.width = 512
  envCanvas.height = 256
  envCanvas.getContext('2d')!.drawImage(scene.userData.panorama.image, 0, 0, 512, 256)
  const skyLight = new T.CanvasTexture(envCanvas)
  skyLight.mapping = T.EquirectangularReflectionMapping
  skyLight.colorSpace = T.SRGBColorSpace
  scene.environmentIntensity = 0.38
  let quality = 2
  function resize() {
    camera.aspect = innerWidth / innerHeight
    camera.fov = clamp(54 / Math.min(1, camera.aspect ** 0.65), 54, 74)
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio, [0.65, 1, 1.45, 2][quality]))
    renderer.setSize(innerWidth, innerHeight, false)
  }
  function setQuality(q: number) {
    quality = q
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = q === 0 ? T.BasicShadowMap : T.PCFSoftShadowMap
    scene.environment = q >= 2 ? skyLight : null
    sun.shadow.normalBias = q < 1 ? 0.037 : 0.021
    const extent = [10, 13, 16, 18][q]
    Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent })
    sun.shadow.camera.updateProjectionMatrix()
    const res = [512, 1024, 2048, 4096][q]
    sun.shadow.map?.dispose()
    sun.shadow.map = null
    sun.shadow.mapSize.set(res, res)
    resize()
  }
  const focus = V()
  let yaw = 0,
    pitch = 0.081,
    zoom = 1,
    dist = 6
  function orbit(dx: number, dy: number) {
    yaw -= dx * 0.005
    pitch = clamp(pitch + dy * 0.003, -0.12, 1.11)
  }
  function recenter() {
    yaw = 0
    pitch = 0.081
    zoom = 1
  }
  const ray = new T.Ray()
  const offset = V()
  const box = new T.Box3()
  const local = new T.Ray()
  const inverse = new T.Quaternion()
  const hit = V()
  let accent = 0,
    lens = 1
  let reveal = 0
  function draw(dt: number, t: number, pos: T.Vector3, course: Course, snap = false, enemy?: T.Vector3) {
    const s = -pos.z,
      ramp = smoothstep(s, 6, 18)

    const follow = 1 - Math.exp(-dt * 13)
    focus.x = snap ? pos.x : damp(focus.x, pos.x, 23, dt)
    focus.z = snap ? pos.z : damp(focus.z, pos.z, 23, dt)
    focus.y = snap ? pos.y : focus.y + (pos.y - focus.y) * follow
    const target = focus.clone().add(V(0, 1.72, 0))
    const strike = Math.min(...course.pendulums.map((b) => b.age))
    const bellLook = smoothstep(strike, 0, 0.36) * (1 - smoothstep(strike, 0.72, 2.22))
    const fallsLook = smoothstep(s, 1.4, 6.6) * (1 - smoothstep(s, 7.6, 12.6))
    const framing = enemy
      ? enemy.clone().sub(pos).multiplyScalar(0.26).clampLength(0, 0.97)
      : V(0.54 * fallsLook, 0, 0)
    const crossing = smoothstep(s, 106, 111) * (1 - smoothstep(s, 115, 120))
    const summit = smoothstep(s, 140, 147) * (1 - smoothstep(s, 149, 153))
    const shrine = smoothstep(-pos.x, 5, 7.6) * (1 - smoothstep(s, 42, 44))
    reveal = damp(reveal, enemy ? 0 : Math.max(crossing, summit, shrine), 4.5, dt)
    framing.y = bellLook * 1.11 + reveal * (0.51 * summit - 0.34 * crossing)
    framing.z -= reveal * 0.63
    offset.lerp(framing, snap ? 1 : 1 - Math.exp(-dt * 4.2))
    accent = damp(accent, enemy ? 0.45 : 0, 4, dt)
    target.add(offset)
    const tilt = Math.min(1.41, pitch - 0.14 * bellLook + 0.35 * ramp + 0.12 * smoothstep(s, 38, 46))
    lens = damp(lens, zoom, 7, dt)
    const desired = (5.88 + ramp * 1.12 + accent + 0.64 * bellLook - 0.22 * fallsLook + reveal * 0.66) * lens
    const dir = V().setFromSphericalCoords(1, Math.PI / 2 - tilt, yaw)
    ray.set(target, dir)
    let distance = desired
    for (const wall of course.solids) {
      if (!wall.isEnabled()) continue
      const center = wall.translation(),
        half = wall.halfExtents()
      if (Math.abs(target.z - center.z) > desired + half.z + half.x + 0.2) continue
      // Cast in collider space so opening a gate also opens the camera path.
      inverse.copy(wall.rotation()).invert()
      local.origin.copy(ray.origin).sub(center).applyQuaternion(inverse)
      local.direction.copy(ray.direction).applyQuaternion(inverse)
      box.max.copy(half).addScalar(0.18)
      box.min.copy(box.max).negate()
      if (box.containsPoint(local.origin)) continue
      if (local.intersectBox(box, hit)) distance = Math.min(distance, hit.distanceTo(local.origin))
    }
    dist = snap ? distance : Math.min(distance, damp(dist, distance, 5, dt))
    camera.position.copy(target).addScaledVector(dir, Math.max(0.43, dist))
    camera.lookAt(target)
    const light = weather.update(t, pos, quality)
    course.falls.update(t, pos, quality)
    course.water.visible(s, quality, light, weather.rain)
    course.visible(s, camera.position.z, quality)
    dome.position.copy(camera.position)
    const aim = V()
    // Snap in light space, so walking doesn't slide static edges between shadow texels.
    const axis = weather.direction.clone().normalize()
    const across = V(0, 1, 0).cross(axis).normalize()
    const up = axis.clone().cross(across)
    aim.copy(pos).z -= 5
    const pixel = (sun.shadow.camera.right * 2) / sun.shadow.mapSize.x
    for (const v of [across, up]) {
      const d = aim.dot(v)
      aim.addScaledVector(v, Math.round(d / pixel) * pixel - d)
    }
    sun.position.copy(aim).add(weather.direction)
    sun.target.position.copy(aim)
    effects(t, pos, course, quality)
    renderer.render(scene, camera)
  }
  setQuality(software ? 0 : matchMedia('(pointer:coarse)').matches ? 1 : 2)
  window.addEventListener('resize', resize)
  return {
    scene,
    renderer,
    camera,
    weather,
    draw,
    setQuality,
    orbit,
    recenter,
    get yaw() {
      return yaw
    },
    get quality() {
      return quality
    },
    scale: (d: number) => (zoom = clamp(zoom + d, 0.66, 1.65)),
  }
}
