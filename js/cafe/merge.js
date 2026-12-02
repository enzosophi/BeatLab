// Junta os objetos parados que usam o mesmo material num objeto só. A placa de vídeo recebe muito menos
// pedidos de "desenhe isto" por quadro, e a imagem fica idêntica: cada pedaço leva junto a própria posição.
// Fica de fora: o que se mexe ou muda de cor (marcado com keep), o que se clica, materiais com shader próprio,
// vidro e transparências (a ordem de desenho mudaria o resultado), objetos espelhados e instanciados.
import { T } from './three.js';

// Contato escuro no chão: preto com transparência dá o mesmo resultado em qualquer ordem, então pode juntar.
const darkOverlay = m => m.isMeshBasicMaterial && m.transparent && m.color.getHex() === 0 && m.blending === T.NormalBlending;

function mergeable(o) {
  if (!o.isMesh || o.isInstancedMesh || o.userData.keep || !o.visible) return false;
  const m = o.material;
  if (Array.isArray(m) || !m.visible) return false;
  if (m.onBeforeCompile !== T.Material.prototype.onBeforeCompile) return false;
  if (m.transparent && !darkOverlay(m)) return false;
  for (let p = o; p; p = p.parent) if (!p.visible || p.userData.keep) return false;
  return o.matrixWorld.determinant() > 0;
}

// Materiais com os mesmos valores contam como um só (muitos foram criados repetidos).
const texId = t => (t ? t.uuid : '');
function materialKey(m) {
  return [m.type, m.color?.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.roughness, m.metalness, m.opacity, m.transparent, m.side,
    m.envMapIntensity, m.depthWrite, m.blending, m.normalScale?.x, m.normalScale?.y, m.clearcoat, texId(m.map), texId(m.normalMap),
    texId(m.roughnessMap), texId(m.bumpMap), m.bumpScale].join('|');
}

// Passa a geometria para coordenadas do mundo, sem índice, só com posição, normal e uv.
function bake(o) {
  let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  g.applyMatrix4(o.matrixWorld);
  return g;
}

function combine(geos) {
  const n = geos.reduce((s, g) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let k = 0;
  for (const g of geos) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, k * 3);
    nor.set(g.attributes.normal.array, k * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, k * 2);
    k += c;
    g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.BufferAttribute(nor, 3));
  out.setAttribute('uv', new T.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

// Devolve quantos objetos viraram quantos.
export function mergeStatic(scene) {
  scene.updateMatrixWorld(true);
  const groups = new Map(), found = [];
  scene.traverse(o => { if (mergeable(o)) found.push(o); });
  for (const o of found) {
    const key = materialKey(o.material) + '|' + o.castShadow + '|' + o.receiveShadow;
    if (!groups.has(key)) groups.set(key, { mat: o.material, cast: o.castShadow, receive: o.receiveShadow, list: [] });
    groups.get(key).list.push(o);
  }
  let made = 0;
  for (const { mat, cast, receive, list } of groups.values()) {
    if (list.length < 2) continue;
    const mesh = new T.Mesh(combine(list.map(bake)), mat);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    list.forEach(o => o.removeFromParent());
    made++;
  }
  return { from: found.length, to: found.length - [...groups.values()].filter(g => g.list.length > 1).reduce((s, g) => s + g.list.length, 0) + made };
}
