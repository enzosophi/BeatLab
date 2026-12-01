// Carrega a biblioteca 3D (three.js) só quando o café abre, tentando dois servidores.
// Também guarda os atalhos que os outros arquivos do café usam para montar peças.
const HOSTS = [
  'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js',
  'https://unpkg.com/three@0.170.0/build/three.module.min.js',
];

export let T;

export async function loadThree() {
  for (const url of HOSTS) {
    try { return (T = await import(url)); } catch { /* tenta o próximo */ }
  }
  throw new Error('sem acesso à biblioteca 3D');
}

export const std = (color, rough = 0.8, metal = 0, extra = {}) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });

// Cria a peça, posiciona, liga as sombras e pendura no grupo.
export function add(parent, geo, mat, x = 0, y = 0, z = 0, cast = true) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export const box = (w, h, d) => new T.BoxGeometry(w, h, d);
export const cyl = (rt, rb, h, seg = 32, open = false) => new T.CylinderGeometry(rt, rb, h, seg, 1, open);
export const ball = (r, seg = 20) => new T.SphereGeometry(r, seg, Math.round(seg * 0.7));

// Caixa com quinas arredondadas (w × h no desenho, d de espessura).
export function rbox(w, h, d, r = 0.01) {
  const s = new T.Shape(), x = w / 2 - r, y = h / 2 - r;
  s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI);
  s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5); s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2);
  const b = Math.min(r, d / 3) * 0.6;
  return new T.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: 0, bevelOffset: 0, bevelSegments: 2, curveSegments: 5 }).translate(0, 0, -d / 2 + b);
}

// Tubo que passa pelos pontos [x, y, z].
export const tube = (pts, r, seg = 24, rad = 10) =>
  new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), seg, r, rad);

// Sorteio com semente: o café é sempre igual.
export function random(seed) {
  let s = seed;
  return (a = 1, b) => { s = (s * 16807) % 2147483647; const r = s / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
}
