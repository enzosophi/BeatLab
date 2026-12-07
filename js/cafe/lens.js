// A "lente": a cena é desenhada com luz de verdade (sem limite de brilho) e aqui vira imagem de tela,
// com brilho suave em volta do que é muito claro, tons de filme, vinheta e um grão bem leve.
import { T } from './three.js';

export function createLens(renderer) {
  const rt = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, samples: 4 });
  // Cópia pequena e já desfocada (mipmaps), de onde sai o brilho. A cópia limpa pixels inválidos, que se espalhariam no desfoque.
  const glow = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
  const u = { tex: { value: rt.texture }, small: { value: glow.texture }, t: { value: 0 }, exposure: { value: 1.44 }, aspect: { value: 1 } };
  const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const vertexShader = 'varying vec2 v; void main() { v = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const CLEAN = 'vec3 clean(vec3 c) { return min(max(c, 0.0), 40.0); }';
  const copy = new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader, fragmentShader: `uniform sampler2D tex; varying vec2 v; ${CLEAN} void main() { gl_FragColor = vec4(clean(texture2D(tex, v).rgb), 1.0); }` });
  const final = new T.ShaderMaterial({
    uniforms: u, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader,
    fragmentShader: `uniform sampler2D tex, small; uniform float t, exposure, aspect; varying vec2 v; ${CLEAN}
      vec3 blur(float lod) {
        vec2 o = exp2(lod) / vec2(textureSize(small, 0)) * 0.75;
        return (textureLod(small, v + o, lod).rgb + textureLod(small, v + vec2(-o.x, o.y), lod).rgb
          + textureLod(small, v + vec2(o.x, -o.y), lod).rgb + textureLod(small, v - o, lod).rgb + textureLod(small, v, lod).rgb * 2.0) / 6.0;
      }
      vec3 film(vec3 c) { // ACES (aproximação de Stephen Hill)
        const mat3 A = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
        const mat3 B = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
        c = A * c;
        c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
        return clamp(B * c, 0.0, 1.0);
      }
      void main() {
        vec3 c = clean(texture2D(tex, v).rgb), g = blur(1.0) * 0.4 + blur(2.0) * 0.35 + blur(3.0) * 0.25;
        c += max(g - 1.0, 0.0) * 0.1 + (g - c) * 0.012;
        c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 0.86); // tira um pouco da saturação
        c = film(max(c, 0.0) * exposure);
        c = mix(c, c * c * (3.0 - 2.0 * c), -0.12); // abre um pouco as sombras e segura os brancos (menos contraste)
        c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        vec2 q = (v - 0.5) * vec2(mix(1.0, aspect, 0.35), 1.0);
        c *= 1.0 - smoothstep(0.28, 0.95, length(q)) * 0.3;
        c += (fract(sin(dot(gl_FragCoord.xy + fract(t) * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.016;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const quad = new T.Mesh(geo, final);
  quad.frustumCulled = false;
  scene.add(quad);
  return {
    rt,
    size(w, h) { rt.setSize(Math.max(2, Math.round(w)), Math.max(2, Math.round(h))); glow.setSize(Math.max(2, Math.round(w / 4)), Math.max(2, Math.round(h / 4))); u.aspect.value = w / h; },
    render(world, view, now) {
      u.t.value = now / 1000;
      renderer.setRenderTarget(rt);
      renderer.render(world, view);
      quad.material = copy;
      renderer.setRenderTarget(glow);
      renderer.render(scene, cam);
      quad.material = final;
      renderer.setRenderTarget(null);
      renderer.render(scene, cam);
    },
  };
}
