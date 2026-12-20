import * as T from 'three'

// Integrate light through a small number of depth-tested slices of air.
// Sampling the existing sun map keeps silhouettes of trees and roofs in the mist.
export function shafts(scene: T.Scene, sun: T.DirectionalLight) {
  const uniforms = {
    shadowTex: { value: null as T.Texture | null },
    lightMatrix: { value: sun.shadow.matrix },
    amount: { value: 0 },
    hue: { value: sun.color },
    floorY: { value: 0 },
    layers: { value: 1 },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float layers;
      varying vec3 point;
      void main(){
        float z=2.+(float(gl_InstanceID)+.5)*22./layers;
        vec2 scale=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        vec3 v=vec3(position.xy*z/scale,-z);
        point=cameraPosition+v*mat3(viewMatrix);
        gl_Position=projectionMatrix*vec4(v,1.);
      }`,
    fragmentShader: `
      #include <packing>
      uniform sampler2D shadowTex;
      uniform mat4 lightMatrix;
      uniform vec3 hue;
      uniform float amount,floorY,layers;
      varying vec3 point;
      void main(){
        vec3 s=(lightMatrix*vec4(point,1.)).xyz;
        float fade=1.-smoothstep(.36,.5,max(abs(s.x-.5),abs(s.y-.5)));
        float lit=step(s.z,unpackRGBAToDepth(texture2D(shadowTex,s.xy)));
        float haze=1.-smoothstep(1.,10.,point.y-floorY);
        gl_FragColor=vec4(hue,lit*fade*haze*amount/layers);
      }`,
  })
  const slices = new T.InstancedMesh(new T.PlaneGeometry(2, 2), mat, 16)
  slices.frustumCulled = false
  slices.onBeforeRender = () => {
    uniforms.shadowTex.value = sun.shadow.map?.texture ?? null
  }
  scene.add(slices)
  return (q: number, y: number, amount: number) => {
    slices.visible = q > 0 && amount > 0.01
    slices.count = uniforms.layers.value = [0, 5, 10, 16][q]
    uniforms.amount.value = amount
    uniforms.floorY.value = y
  }
}
