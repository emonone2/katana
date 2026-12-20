import * as T from 'three'

// One signed crosswind in world space. Its integral also advects petals.
export const breeze = { value: 0 }
const phase = { value: 0 }
export function setWind(t: number, gust: number) {
  phase.value = t
  breeze.value = (0.41 + 0.28 * Math.sin(t * 0.8) + 0.37 * Math.sin(t * 0.36)) * (1 + gust * 2.1)
}

// Vertices in baked sections share the same wave, including adjacent branches.
export function sway(m: T.Material, weight: string) {
  m.customProgramCacheKey = () => weight
  m.onBeforeCompile = (shader) => {
    shader.uniforms.breeze = breeze
    shader.uniforms.seasonTime = phase
    shader.vertexShader =
      'uniform float breeze,seasonTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec3 at=(modelMatrix*vec4(position,1.)).xyz;
      float gust=breeze*(.73+.27*sin(at.z*1.7+seasonTime*2.5+at.x));
      transformed.x+=gust*(${weight});
    `,
      )
  }
  return m
}
