// A parede de discos: uma prateleira cheia de lombadas e, embaixo, as nove capas dos gêneros de frente.
import { T, std, add, box, cyl, random } from './three.js';
import { STYLES } from '../data/styles/index.js';
import { coverSVG, inks } from '../ui/covers.js';
import { vinyl, spine, wood } from './textures.js';
import { contact } from './room.js';

const SIZE = 0.31, WALL = -1.9, TOP = 1.02;
// Caixote de discos em cima do balcão, virado para quem está atrás dele (a câmera).
export const BIN = { x: -0.75, z: 0.12, turn: 0 }; // de frente para o salão

// Transforma a capa (SVG) em textura, com a faixa do nome igual à do card.
async function coverTexture(i, s) {
  const c = document.createElement('canvas'), S = 512, B = 84, k = inks(s), g = c.getContext('2d');
  c.width = c.height = S;
  const svg = coverSVG(i, s).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" ');
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  try { await img.decode(); g.drawImage(img, 0, B / 2, S, S); } catch { g.fillStyle = k.a; g.fillRect(0, 0, S, S); }
  g.fillStyle = k.paper; g.fillRect(0, 0, S, B);
  g.fillStyle = '#111'; g.font = '900 52px Anybody, Impact, sans-serif';
  g.fillText(s.nome, 22, 61, S - 44);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function buildShelf(scene) {
  const g = new T.Group(), rnd = random(77), metal = std('#a3a6a8', 0.5, 0.3), white = std('#f4f3f0', 0.5), hits = [];
  scene.add(g);
  const len = 3.6, cx = -0.48;

  // Trilhos na parede e a prateleira das lombadas.
  for (let i = 0; i < 6; i++) add(g, box(0.028, 1.28, 0.02), metal, cx - 1.65 + i * 0.66, 1.72, WALL + 0.012);
  add(g, box(len, 0.02, 0.3), white, cx, 1.7, WALL + 0.15);

  // Lombadas: um único desenho repetido centenas de vezes, para ficar leve.
  const cols = ['#e9e4d8', '#d8d2c4', '#f2efe8', '#c8bfae', '#a9a294', '#6e6a63', '#3a3835', '#23211f', '#8d5a45', '#a8423a', '#c98a4b', '#5f7d86', '#39566b', '#7a8d6a', '#d6b8ac', '#b7a1b5'];
  const n = 560, m = new T.InstancedMesh(box(1, 1, 1), std('#ffffff', 0.75, 0, spine()), n), o = new T.Object3D(), c = new T.Color();
  let x = cx - len / 2 + 0.04, k = 0;
  for (; k < n && x < cx + len / 2 - 0.04; k++) {
    const w = rnd(0.0045, 0.0085);
    x += w + 0.0008;
    o.position.set(x, 1.712 + 0.157, WALL + 0.15 + rnd(-0.012, 0.012));
    o.scale.set(w, rnd(0.308, 0.316), 0.27);
    o.rotation.z = rnd(-0.008, 0.008);
    o.updateMatrix();
    m.setMatrixAt(k, o.matrix);
    m.setColorAt(k, c.set(cols[Math.floor(rnd(cols.length))]).offsetHSL(0, 0, rnd(-0.06, 0.06)));
  }
  m.count = k;
  m.castShadow = m.receiveShadow = true;
  g.add(m);

  // Expositor em degraus, como nas lojas de disco: cada capa fica um degrau acima da da frente,
  // então a faixa com o nome de todas aparece e dá para apontar qualquer uma.
  const bin = new T.Group(), crate = std('#c9955c', 1, 0, wood(1, 0.4));
  bin.position.set(BIN.x, TOP, BIN.z);
  bin.rotation.y = BIN.turn;
  g.add(bin);
  const W = 0.36, STEP = 0.045, DEEP = 0.036, t = 0.012, discs = STYLES.length, D = discs * DEEP + 0.03;
  const zOf = i => D / 2 - 0.03 - i * DEEP, yOf = i => t + i * STEP;
  add(bin, box(W, t, D), crate, 0, t / 2, 0);
  for (let i = 1; i < discs; i++) add(bin, box(W, yOf(i) - t, DEEP), crate, 0, t + (yOf(i) - t) / 2, zOf(i) - 0.004);
  contact(g, BIN.x, BIN.z, 0.42, D + 0.04, 0.7, TOP + 0.002);

  const geo = box(SIZE, SIZE, 0.008).translate(0, SIZE / 2, 0), edge = std('#d9d5cc', 0.8); // origem na borda de baixo
  const covers = STYLES.map((s, i) => {
    const front = std('#ffffff', 0.6, 0, { emissive: '#ffffff', emissiveIntensity: 0 });
    // Apoiada no degrau, encostada na de trás (inclinada para trás, girando pela borda de baixo).
    const mesh = add(bin, geo, [edge, edge, edge, edge, front, edge], 0, yOf(i) + 0.002, zOf(i) + 0.008);
    mesh.rotation.x = -0.08;
    mesh.userData = { i, home: mesh.position.clone(), lift: 0 };
    hits.push(mesh);
    return mesh;
  });
  const ready = document.fonts.load('900 52px Anybody').catch(() => {}).then(() =>
    Promise.all(STYLES.map(async (s, i) => {
      covers[i].material[4].map?.dispose();
      covers[i].material[4].map = await coverTexture(i, s);
      covers[i].material[4].needsUpdate = true;
    })));

  // O disco que voa do caixote até o prato.
  const fly = add(g, cyl(0.152, 0.152, 0.004, 64), [std('#0b0b0c', 0.4), std('#ffffff', 0.35), std('#0b0b0c', 0.4)]);
  fly.visible = false;

  const labels = {};
  const label = i => {
    const s = STYLES[i], k2 = inks(s);
    return (labels[i] ||= vinyl(k2.a, k2.b, k2.deep, s.nome));
  };
  // A capa muda com a batida: refaz a do estilo `i` ao voltar para o café.
  const refresh = async i => {
    const t = await coverTexture(i, STYLES[i]), f = covers[i].material[4];
    f.map?.dispose(); f.map = t; f.needsUpdate = true;
  };
  return { covers, hits, fly, label, ready, refresh };
}
