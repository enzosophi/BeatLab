// Luz do café: sol baixo entrando pela fachada, céu, reflexos de ambiente e o piso polido que espelha a sala.
import { T, box } from './three.js';

// Reflexos: uma salinha de luz (janela grande à esquerda, forro claro) vira o mapa de ambiente.
function environment(renderer) {
  const s = new T.Scene(), put = (w, h, d, x, y, z, color) => {
    const m = new T.Mesh(box(w, h, d), new T.MeshBasicMaterial({ color }));
    m.position.set(x, y, z); s.add(m);
  };
  s.background = new T.Color('#85878a');
  for (let i = 0; i < 3; i++) put(0.2, 6, 1.8, -8, 3, 2 + i * 2.3, new T.Color(4.2, 4.3, 4.4)); // o trecho de vidro da esquerda
  put(0.2, 4.5, 9, -8, 2.3, -2.5, '#bdbab4'); // a parede de mármore
  put(14, 0.2, 10, 0, 6, 0, '#cfcfcd'); put(16, 0.2, 16, 0, -2, 0, '#4b4c4e'); put(3, 0.2, 1, 3, 5.5, 1, new T.Color(6, 5.4, 4.6));
  const p = new T.PMREMGenerator(renderer), t = p.fromScene(s, 0.02).texture;
  p.dispose();
  return t;
}

export const SUN = [-13, 8.2, 8], SUN_TO = [-1, 0.4, -0.6];

export function buildLight(scene, renderer) {
  scene.environment = environment(renderer);
  scene.environmentIntensity = 0.45;
  // Luz menos saturada e com menos contraste: céu quase branco, sol só um pouco quente.
  scene.add(new T.HemisphereLight('#e8ebee', '#77736d', 0.6));
  const sun = new T.DirectionalLight('#fff3e3', 2.25), size = Math.min(4096, renderer.capabilities.maxTextureSize);
  sun.position.set(...SUN); sun.target.position.set(...SUN_TO);
  sun.castShadow = true;
  sun.shadow.mapSize.set(size, size);
  Object.assign(sun.shadow.camera, { left: -9.5, right: 9, top: 8, bottom: -7.5, near: 1, far: 34 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
}

// Espelha a sala no piso: uma câmera embaixo do chão desenha a cena, e o material do piso mistura essa imagem
// conforme o ângulo (mais reflexo de longe) e a aspereza de cada placa.
export function mirrorFloor(floor, scene, detail) {
  const rt = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType }), vcam = new T.PerspectiveCamera();
  const u = { uR: { value: rt.texture }, uTM: { value: new T.Matrix4() }, uK: { value: 1 }, uD: { value: detail.map }, uDN: { value: detail.normalMap } };
  const bias = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), dir = new T.Vector3();
  floor.material.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uTM; varying vec4 vR;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvR = uTM * modelMatrix * vec4(transformed, 1.0);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uR, uD, uDN; uniform float uK; varying vec4 vR;')
      // Detalhe fino do granito, repetido 4× dentro de cada repetição da textura grande.
      .replace('#include <map_fragment>', '#include <map_fragment>\nvec3 gd = texture2D(uD, vMapUv * 4.0).rgb; diffuseColor.rgb *= mix(vec3(1.0), gd * 1.1, 0.55);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nvec3 dn = texture2D(uDN, vMapUv * 4.0).xyz * 2.0 - 1.0; normal = normalize(normal + (tbn * dn - nonPerturbedNormal) * 0.35);')
      .replace('#include <opaque_fragment>', `
        if (uK > 0.0) {
          vec2 rc = vR.xy / max(vR.w, 0.001) + (normal.xy - nonPerturbedNormal.xy) * 0.05;
          float b = 0.0006 + 0.011 * roughnessFactor * roughnessFactor;
          vec3 refl = vec3(0.0);
          for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) refl += texture2D(uR, rc + vec2(float(i), float(j) * 1.6) * b * 0.5).rgb;
          float f = 0.05 + 0.95 * pow(1.0 - saturate(dot(nonPerturbedNormal, normalize(vViewPosition))), 4.0);
          outgoingLight = mix(outgoingLight, clamp(refl / 25.0, 0.0, 12.0), clamp(f * uK * (1.15 - roughnessFactor), 0.0, 0.6));
        }
        #include <opaque_fragment>`);
  };
  return {
    set on(v) { u.uK.value = v ? 1.5 : 0; },
    get on() { return u.uK.value > 0; },
    size(w, h) { rt.setSize(Math.max(2, Math.round(w / 2)), Math.max(2, Math.round(h / 2))); },
    render(renderer, cam) {
      if (!u.uK.value) return;
      cam.updateMatrixWorld();
      const p = cam.position;
      cam.getWorldDirection(dir);
      vcam.position.set(p.x, -p.y, p.z);
      vcam.up.set(0, -1, 0);
      vcam.lookAt(p.x + dir.x, -p.y - dir.y, p.z + dir.z);
      vcam.projectionMatrix.copy(cam.projectionMatrix);
      vcam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
      vcam.updateMatrixWorld();
      u.uTM.value.copy(bias).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse);
      floor.visible = false;
      renderer.setRenderTarget(rt);
      renderer.render(scene, vcam);
      floor.visible = true;
    },
  };
}
