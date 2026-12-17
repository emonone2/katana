import * as T from 'three'
import skyUrl from './assets/mountains.webp'
import { V, rand, sin, cos, PI, mesh, paint, lerp, smoothstep, clamp } from './art'

const time = { value: 0 }
const winter = { value: 0 }

export async function sky(scene: T.Scene) {
  const panorama = await new T.TextureLoader().loadAsync(skyUrl)
  scene.userData.panorama = panorama
  panorama.wrapS = T.MirroredRepeatWrapping
  panorama.wrapT = T.MirroredRepeatWrapping
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      tint: { value: V(1, 1, 1) },
      panorama: { value: panorama },
      winter,
      time,
      portrait: { value: 0 },
    },
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D panorama;
      uniform vec3 tint;
      uniform float winter, time, portrait;
      varying vec3 ray;
      void main(){
        vec3 dir=normalize(ray);
        float lon=atan(dir.x,-dir.z);
        float lat=asin(dir.y);
        vec2 coord=vec2(.475+lon/2.094395, .665+lat/1.19);
        vec3 wash=texture2D(panorama,coord).rgb;
        float grey=dot(wash,vec3(.24,.6,.16));
        vec3 color=mix(vec3(grey),wash,.53);
        color=(color-.73)*1.19+.72;
        color=mix(color,vec3(.93,.886,.801),1.-smoothstep(-.69,-.41,lat));
        vec3 sunDir=normalize(mix(vec3(-.411,.129,-1.),vec3(-.195,.343,-1.),portrait));
        float r=distance(dir,sunDir);
        float streak=texture2D(panorama,coord+vec2(.002*time,.03)).g;
        float disk=1.-smoothstep(.083,.084,r+.0007*sin(lon*620.));
        vec3 red=vec3(.873,.251,.119)+(.92-wash.g)*.22;
        red+=.33*smoothstep(.933,.99,streak);
        red=mix(red,vec3(3.,2.35,1.7),1.-smoothstep(.25,.6,tint.r));
        color=mix(color,red,disk*(.98-.36*smoothstep(.945,.99,wash.g)));
        color+=vec3(.045,.018,.004)*exp(-r*5.);
        color=mix(color,vec3(grey*.91,grey*.965,grey*1.055),winter*.72);
        float cloud=texture2D(panorama,coord*.87+vec2(.0034*time,.08)).r;
        color+=.086*(cloud-.78)*smoothstep(.0,.46,lat);
        gl_FragColor=vec4(color*tint,1.);
      }
    `,
  })
  scene.userData.tint = material.uniforms.tint.value
  const dome = mesh(scene, new T.SphereGeometry(120, 52, 32), material)
  dome.onBeforeRender = () => {
    material.uniforms.portrait.value = 1 - smoothstep(innerWidth / innerHeight, 0.5, 1.08)
  }
  dome.castShadow = false
  dome.renderOrder = -100
  return dome
}

export function atmosphere(scene: T.Scene) {
  const cloud = paint(256, (c) => {
    for (let i = 0; i < 320; i++) {
      const a = rand(-PI, PI),
        r = rand(0, 94),
        x = 128 + r * sin(a),
        y = 128 + r * cos(a)
      const grad = c.createRadialGradient(x, y, 0, x, y, 32)
      grad.addColorStop(0, '#fff9eb30')
      grad.addColorStop(1, '#fff7ec00')
      c.fillStyle = grad
      c.fillRect(x - 32, y - 32, 64, 64)
    }
  })
  const fog = new T.SpriteMaterial({ map: cloud, transparent: true, opacity: 0.48, depthWrite: false })
  const mist = Array.from({ length: 58 }, (_, i) => {
    const sprite = new T.Sprite(fog)
    sprite.scale.set(rand(13, 32), rand(4, 11), 1)
    scene.add(sprite)
    const s = rand(4, 168)
    sprite.position.set(rand(-20, 20), Math.min(9, s * 0.16) - rand(6, 12), -s)
    if (i < 6) sprite.position.set(rand(6, 14), rand(-5, -3), -rand(10, 16))
    return { sprite, x: sprite.position.x }
  })

  const wing = new T.BufferGeometry()
  wing.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [0, 0, 0, 0.44, 0.16, 0, 0.88, 0.02, -0.19, 0.73, -0.06, -0.26, 0.44, 0.03, -0.28, 0, -0.03, -0.17],
      3,
    ),
  )
  wing.setIndex([0, 1, 4, 1, 2, 3, 3, 4, 1, 0, 4, 5])
  const silhouette = new T.MeshBasicMaterial({ color: 0x241f20, side: T.DoubleSide })
  // Distant silhouettes share one draw. The close birds in flock.ts have articulated rigs.
  const silhouettes = new T.InstancedMesh(wing, silhouette, 38)
  silhouettes.frustumCulled = false
  scene.add(silhouettes)
  const birds = Array.from({ length: 19 }, (_, i) => {
    const g = new T.Group()
    const wings = [-1, 1].map((dir) => {
      const o = new T.Object3D()
      g.add(o)
      o.rotation.y = dir < 0 ? PI : 0
      return o
    })
    g.rotation.y = rand(-1.13, -0.55)
    g.rotation.z = rand(-0.35, 0.35)
    g.scale.setScalar(rand(0.32, 0.62))
    return { g, wings, phase: rand(0, 7), x: rand(-5, 4), y: rand(-1, 2), z: rand(-6, 5), flock: i < 10 }
  })
  const leafGeo = new T.BufferGeometry()
  leafGeo.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [0, 0, 0.13, -0.065, 0.016, 0, 0, 0, -0.12, 0.065, 0.016, 0, 0, -0.013, 0],
      3,
    ),
  )
  leafGeo.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4])
  const leafMat = new T.MeshBasicMaterial({ color: 0xbc331a, side: T.DoubleSide })
  const leaves = new T.InstancedMesh(leafGeo, leafMat, 130)
  leaves.frustumCulled = false
  scene.add(leaves)
  const dummy = new T.Object3D()
  const seeds = Array.from({ length: leaves.count }, () => V(rand(-13, 13), rand(-5, 10), rand(-29, 4)))
  return (t: number, pos: T.Vector3) => {
    time.value = t
    winter.value = smoothstep(-pos.z, 118, 137)
    mist.forEach(({ sprite, x }, i) => {
      sprite.visible = Math.abs(pos.z - sprite.position.z) < 39
      sprite.position.x = x + sin(t * 0.14 + i) * 2.9
      sprite.material.color.copy((scene.fog as T.FogExp2).color)
    })
    birds.forEach(({ g, wings, x, y, z, phase, flock }, index) => {
      const glide = flock ? t * 0.071 : t * 0.044 + 3
      g.position.set(
        23 * sin(glide - 0.83) + x,
        (flock ? 5.7 : 8.6) + y + sin(glide * 3 + phase) * 0.33,
        pos.z - 30 + z + cos(glide) * 5,
      )
      wings.forEach(
        (w, i) =>
          (w.rotation.z =
            (i ? -1 : 1) * (0.22 + 0.55 * sin(phase + t * 6) * clamp(sin(phase + t * 1.1) + 0.5, 0, 1))),
      )
      g.updateMatrixWorld()
      wings.forEach((w, i) => silhouettes.setMatrixAt(2 * index + i, w.matrixWorld))
    })
    silhouettes.instanceMatrix.needsUpdate = true
    leafMat.color.set(0xb83216).lerp(new T.Color(0xffffff), winter.value)
    seeds.forEach((a, i) => {
      dummy.position.set(
        ((a.x + 13 + t * 1.3) % 26) - 13 + sin(i + t),
        pos.y + 10 - ((t * 0.89 + a.y + 5) % 15),
        pos.z + a.z + sin(i + t * 0.61),
      )
      dummy.rotation.set(t * 2 + i, t + i * 0.35, i + t)
      dummy.scale.setScalar(lerp(0.72, 0.32, winter.value))
      dummy.updateMatrix()
      leaves.setMatrixAt(i, dummy.matrix)
    })
    leaves.instanceMatrix.needsUpdate = true
  }
}
