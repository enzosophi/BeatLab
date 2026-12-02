// Easter eggs do café: capas de disco que você mesmo coloca em img/capas/, listadas em lista.txt (ou 1.jpg, 2.jpg...).
// As três primeiras viram pôsteres emoldurados na parede, acima da prateleira de discos; as outras ficam no caixote do chão,
// encostadas na frente dele, e um clique troca a capa da vez. Imagem que não existe simplesmente não aparece.
import { T, std, add, box } from './three.js';
import { contact } from './room.js';

const MAX = 12, EXT = ['jpg', 'jpeg', 'png', 'webp'], POSTERS = 3;
const loader = new T.TextureLoader();

async function open(file) {
  try {
    const t = await loader.loadAsync(`img/capas/${encodeURIComponent(file)}`);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  } catch { return null; }
}

async function find(n) {
  for (const e of EXT) { const t = await open(`${n}.${e}`); if (t) return t; }
  return null;
}

// Quais capas usar: os nomes em img/capas/lista.txt (um por linha, na ordem); sem a lista, 1.jpg, 2.jpg...
async function covers() {
  const list = await fetch('img/capas/lista.txt').then(r => (r.ok ? r.text() : '')).catch(() => '');
  const names = list.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  return Promise.all(names.length ? names.map(open) : Array.from({ length: MAX }, (_, i) => find(i + 1)));
}

// Pôster: moldura preta fina, passe-partout branco e a capa.
function poster(g, x, map) {
  const p = new T.Group(), art = new T.Mesh(new T.PlaneGeometry(0.44, 0.44), std('#ffffff', 0.5, 0, { map }));
  p.position.set(x, 2.5, -1.885);
  add(p, box(0.58, 0.58, 0.022), std('#141414', 0.45), 0, 0, 0);
  add(p, new T.PlaneGeometry(0.54, 0.54), std('#f3f1ec', 0.9), 0, 0, 0.0115, false);
  art.position.z = 0.012;
  p.add(art);
  g.add(p);
}

export function buildEaster(scene, onReady) {
  const g = new T.Group(), hits = [];
  scene.add(g);
  // Capa encostada na frente do caixote de discos (no chão, perto do balcão).
  const sleeve = new T.Group(), face = std('#ffffff', 0.55), back = std('#d8d2c6', 0.8);
  sleeve.position.set(-2.35, 0, 1.2);
  sleeve.rotation.x = -0.12;
  const card = add(sleeve, box(0.31, 0.31, 0.004), [back, back, back, back, face, back], 0, 0.155, 0);
  card.userData.egg = true;
  hits.push(card);
  sleeve.visible = false;
  g.add(sleeve);
  contact(g, -2.35, 1.2, 0.3, 0.1, 0.5);

  let crate = [], turn = 0, flip = 0, swapped = false;
  covers().then(found => {
    const maps = found.filter(Boolean);
    maps.slice(0, POSTERS).forEach((m, i) => poster(g, -1.95 + i * 0.66, m));
    crate = maps.slice(POSTERS);
    if (crate.length) { face.map = crate[0]; face.needsUpdate = true; sleeve.visible = true; }
    onReady?.(maps.length);
  });

  return {
    hits,
    // Clique na capa do caixote: ela tomba para a frente e volta já com a próxima.
    get shown() { return crate.indexOf(face.map); }, // usado nos testes
    next() { if (crate.length > 1 && !flip) { flip = 1; swapped = false; } },
    update(dt) {
      if (!flip) return;
      flip += dt * 3.2;
      const k = Math.min(flip - 1, 2);
      // Troca uma vez só, no meio do movimento (quando a capa está tombada).
      if (k >= 1 && !swapped) { swapped = true; turn = (turn + 1) % crate.length; face.map = crate[turn]; face.needsUpdate = true; }
      sleeve.rotation.x = -0.12 + Math.sin(Math.min(k, 2) * Math.PI / 2) * 1.1;
      if (k >= 2) { flip = 0; sleeve.rotation.x = -0.12; }
    },
  };
}
