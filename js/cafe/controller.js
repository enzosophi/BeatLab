// Controladora de DJ de 4 canais (genérica, sem marcas) e o fone fechado largado no balcão.
// A controladora fica virada para o DJ: monta-se com o lado dele em +z e depois gira meia volta.
import { T, std, add, box, cyl, ball, rbox, tube } from './three.js';
import { speckle } from './textures.js';
import { contact } from './room.js';

const H = 0.055; // altura do corpo
const glow = c => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(1.6) });

// Telinha redonda no centro da jog: fundo escuro com arcos coloridos e a "posição" da música.
function screen() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const q = c.getContext('2d');
  q.fillStyle = '#05070a'; q.beginPath(); q.arc(64, 64, 64, 0, 7); q.fill();
  [['#3fe0d0', 56, 0, 4.2], ['#ff6aa8', 48, 1, 3.1], ['#ffb347', 40, 2.4, 5.4]].forEach(([col, r, a, b]) => {
    q.strokeStyle = col; q.lineWidth = 6; q.beginPath(); q.arc(64, 64, r, a, b); q.stroke();
  });
  q.fillStyle = '#e8f6ff'; q.font = '700 22px monospace'; q.textAlign = 'center'; q.fillText('04:31', 64, 72);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

// Jog: anel preto serrilhado, prato (onde aparece o disco do gênero), anel de LED e a telinha no meio.
function jog(p, x, z, hits) {
  const plate = new T.Group();
  plate.position.set(x, H, z);
  p.add(plate);
  add(p, cyl(0.15, 0.15, 0.008, 64), std('#0e0e10', 0.5), x, H + 0.004, z);
  const light = add(p, new T.TorusGeometry(0.139, 0.0035, 8, 72), new T.MeshBasicMaterial({ color: '#123b38' }), x, H + 0.009, z, false);
  light.rotation.x = Math.PI / 2;
  add(plate, cyl(0.13, 0.132, 0.022, 64), std('#151517', 0.35, 0.3), 0, 0.019, 0);
  const rec = add(plate, cyl(0.118, 0.118, 0.004, 64), [std('#0b0b0c', 0.4), std('#ffffff', 0.32), std('#0b0b0c', 0.4)], 0, 0.032, 0);
  add(p, cyl(0.036, 0.036, 0.003, 40), new T.MeshBasicMaterial({ map: screen() }), x, H + 0.036, z, false); // a tela não gira
  const hit = add(p, box(0.32, 0.12, 0.32), new T.MeshBasicMaterial({ visible: false }), x, H + 0.04, z, false);
  hit.userData.deck = true;
  hits.push(hit);
  return { plate, rec, arm: new T.Group(), light };
}

// 8 pads de borracha acesos (4 × 2) e a fileira de botões de modo acima deles.
function pads(p, x, z) {
  const cols = ['#ff5ab4', '#a25bff', '#47e08a', '#3f9bff', '#3fe0d0', '#a25bff', '#ff5ab4', '#3f9bff'];
  cols.forEach((c, i) => {
    const px = x + (i % 4 - 1.5) * 0.052, pz = z + (i >> 2) * 0.05;
    add(p, rbox(0.044, 0.042, 0.012, 0.006), std('#1c1d20', 0.8), px, H + 0.006, pz).rotation.x = -Math.PI / 2;
    add(p, box(0.036, 0.002, 0.034), glow(c), px, H + 0.0125, pz, false);
  });
  for (let i = 0; i < 4; i++) add(p, box(0.03, 0.006, 0.012), glow(['#ffb347', '#ff6a3d', '#ffb347', '#ffb347'][i]), x + (i - 1.5) * 0.052, H + 0.003, z - 0.045, false);
  add(p, cyl(0.022, 0.022, 0.008, 24), std('#202124', 0.5), x - 0.13, H + 0.004, z + 0.06); // play
  add(p, new T.TorusGeometry(0.022, 0.003, 6, 32), glow('#47e08a'), x - 0.13, H + 0.009, z + 0.06, false).rotation.x = Math.PI / 2;
  add(p, cyl(0.022, 0.022, 0.008, 24), std('#202124', 0.5), x - 0.13, H + 0.004, z + 0.005); // cue
  add(p, new T.TorusGeometry(0.022, 0.003, 6, 32), glow('#ffb347'), x - 0.13, H + 0.009, z + 0.005, false).rotation.x = Math.PI / 2;
}

const knob = (p, x, z, cap) => { add(p, cyl(0.008, 0.01, 0.018, 14), std('#2a2b2e', 0.5), x, H + 0.009, z); add(p, box(0.002, 0.002, 0.008), cap, x, H + 0.019, z - 0.003, false); };
const fader = (p, x, z, len, along) => {
  add(p, along ? box(len, 0.002, 0.005) : box(0.005, 0.002, len), std('#000', 1), x, H + 0.001, z, false);
  add(p, along ? box(0.014, 0.014, 0.024) : box(0.024, 0.014, 0.014), std('#d8d9da', 0.4), x, H + 0.008, z);
};

export function controller(g, cx, cz) {
  const p = new T.Group(), hits = [], leds = [], cap = std('#d8d9da', 0.4);
  p.position.set(cx, 1.02, cz);
  p.rotation.y = Math.PI;
  g.add(p);
  const W = 1.02, D = 0.52;
  add(p, rbox(W, D, H, 0.02), std('#141416', 0.45, 0.2, speckle(40, 20)), 0, H / 2, 0).rotation.x = -Math.PI / 2;
  add(p, box(W - 0.03, 0.002, D - 0.03), std('#1a1b1d', 0.35, 0.3), 0, H + 0.0005, 0, false);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => add(p, cyl(0.016, 0.018, 0.012, 14), std('#0a0a0a', 0.7), a * W * 0.44, -0.004, b * D * 0.4));

  const decks = [jog(p, 0.3, -0.04, hits), jog(p, -0.3, -0.04, hits)];
  pads(p, 0.32, 0.16); pads(p, -0.28, 0.16);
  [0.47, -0.47].forEach(x => fader(p, x, 0.12, 0.16, false)); // pitch

  // Mixer no meio: 4 colunas de botões, medidores de LED, faders de canal e crossfader.
  add(p, box(0.25, 0.002, D - 0.05), std('#202124', 0.4, 0.3), 0, H + 0.0015, 0, false);
  for (let ch = 0; ch < 4; ch++) {
    const x = -0.075 + ch * 0.05;
    for (let r = 0; r < 5; r++) knob(p, x, -0.2 + r * 0.04, cap);
    fader(p, x, 0.11, 0.08, false);
  }
  fader(p, 0, 0.22, 0.12, true);
  for (let s = 0; s < 2; s++) for (let i = 0; i < 7; i++) {
    const on = i > 5 ? '#ff5a3c' : i > 3 ? '#ffc531' : '#62e08a';
    leds.push({ i, on: new T.Color(on), m: add(p, box(0.008, 0.002, 0.005), new T.MeshBasicMaterial({ color: '#1c1d1f' }), -0.006 + s * 0.012, H + 0.003, 0.055 - i * 0.008, false) });
  }
  add(p, cyl(0.016, 0.016, 0.006, 20), glow('#3f9bff'), 0.06, H + 0.003, 0.2, false);
  contact(g, cx, cz, W + 0.05, D + 0.05, 0.75, 1.022);
  return { decks, leds, hits };
}

// Fone fechado: tiara larga acolchoada, conchas grandes com anel prateado e almofadas grossas.
// Montado de pé (conchas viradas para fora, tiara em cima) e depois deitado de costas no balcão.
export function headphones(g, x, z) {
  const h = new T.Group(), black = std('#141416', 0.55, 0, speckle(8, 8)), soft = std('#1c1c1f', 0.95), ring = std('#c9cbcd', 0.25, 0.95);
  g.add(h);
  const cy = 0.06; // altura do centro das conchas, de pé
  [-1, 1].forEach(s => {
    const cup = new T.Group();
    cup.position.set(s * 0.085, cy, 0);
    cup.rotation.z = s * Math.PI / 2; // o eixo da concha aponta para fora
    h.add(cup);
    add(cup, cyl(0.05, 0.052, 0.032, 40), black, 0, 0, 0);
    add(cup, cyl(0.044, 0.044, 0.004, 40), std('#1b1b1d', 0.3, 0.3), 0, -0.018, 0);
    add(cup, new T.TorusGeometry(0.044, 0.0025, 8, 48), ring, 0, -0.02, 0, false).rotation.x = Math.PI / 2;
    add(cup, new T.TorusGeometry(0.036, 0.017, 12, 40), soft, 0, 0.024, 0).rotation.x = Math.PI / 2;
  });
  // Tiara: arco largo e acolchoado, com a faixa de metal por cima.
  const arc = [[-0.1, cy + 0.05, 0], [-0.095, cy + 0.12, 0], [-0.055, cy + 0.17, 0], [0, cy + 0.185, 0], [0.055, cy + 0.17, 0], [0.095, cy + 0.12, 0], [0.1, cy + 0.05, 0]];
  add(h, tube(arc, 0.016, 48, 12), soft).scale.z = 1.8;
  add(h, tube(arc.map(([a, b, c]) => [a * 1.06, b + 0.012, c]), 0.005, 48, 8), black).scale.z = 2.2;
  [-1, 1].forEach(s => add(h, box(0.012, 0.05, 0.03), black, s * 0.1, cy + 0.04, 0));
  // Deitado de costas (tiara virada para trás), girado um pouco no balcão. A altura sai da caixa que envolve
  // o fone: o ponto mais baixo encosta exatamente no tampo, sem afundar nem flutuar.
  h.rotation.order = 'YXZ';
  h.rotation.set(-Math.PI / 2, 0.6, 0);
  h.position.set(x, 1.02, z);
  h.updateMatrixWorld(true);
  h.position.y += 1.02 - new T.Box3().setFromObject(h).min.y;
  contact(g, x, z, 0.3, 0.26, 0.6, 1.022);
}
