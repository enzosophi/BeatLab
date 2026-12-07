// Gerenciador de capas do café: pôsteres na parede e caixinhas de vinil (numa prateleira e no caixote do chão).
// A lista vem de js/data/capas.js. Toda imagem passa por um canvas que a reduz (256 px no vinil, 512 px no pôster)
// e aplica um desgaste leve: grão, a marca redonda do disco no papelão e as bordas gastas. Item sem imagem
// (urlTextura: null) ganha uma capa original desenhada aqui mesmo.
// No seu computador, img/capas/capas.json (mesmo formato; fora do Git) troca itens pelo id ou acrescenta capas suas.
// Sem ele, img/capas/lista.txt (um arquivo por linha) ainda vale: as 3 primeiras viram pôsteres e as outras, vinil.
import { T, std, add, box, random } from './three.js';
import { paint, tex } from './noise.js';
import { contact } from './room.js';
import { CAPAS } from '../data/capas.js';

const MAX = { vinil: 256, poster: 512 };
const SLEEVE = 0.31, THICK = 0.004; // capa de 31 × 31 cm por 4 mm (as proporções de 30 × 30 × 0,4)
const loader = new T.TextureLoader();

// ---- de onde vêm as capas
async function json(url) {
  try { const r = await fetch(url); return r.ok ? await r.json() : null; } catch { return null; }
}
async function text(url) {
  try { const r = await fetch(url); return r.ok ? await r.text() : ''; } catch { return ''; }
}
// Capas locais primeiro (as suas), depois as do Beat Lab. Item local com o mesmo id substitui o original.
export async function catalog() {
  let mine = await json('img/capas/capas.json');
  if (!Array.isArray(mine)) {
    const names = (await text('img/capas/lista.txt')).split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
    mine = names.map((f, i) => ({ id: `local-${i}`, tituloPreset: f.replace(/\.[a-z]+$/i, ''), artistaReferencia: 'Capa do seu computador', urlTextura: `img/capas/${encodeURIComponent(f)}`, tipo: i < 3 ? 'poster' : 'vinil', bpmPreset: null, notasDestaque: '' }));
  }
  const ids = new Set(mine.map(c => c.id));
  return [...mine.filter(c => c && c.id && (c.tipo === 'vinil' || c.tipo === 'poster')), ...CAPAS.filter(c => !ids.has(c.id))];
}

// ---- imagem: reduz e desgasta
const hash = s => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return ((h >>> 0) % 2147483646) + 1; };

// Desgaste: um véu quente (papel envelhecido), a marca do disco por dentro da capa, bordas e quinas claras e grão.
function wear(cv, tipo, seed) {
  const S = cv.width, g = cv.getContext('2d'), r = random(seed);
  g.fillStyle = 'rgba(236,224,200,.07)'; g.fillRect(0, 0, S, S);
  if (tipo === 'vinil') {
    g.save();
    g.globalCompositeOperation = 'screen';
    const cx = S / 2 + r(-2, 2), cy = S / 2 + r(-2, 2);
    [[0.44, 0.03, 0.1], [0.4, 0.012, 0.06], [0.1, 0.02, 0.05]].forEach(([rad, w, a]) => {
      g.strokeStyle = `rgba(255,248,236,${a})`; g.lineWidth = S * w;
      g.beginPath(); g.arc(cx, cy, S * rad, 0, Math.PI * 2); g.stroke();
    });
    g.restore();
  }
  // Bordas gastas: clareia rente à beira e tira lasquinhas nas quinas.
  const e = S * 0.05;
  [[0, 0, S, e, 0, 0, 0, e], [0, S - e, S, e, 0, S, 0, S - e], [0, 0, e, S, 0, 0, e, 0], [S - e, 0, e, S, S, 0, S - e, 0]].forEach(([x, y, w, h, x0, y0, x1, y1]) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, 'rgba(250,244,232,.32)'); gr.addColorStop(1, 'rgba(250,244,232,0)');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
  });
  g.fillStyle = 'rgba(250,244,232,.45)';
  for (let i = 0; i < 40; i++) {
    const side = r(4) | 0, t = r(S), d = r(S * 0.012), s = r(1, S * 0.02);
    const [x, y] = [[t, d], [t, S - d - s], [d, t], [S - d - s, t]][side];
    g.fillRect(x, y, s, s * r(0.4, 1));
  }
  // Grão.
  const img = g.getImageData(0, 0, S, S), p = img.data;
  for (let i = 0; i < p.length; i += 4) {
    const n = (Math.random() - 0.5) * 16;
    p[i] += n; p[i + 1] += n; p[i + 2] += n * 0.9;
  }
  g.putImageData(img, 0, 0);
  return cv;
}

// Imagem de arquivo: corta no quadrado do meio e reduz no canvas (nunca maior que MAX).
async function fromFile(url, tipo) {
  const t = await loader.loadAsync(url), im = t.image, s = Math.min(im.width, im.height), n = Math.min(MAX[tipo], s);
  const cv = paint(n, n);
  cv.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, n, n);
  t.dispose();
  return cv;
}

// Capa original: formas simples em cores de papel antigo, o título grande e o andamento. Sempre igual para o mesmo id.
const PAL = [['#e8dcc4', '#c9683f', '#2f3e46'], ['#1f2a36', '#f2c46d', '#e8dcc4'], ['#d6cdb8', '#55705f', '#1d1d1f'], ['#efe3d0', '#b5838d', '#3a3355'], ['#2a2522', '#d9a35f', '#efe3d0'], ['#c8d5d0', '#e07a5f', '#2f3e46']];
function drawn(c, tipo) {
  const S = MAX[tipo], cv = paint(S, S), g = cv.getContext('2d'), r = random(hash(c.id)), u = S / 100;
  const [bg, ac, ink] = PAL[r(PAL.length) | 0], kind = r(4) | 0;
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  if (kind === 0) { // sol se pondo atrás de listras
    g.fillStyle = ac; g.beginPath(); g.arc(r(35, 65) * u, r(36, 48) * u, r(18, 26) * u, 0, Math.PI * 2); g.fill();
    g.fillStyle = bg; for (let i = 0; i < 6; i++) g.fillRect(0, (46 + i * 5) * u, S, (0.8 + i * 0.6) * u);
    g.fillStyle = ink; g.fillRect(0, 70 * u, S, 30 * u);
  } else if (kind === 1) { // janelas de prédio à noite
    for (let x = 6; x < 94; x += r(14, 22)) {
      const top = r(18, 48), w = r(10, 16);
      g.fillStyle = ink; g.globalAlpha = 0.85; g.fillRect(x * u, top * u, w * u, (70 - top) * u); g.globalAlpha = 1;
      for (let y = top + 3; y < 66; y += 5) for (let k = x + 2; k < x + w - 2; k += 4) if (r() < 0.35) { g.fillStyle = ac; g.fillRect(k * u, y * u, 2 * u, 2.4 * u); }
    }
    g.fillStyle = ink; g.fillRect(0, 70 * u, S, 30 * u);
  } else if (kind === 2) { // sulcos, como um disco visto de perto
    const cx = r(30, 70) * u, cy = r(30, 55) * u;
    g.strokeStyle = ac; g.lineWidth = 1.1 * u;
    for (let i = 1; i < 16; i++) { g.globalAlpha = 1 - i / 18; g.beginPath(); g.arc(cx, cy, i * 3.4 * u, 0, Math.PI * 2); g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = ink; g.beginPath(); g.arc(cx, cy, 4 * u, 0, Math.PI * 2); g.fill();
    g.fillStyle = ink; g.fillRect(0, 74 * u, S, 26 * u);
  } else { // blocos de cor
    g.fillStyle = ac; g.fillRect(r(8, 20) * u, r(10, 20) * u, r(30, 50) * u, r(30, 46) * u);
    g.fillStyle = ink; g.beginPath(); g.arc(r(55, 75) * u, r(30, 50) * u, r(12, 18) * u, Math.PI, 0); g.fill();
    g.fillRect(0, 72 * u, S, 28 * u);
  }
  // Letras: título embaixo, andamento e a marca em cima.
  g.fillStyle = bg; g.textBaseline = 'alphabetic';
  g.font = `900 ${9 * u}px Anybody, Impact, sans-serif`;
  g.fillText(c.tituloPreset.toUpperCase(), 7 * u, 90 * u, 86 * u);
  g.font = `600 ${3.6 * u}px "Schibsted Grotesk", system-ui, sans-serif`;
  g.fillText(c.artistaReferencia, 7 * u, 95.5 * u, 86 * u);
  g.fillStyle = kind === 1 ? bg : ink;
  g.fillText(c.bpmPreset ? `${c.bpmPreset} BPM` : '', 7 * u, 8 * u);
  g.textAlign = 'right'; g.fillText('BEAT LAB', 93 * u, 8 * u);
  return cv;
}

async function cover(c, tipo) {
  let cv = null;
  if (c.urlTextura) { try { cv = await fromFile(c.urlTextura, tipo); } catch { cv = null; } }
  cv ||= drawn(c, tipo);
  return tex(wear(cv, tipo, hash(c.id) + 7), { wrap: T.ClampToEdgeWrapping });
}

// Papelão kraft das bordas e do verso: fibras finas num marrom claro.
let kraftMats;
function kraft() {
  return (kraftMats ||= (() => {
    const S = 128, f = random(91);
    const cv = paint(S, S, (i, x, y, c) => {
      const k = 172 + Math.sin(y * 0.9 + Math.sin(x * 0.13) * 3) * 4 + (f() - 0.5) * 22;
      c[0] = k; c[1] = k * 0.8; c[2] = k * 0.58;
    });
    const map = tex(cv);
    return { edge: std('#ffffff', 0.9, 0, { map }), back: std('#e9e3d8', 0.88, 0, { map }) };
  })());
}

// Caixinha de vinil: frente com a capa, bordas e verso de papelão.
function sleeve(parent, x, y, z, rx = 0, ry = 0) {
  const k = kraft(), face = std('#ffffff', 0.72);
  const m = add(parent, box(SLEEVE, SLEEVE, THICK), [k.edge, k.edge, k.edge, k.edge, face, k.back], x, y, z);
  m.rotation.set(rx, ry, 0);
  return { mesh: m, face };
}

// Pôster: plano com a capa (aspereza 0,8, para não brilhar como plástico) e uma moldura preta fina.
function poster(parent, x, y, z, ry, size) {
  const p = new T.Group(), f = 0.016, d = 0.022, frame = std('#151515', 0.55);
  p.position.set(x, y, z); p.rotation.y = ry;
  add(p, box(size + 2 * f, f, d), frame, 0, size / 2 + f / 2, 0); add(p, box(size + 2 * f, f, d), frame, 0, -size / 2 - f / 2, 0);
  add(p, box(f, size, d), frame, -size / 2 - f / 2, 0, 0); add(p, box(f, size, d), frame, size / 2 + f / 2, 0, 0);
  add(p, box(size, size, 0.004), std('#1b1b1b', 0.9), 0, 0, -0.006, false);
  const face = std('#ffffff', 0.8), art = add(p, new T.PlaneGeometry(size, size), face, 0, 0, 0.002, false);
  parent.add(p);
  return { group: p, mesh: art, face };
}

export function buildCovers(scene, onReady) {
  const g = new T.Group(), hits = [], slots = [];
  scene.add(g);
  const slot = (o, tipo, root) => { root.visible = false; root.userData.keep = true; o.mesh.userData.cover = slots.length; hits.push(o.mesh); slots.push({ ...o, tipo, root, item: null }); };

  // Pôsteres: três na parede dos discos, acima da prateleira, e dois maiores na quina da direita.
  [-1.95, -1.29, -0.63].forEach(x => { const p = poster(g, x, 2.5, -1.885, 0, 0.46); slot(p, 'poster', p.group); });
  [4.75, 6.15].forEach(x => { const p = poster(g, x, 2.15, -0.285, 0, 0.66); slot(p, 'poster', p.group); });

  // Prateleira de capas no canto do som, entre as caixas, acima do rack.
  const shelf = new T.Group(), oak = std('#b98b58', 0.7);
  shelf.position.set(-4.5, 1.32, -6.07);
  add(shelf, box(1.16, 0.026, 0.1), oak, 0, 0, 0.05); add(shelf, box(1.16, 0.035, 0.012), oak, 0, 0.03, 0.095);
  g.add(shelf);
  [-0.37, 0, 0.37].forEach(x => {
    const holder = new T.Group();
    shelf.add(holder);
    const s = sleeve(holder, x, 0.013 + SLEEVE / 2, 0.06, -0.1);
    slot(s, 'vinil', holder);
  });

  // Capa encostada na frente do caixote de discos: um clique e ela tomba e volta com a próxima.
  const lean = new T.Group();
  lean.position.set(-2.35, 0, 1.2);
  lean.rotation.x = -0.12;
  g.add(lean);
  const crate = sleeve(lean, 0, SLEEVE / 2, 0);
  crate.mesh.userData.egg = true;
  hits.push(crate.mesh);
  lean.visible = false; lean.userData.keep = true;
  contact(g, -2.35, 1.2, 0.3, 0.1, 0.5);

  let pile = [], turn = 0, flip = 0, swapped = false, items = [];
  catalog().then(async list => {
    items = list;
    const posters = list.filter(c => c.tipo === 'poster'), vinyl = list.filter(c => c.tipo === 'vinil');
    const fill = async (s, c) => { s.item = c; s.face.map = await cover(c, s.tipo); s.face.needsUpdate = true; s.root.visible = true; };
    const ps = slots.filter(s => s.tipo === 'poster'), vs = slots.filter(s => s.tipo === 'vinil');
    await Promise.all([...ps.map((s, i) => posters[i] && fill(s, posters[i])), ...vs.map((s, i) => vinyl[i] && fill(s, vinyl[i]))]);
    // O caixote mostra os discos que sobraram (ou todos, se não sobrou nenhum).
    const rest = vinyl.slice(vs.length);
    pile = await Promise.all((rest.length ? rest : vinyl).map(async c => ({ c, map: await cover(c, 'vinil') })));
    if (pile.length) { crate.face.map = pile[0].map; crate.face.needsUpdate = true; lean.visible = true; }
    onReady?.(items.length);
  });

  return {
    hits,
    item: i => slots[i]?.item || null,
    get shown() { return pile.findIndex(p => p.map === crate.face.map); }, // usado nos testes
    get slots() { return slots; }, // usado nos testes
    // Clique na capa do caixote: tomba para a frente e volta já com a próxima. Devolve o item que vai aparecer.
    next() {
      if (pile.length > 1 && !flip) { flip = 1; swapped = false; }
      return pile.length ? pile[(turn + (pile.length > 1 ? 1 : 0)) % pile.length].c : null;
    },
    update(dt) {
      if (!flip) return;
      flip += dt * 3.2;
      const k = Math.min(flip - 1, 2);
      if (k >= 1 && !swapped) { swapped = true; turn = (turn + 1) % pile.length; crate.face.map = pile[turn].map; crate.face.needsUpdate = true; }
      lean.rotation.x = -0.12 + Math.sin(Math.min(k, 2) * Math.PI / 2) * 1.1;
      if (k >= 2) { flip = 0; lean.rotation.x = -0.12; }
    },
  };
}
