// A bancada atrás do balcão: gavetas com puxador e, em cima, o canto do café — máquina de espresso,
// moedor, xícaras e potes de vidro (canela, açúcar, chocolate em pó, biscoitos).
import { T, std, add, box, cyl, ball, rbox, tube } from './three.js';
import { contact } from './room.js';
import { oak } from './textures.js';
import { rescale } from './noise.js';

const Z = -1.7, FRONT = Z + 0.18, TOP = 1.0; // centro, frente e tampo da bancada
const steel = () => std('#c9cbcd', 0.22, 0.95), white = () => std('#f4f3ef', 0.3);

// Gavetas: frentes laqueadas com uma fresta escura entre elas e puxador de barra em cada uma.
function drawers(g, x0, x1) {
  const n = 6, w = (x1 - x0) / n, lac = std('#f2f1ee', 0.45), pull = std('#8a7a66', 0.3, 0.85);
  add(g, box(x1 - x0, 0.44, 0.01), std('#1a1a1a', 0.9), (x0 + x1) / 2, 0.69, FRONT + 0.002, false); // fundo das frestas
  for (let i = 0; i < n; i++) {
    const cx = x0 + w * (i + 0.5);
    add(g, box(w - 0.008, 0.42, 0.02), lac, cx, 0.69, FRONT + 0.012);
    add(g, cyl(0.006, 0.006, 0.16, 10), pull, cx, 0.82, FRONT + 0.05, false).rotation.z = Math.PI / 2;
    [-0.07, 0.07].forEach(d => (add(g, cyl(0.004, 0.004, 0.03, 8), pull, cx + d, 0.82, FRONT + 0.035, false).rotation.x = Math.PI / 2));
  }
}

// Máquina de espresso de dois grupos, genérica (sem marca), com xícaras esquentando em cima.
function espresso(g, x) {
  const m = new T.Group(), body = steel(), black = std('#1b1b1d', 0.45);
  m.position.set(x, TOP, Z + 0.01);
  g.add(m);
  add(m, rbox(0.5, 0.36, 0.34, 0.03), body, 0, 0.2, 0);
  add(m, box(0.46, 0.04, 0.3), black, 0, 0.02, 0.02);
  add(m, box(0.44, 0.012, 0.12), std('#8d8f92', 0.4, 0.8), 0, 0.05, 0.14); // grade do pingador
  [-0.11, 0.11].forEach(d => {
    add(m, cyl(0.04, 0.045, 0.05, 20), body, d, 0.29, 0.2);
    add(m, cyl(0.035, 0.03, 0.03, 18), black, d, 0.25, 0.21);
    add(m, cyl(0.009, 0.009, 0.13, 8), black, d, 0.25, 0.3).rotation.x = Math.PI / 2;
  });
  add(m, cyl(0.035, 0.035, 0.01, 24), std('#f5f3ee', 0.3), 0.18, 0.32, 0.175).rotation.x = Math.PI / 2; // manômetro
  add(m, tube([[0.22, 0.32, 0.17], [0.25, 0.3, 0.2], [0.25, 0.1, 0.21]], 0.005, 12, 6), body); // vaporizador
  for (let i = 0; i < 4; i++) {
    add(m, cyl(0.032, 0.026, 0.05, 20), white(), -0.15 + i * 0.1, 0.405, 0);
    add(m, cyl(0.045, 0.045, 0.006, 20), white(), -0.15 + i * 0.1, 0.382, 0);
  }
  contact(g, x, Z + 0.02, 0.55, 0.38, 0.7, TOP + 0.002);
}

// Moedor: corpo preto e funil fumê com grãos.
function grinder(g, x) {
  const z = Z + 0.02;
  add(g, rbox(0.14, 0.26, 0.18, 0.02), std('#1e1e20', 0.4), x, TOP + 0.13, z);
  add(g, cyl(0.07, 0.035, 0.16, 24, true), std('#4a3a30', 0.1, 0, { transparent: true, opacity: 0.55, side: T.DoubleSide }), x, TOP + 0.34, z);
  add(g, cyl(0.06, 0.04, 0.08, 20), std('#3a2416', 0.9), x, TOP + 0.3, z, false);
  add(g, cyl(0.072, 0.072, 0.012, 24), std('#1e1e20', 0.4), x, TOP + 0.425, z);
  contact(g, x, z, 0.18, 0.2, 0.6, TOP + 0.002);
}

// Etiqueta de papel com o nome escrito à mão.
function label(text) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 96;
  const q = c.getContext('2d');
  q.fillStyle = '#f1e9d8'; q.fillRect(0, 0, 256, 96);
  q.strokeStyle = '#2b2520'; q.lineWidth = 4; q.strokeRect(8, 8, 240, 80);
  q.fillStyle = '#2b2520'; q.font = '700 36px "Schibsted Grotesk", sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle';
  q.fillText(text, 128, 50, 220);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

// Vidro: o corpo não tem cor própria; só soma o que reflete (ambiente, sol, lâmpadas), e reflete mais nas bordas,
// onde a luz bate de raspão. Assim o que está dentro aparece inteiro e o pote brilha quando a luz pega.
let glassMat, baseMat, bambooMat, ringMat;
function materials() {
  glassMat ||= new T.MeshPhysicalMaterial({ color: '#000000', roughness: 0.02, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02,
    specularIntensity: 1, envMapIntensity: 5, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  baseMat ||= new T.MeshPhysicalMaterial({ color: '#d9ebe6', roughness: 0.04, clearcoat: 1, envMapIntensity: 1.8, transparent: true, opacity: 0.42, depthWrite: false });
  // O veio do bambu precisa ficar visível num disco de 10 cm: usa só um pedacinho da textura (fibras mais largas).
  bambooMat ||= std('#fff1dc', 1, 0, { ...rescale(oak(), 0.12, 0.12, 0.3, 0.4), normalScale: new T.Vector2(0.8, 0.8) });
  ringMat ||= std('#ece8df', 0.6);
}

// Pote como o da foto: cilindro de vidro com fundo grosso e aro na boca; tampa de bambu que passa um pouco
// da borda, com o encaixe mais estreito e a vedação clara por baixo.
function jar(g, x, r, h, name, fill, kind) {
  materials();
  const z = Z + 0.06, t = 0.004, base = 0.014, top = TOP + h;
  // Conteúdo, por dentro do vidro.
  if (kind === 'biscoito') {
    for (let i = 0; i < 8; i++) add(g, cyl(r * 0.78, r * 0.78, 0.012, 20), std(i % 3 ? '#c8925a' : '#5a3520', 0.85), x + Math.sin(i) * 0.007, TOP + base + 0.007 + i * 0.0135, z + Math.cos(i * 2) * 0.007).rotation.z = Math.sin(i * 3) * 0.12;
  } else if (kind === 'canela') {
    for (let i = 0; i < 7; i++) add(g, cyl(0.006, 0.006, h * 0.8, 8), std('#8a4f28', 0.9), x + Math.cos(i * 0.9) * r * 0.45, TOP + base + h * 0.4, z + Math.sin(i * 0.9) * r * 0.45).rotation.z = (i - 3) * 0.035;
  } else add(g, cyl(r - t - 0.001, r - t - 0.001, h * 0.55, 32), std(fill, 0.95), x, TOP + base + h * 0.275, z, false);
  // Vidro: parede (por fora e por dentro), fundo grosso e aro.
  add(g, cyl(r, r, h, 48, true), glassMat, x, TOP + h / 2, z, false);
  add(g, cyl(r - t, r - t, h - base, 48, true), glassMat, x, TOP + base + (h - base) / 2, z, false);
  add(g, cyl(r - 0.0005, r - 0.0005, base, 48), baseMat, x, TOP + base / 2, z, false);
  add(g, new T.TorusGeometry(r - t / 2, t / 2, 8, 48), glassMat, x, top - 0.012, z, false).rotation.x = Math.PI / 2;
  // Tampa: disco de bambu, vedação e encaixe.
  add(g, cyl(r + 0.004, r + 0.004, 0.018, 48), bambooMat, x, top + 0.004, z);
  add(g, cyl(r - t - 0.0005, r - t - 0.0005, 0.006, 40), ringMat, x, top - 0.008, z, false);
  add(g, cyl(r - t - 0.003, r - t - 0.003, 0.016, 40), bambooMat, x, top - 0.019, z, false);
  // Etiqueta de papel colada na frente.
  add(g, new T.PlaneGeometry(r * 1.3, r * 0.48), std('#ffffff', 0.8, 0, { map: label(name) }), x, TOP + h * 0.42, z + r + 0.0015, false);
  contact(g, x, z, r * 2.4, r * 2.4, 0.45, TOP + 0.002);
}

export function buildBackbar(g) {
  // Corpo da bancada (agora apoiada em pés recuados) e o tampo.
  add(g, box(3.9, 0.5, 0.36), std('#f2f1ee', 0.5), -0.1, 0.72, Z);
  add(g, box(3.96, 0.03, 0.4), std('#e6e5e1', 0.5), -0.1, 0.985, Z);
  drawers(g, -2.04, 1.84);
  espresso(g, -1.15);
  grinder(g, -0.68);
  // Três alturas, como o jogo de potes da foto.
  jar(g, -0.27, 0.048, 0.21, 'CANELA', '', 'canela');
  jar(g, -0.1, 0.056, 0.15, 'AÇÚCAR', '#f3f1ea');
  jar(g, 0.07, 0.06, 0.095, 'CACAU', '#3b2418');
  jar(g, 0.3, 0.072, 0.16, 'BISCOITOS', '', 'biscoito');
  // Pilha de xícaras e o pano dobrado na ponta.
  for (let i = 0; i < 3; i++) add(g, cyl(0.04, 0.032, 0.07, 20), white(), 0.62, TOP + 0.035 + i * 0.062, Z + 0.04);
  add(g, box(0.22, 0.02, 0.14), std('#c9c1b2', 1), 0.92, TOP + 0.01, Z + 0.03);
}
