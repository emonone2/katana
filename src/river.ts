import * as T from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { V, cos, sin, PI, mesh, group, batch, darkRock, clamp } from './art'
import { waterNoise } from './waterfall'

// Same deep-water dispersion and directions on the CPU (buoyancy) and GPU.
const waves = [
  [0.54, 0.84, 0.081, 4.36],
  [-0.85, 0.52, 0.045, 2.33],
  [0.2, -0.98, 0.025, 1.38],
  [0.93, 0.37, 0.014, 0.76],
].map(([x, z, a, len]) => new T.Vector4(x, z, a, (2 * PI) / len))
export const level = 9.68
export function surface(x: number, z: number, t: number) {
  let y = level
  for (const w of waves) y += w.z * sin(w.w * (w.x * x + w.y * z) - Math.sqrt(9.81 * w.w) * t)
  return y
}

// One copy of opaque scene colour shared by all distortion effects per frame.
export function backdrop(scene: T.Scene) {
  const size = new T.Vector2()
  const buffer = { value: new T.FramebufferTexture(1, 1) }
  let frame = -1
  function capture(renderer: T.WebGLRenderer) {
    if (renderer.getRenderTarget() || renderer.info.render.frame === frame) return
    frame = renderer.info.render.frame
    renderer.getDrawingBufferSize(size)
    const tex = buffer.value
    if (tex.image.width !== size.x || tex.image.height !== size.y) {
      tex.dispose()
      buffer.value = new T.FramebufferTexture(size.x, size.y)
      buffer.value.magFilter = buffer.value.minFilter = T.LinearFilter
    }
    renderer.copyFramebufferToTexture(buffer.value)
  }
  return (scene.userData.backdrop ??= {
    capture,
    uniforms: { backgroundMap: buffer, resolution: { value: size } },
  })
}
export function riverSurface(scene: T.Scene) {
  const bed = group(scene)
  const pebble = new T.DodecahedronGeometry(1, 0)
  for (let i = 0; i < 87; i++) {
    const x = (i % 2 ? 1 : -1) * (3.39 + sin(i * 51) * 0.83),
      z = -115 - ((i * 3.79) % 14)
    const r = 0.22 + 0.23 * (1 + cos(i * 7))
    const m = mesh(bed, pebble, darkRock, x, level - 0.46, z)
    m.scale.set(r, 0.64 * r, r * 1.72)
    m.rotation.y = i
  }
  batch(bed)
  const back = backdrop(scene)
  const circles = Array.from({ length: 6 }, () => V(0, 0, -10))
  const boat = V(0, -118, 0)
  const mirror = new Reflector(new T.PlaneGeometry(15, 14.25), {
    textureWidth: 512,
    textureHeight: 384,
    multisample: 0,
    clipBias: 0.002,
  })
  mirror.rotation.x = -PI / 2
  mirror.position.set(0, level, -122)
  mirror.updateMatrixWorld()
  const inverse = mirror.matrixWorld.clone().invert()
  const projector = new T.Matrix4()
  const useMirror = { value: false }
  let active = false,
    last = -1,
    interval = 0
  const clock = { value: 0 },
    sunlight = { value: 1 }
  const shader = new T.ShaderMaterial({
    uniforms: {
      ...back.uniforms,
      useMirror,
      mirrorMap: { value: mirror.getRenderTarget().texture },
      projector: { value: projector },
      t: clock,
      waves: { value: waves },
      panorama: { value: scene.userData.panorama },
      rings: { value: circles },
      boat: { value: boat },
      rain: { value: 0 },
      sunlight,
    },
    transparent: true,
    vertexShader: `
   uniform vec4 waves[4];
   uniform float t;
   uniform vec3 boat;
   uniform vec3 rings[6];
   varying vec3 world;
   varying float foam;
   void main(){
     world=(modelMatrix*vec4(position,1.)).xyz;
     vec2 xz=world.xz;
     float crest=0.;
     for(int i=0;i<4;i++){
       vec4 w=waves[i];
       float theta=w.w*dot(xz,w.xy)-sqrt(9.81*w.w)*t;
       world.y+=w.z*sin(theta);
       world.xz+=w.xy*.59*w.z*cos(theta);
       crest+=w.w*w.z*sin(theta);
     }
     vec2 local=xz-boat.xy;
     vec2 q=abs(local)-vec2(2.02,2.32);
     float edge=length(max(q,0.))+min(max(q.x,q.y),0.);
     float wake=abs(abs(local.x)-1.67-.48*(local.y-2.));
     float trail=smoothstep(1.9,2.6,local.y)*exp(-.31*max(local.y-2.,0.))*boat.z;
     float turbulence=trail*exp(-1.75*wake);
     world.y+=.086*turbulence*sin(11.*wake-t*6.)+.048*exp(-abs(edge)*3.)*cos(t*7.-edge*8.);
     foam=.82*exp(-abs(edge)*3.)+.31*smoothstep(.19,.36,crest)+turbulence;
     for(int i=0;i<6;i++){
       float age=t-rings[i].z;
       float r=distance(xz,rings[i].xy)-age*1.78;
       float kick=max(0.,1.-age*.66)*exp(-r*r*6.);
       world.y+=kick*.108*cos(r*13.);
       foam+=kick;
     }
     gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
    fragmentShader: `
   uniform sampler2D panorama,backgroundMap,mirrorMap;
   uniform mat4 projector;
   uniform bool useMirror;
   uniform vec2 resolution;
   uniform float t,sunlight,rain;
   varying vec3 world;
   varying float foam;
   ${waterNoise}
   void main(){
     vec2 p=world.xz;
     vec2 uv=p-vec2(t*.19,t*.77);
     float current=noise(uv*vec2(7.,4.))+noise((p.yx+t*.34)*vec2(12.,21.))*.44;
     vec3 n=normalize(cross(dFdx(world),dFdy(world)));
     n=normalize(n+vec3(.036*sin(uv.x*45.+current*8.),0.,.057*sin(uv.y*27.+current*7.)));
     vec2 cell=floor(p*3.);
     float age=fract(t*1.8+fract(sin(dot(cell,vec2(27.,113.)))*4358.));
     vec2 drop=fract(p*3.)-.5;
     float ring=rain*(1.-age)*exp(-900.*pow(abs(length(drop)-age*.5),2.));
     n=normalize(n+vec3(drop.x,0.,drop.y)*ring*.84);
     vec3 v=normalize(cameraPosition-world);
     float nv=max(0.,dot(n,v));
     float f=.052+.948*pow(1.-nv,3.6);
     vec3 r=reflect(-v,n);
     vec2 sky=vec2(.475+atan(r.x,-r.z)/2.094395,.665+asin(clamp(r.y,-1.,1.))/1.19);
     vec3 reflection=texture2D(panorama,sky).rgb;
     if(useMirror){
       vec4 projected=projector*vec4(world,1.);
       vec2 coord=projected.xy/projected.w+n.xz*.067;
       vec2 bounds=min(coord,1.-coord);
       float weight=smoothstep(.0,.06,min(bounds.x,bounds.y));
       vec3 reflected=texture2D(mirrorMap,coord).rgb;
       reflection=mix(reflection,sqrt(clamp(reflected,0.,1.)),weight*.87);
     }
     float glints=pow(max(dot(r,normalize(vec3(-.52,.68,-.48))),0.),136.);
     vec2 ndc=gl_FragCoord.xy/resolution;
     float shore=min(min(4.88-abs(p.x)+noise(p*1.57)*.76,129.+p.y),-115.-p.y);
     float depth=.09+2.8*smoothstep(.05,3.27,shore);
     vec3 floorColor=texture2D(backgroundMap,ndc+n.xz*.021*depth).rgb;
     vec3 absorb=exp(-vec3(1.25,.71,.59)*depth/max(.4,nv));
     vec3 water=mix(vec3(.228,.51,.47),vec3(.043,.205,.25),smoothstep(.18,2.8,depth));
     water+=vec3(.19,.33,.32)*smoothstep(1.18,1.29,current)*.48;
     water+=.22*step(.988,noise(uv*44.))*exp(-depth);
     water=mix(water,floorColor,absorb);
     vec3 col=mix(water,reflection,clamp(.17+f*.88,0.,1.))+vec3(1.,.89,.65)*glints;
     float white=foam+(.32+.94*noise(uv*3.3))*(1.-smoothstep(.01,.72,shore));
     float bubbles=smoothstep(.81,1.12,white*.83+current*.61);
     col=mix(col,vec3(.86,.96,.94),bubbles*.88);
     gl_FragColor=vec4(col*sunlight,1.);
   }`,
  })
  const high = new T.PlaneGeometry(15, 14.25, 125, 118).rotateX(-PI / 2)
  const low = new T.PlaneGeometry(15, 14.25, 66, 64).rotateX(-PI / 2)
  const sheet = mesh(scene, high, shader, 0, level, -122)
  // Reflector provides the clipped mirror camera. Only the displaced surface is drawn.
  sheet.onBeforeRender = (renderer, scene, camera, geometry, material, group) => {
    useMirror.value = active && camera.position.y > level && renderer.extensions.has('EXT_color_buffer_float')
    if (useMirror.value && clock.value - last >= interval) {
      last = clock.value
      sheet.visible = false
      mirror.onBeforeRender(renderer, scene, camera, geometry, material, group)
      sheet.visible = true
      const uniforms = (mirror.material as T.ShaderMaterial).uniforms
      projector.copy(uniforms.textureMatrix.value).multiply(inverse)
    }
    back.capture(renderer)
  }
  sheet.castShadow = false
  sheet.renderOrder = -3
  let index = 0
  function ripple(p: T.Vector3) {
    circles[index++ % circles.length].set(p.x, p.z, clock.value)
  }
  function update(t: number, pos: T.Vector3, speed: number) {
    clock.value = t
    boat.set(pos.x, pos.z, clamp(speed * 0.49, 0, 1))
  }
  function visible(s: number, quality: number, light: number, rain: number) {
    shader.uniforms.rain.value = rain
    active = quality >= 2 && Math.abs(s - 122) < 15
    interval = quality === 2 ? 1 / 30 : 0
    sunlight.value = light
    bed.visible = sheet.visible = Math.abs(s - 122) < [24, 31, 37, 43][quality]
    sheet.geometry = quality < 2 || Math.abs(s - 122) > 14 ? low : high
  }
  return { update, ripple, visible }
}
