// A sala: piso de granito, paredes brancas, mármore ao fundo, mezanino de ripas, coluna, caixas de som,
// plantas, pendentes e a área de mesas. Medidas em metros; o balcão fica na origem e a câmera olha de +z.
import { T, std, add, box, cyl, ball, rbox, tube, random } from './three.js';
import { marble, granite, plaster, wood, brushed, weave, concrete, smoothConcrete, blob } from './textures.js';
import { plant } from './plants.js';
import { speaker, pendant, downlight } from './fixtures.js';
import { facade } from './facade.js';
export { sway, swayAmp } from './plants.js';
import { rescale } from './noise.js';

// Banco de concreto (no lugar onde ficava a coluna), comprido no sentido da parede de mármore da esquerda.
// walk.js usa estas medidas para esbarrar nele e para sentar.
export const BENCH = { x: -7.6, z: 1.2, w: 0.8, len: 2.6, h: 0.42, seats: [0.85, 1.5] };
// A coluna foi para perto da fachada da frente, à esquerda da porta.
export const COLUMN = { x: -6.3, z: 7.1, r: 0.46 };

let shade;
// Mancha escura no chão (ou em outra altura) embaixo de um objeto.
export function contact(g, x, z, w, d, k = 0.55, y = 0.004) {
  shade ||= blob();
  const m = new T.Mesh(new T.PlaneGeometry(w * 1.75, d * 1.75), new T.MeshBasicMaterial({ map: shade, transparent: true, opacity: k, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  g.add(m);
}



export function buildRoom(scene) {
  const g = new T.Group(), rnd = random(42), cones = [];
  scene.add(g);
  const white = std('#ffffff', 0.9, 0, { ...plaster(3, 3), normalScale: new T.Vector2(0.35, 0.35) }), ceil = std('#f3f2ee', 0.95, 0, { emissive: '#f3efe6', emissiveIntensity: 0.42 }), dark = std('#1b1c1e', 0.9), base = std('#3a3b3d', 0.7);

  // Piso, com a linha em círculo gravada na pedra.
  const floor = add(g, new T.PlaneGeometry(18, 15.2), std('#ffffff', 1, 0, { ...granite(5, 4.22), envMapIntensity: 0.35 }), -1.4, 0, 1.45, false);
  floor.rotation.x = -Math.PI / 2;
  const ring = add(g, new T.RingGeometry(2.28, 2.295, 96), std('#4a4a4c', 0.9), -2.1, 0.003, 2.7, false);
  ring.rotation.x = -Math.PI / 2;

  // Parede dos discos (com a lateral que faz a quina) e a parede da direita.
  add(g, box(6.6, 7, 4.2), white, 0.4, 3.5, -4.0);
  add(g, box(6.62, 0.14, 4.22), base, 0.4, 0.07, -3.995, false);
  add(g, box(4, 7, 3.2), std('#cfcfce', 0.95), 5.7, 3.5, -1.9);
  add(g, box(4.02, 0.14, 3.22), base, 5.7, 0.07, -1.9, false);
  add(g, box(0.3, 7, 14), white, 7.6, 3.5, 6.5);

  // Fundo da esquerda: painéis de mármore, parede lisa e o escuro do andar de cima.
  const mb = marble();
  for (let i = 0; i < 4; i++) {
    const t = mb.map.clone(); t.repeat.set(0.25, 1); t.offset.set(i * 0.25, 0); t.needsUpdate = true; // os veios continuam de um painel para o outro
    add(g, box(1.34, 3.1, 0.06), std('#ffffff', 0.2, 0, { map: t }), -9.4 + i * 1.37, 1.6, -6.1);
  }
  add(g, box(1.66, 3.3, 0.06), white, -3.77, 1.65, -6.1); // começa onde o mármore acaba (sobrepor no mesmo plano faz a parede piscar)
  add(g, box(7.6, 3.3, 0.1), dark, -6.5, 1.65, -6.2);
  add(g, box(7.2, 0.14, 0.04), base, -6.4, 0.07, -6.05, false);
  add(g, box(8, 4, 0.1), white, -6.6, 5.4, -6.2);

  // Forro: reboco claro (a luz de baixo quase não chega nele, então ele tem um pouco de brilho próprio, como a luz
  // rebatida do piso), com spots embutidos em fileira e duas grelhas de ar.
  const roof = std('#e2e0da', 0.95, 0, { ...plaster(8, 7), normalScale: new T.Vector2(0.25, 0.25), emissive: '#d9d5cc', emissiveIntensity: 0.3 });
  add(g, box(26, 0.1, 22), roof, -2, 7.05, 2, false);
  for (const x of [-8.4, -5.4, -2.4, 0.6, 3.6]) for (const z of [1.6, 4.6, 7.6]) downlight(g, x, 7, z);
  [[-3.9, 3.1], [2.1, 6.1]].forEach(([x, z]) => {
    add(g, box(0.62, 0.012, 0.62), std('#c9c6bf', 0.8), x, 6.995, z, false);
    for (let i = 0; i < 9; i++) add(g, box(0.56, 0.006, 0.012), std('#8e8b85', 0.9), x, 6.987, z - 0.26 + i * 0.065, false);
  });

  // Parede da esquerda: onde era vidro, do fundo até perto da frente, placas altas de mármore com frisos escuros
  // (como a parede da direita) e reboco em cima. O vidro fica só no trecho da frente.
  const LX = -10.4, LZ0 = -6.15, LZ1 = 3, LPH = 4.6, LPW = (LZ1 - LZ0) / 8;
  add(g, box(0.12, 7, LZ1 - LZ0), white, LX - 0.06, 3.5, (LZ0 + LZ1) / 2);
  for (let i = 0; i < 8; i++) {
    const t = mb.map.clone(); t.repeat.set(0.28, 1.15); t.offset.set(0.41 + i * 0.28, 0.1); t.needsUpdate = true;
    add(g, box(0.05, LPH, LPW - 0.012), std('#ffffff', 0.22, 0, { map: t }), LX + 0.025, 0.08 + LPH / 2, LZ0 + i * LPW + LPW / 2);
  }
  add(g, box(0.02, LPH, LZ1 - LZ0), std('#2b2a28', 0.8), LX + 0.006, 0.08 + LPH / 2, (LZ0 + LZ1) / 2, false);
  add(g, box(0.06, 0.08, LZ1 - LZ0), base, LX + 0.03, 0.04, (LZ0 + LZ1) / 2, false);
  add(g, box(0.1, 7, 0.16), std('#b3b7bb', 0.32, 0.85), LX + 0.03, 3.5, LZ1 + 0.02); // perfil onde o vidro começa
  contact(g, LX + 0.15, (LZ0 + LZ1) / 2, 0.5, LZ1 - LZ0, 0.4);

  // Mezanino em dois degraus: forro branco, frente de ripas e guarda-corpo de vidro.
  const grain = wood(3, 0.12), slat = std('#a8663a', 1, 0, grain), woodD = std('#4e2a16', 0.8), glass = std('#b9c7c9', 0.05, 0, { transparent: true, opacity: 0.16 });
  const deck = (x, z, w, d) => add(g, box(w, 0.16, d), ceil, x, 3.36, z);
  deck(-6.5, -4.2, 7.3, 4); deck(-4.3, -1.6, 2.9, 1.5);
  const front = (x, z, len, alongZ) => {
    const f = new T.Group();
    // As frentes que viram a quina sobem 3 mm, senão as ripas se cruzam no mesmo plano e piscam.
    f.position.set(x, alongZ ? 0.003 : 0, z); if (alongZ) f.rotation.y = Math.PI / 2;
    add(f, box(len, 1.06, 0.06), woodD, 0, 3.84, -0.05);
    for (let i = 0; i < 12; i++) add(f, box(len + 0.04, 0.05, 0.07), slat, 0, 3.36 + i * 0.087, 0.0);
    add(f, box(len, 0.9, 0.015), glass, 0, 4.85, -0.05, false);
    add(f, box(len, 0.03, 0.05), std('#9a9c9e', 0.3, 0.8), 0, 5.3, -0.05, false);
    g.add(f);
  };
  front(-7.95, -2.2, 4.4); front(-5.75, -1.52, 1.36, true); front(-4.3, -0.85, 2.9); front(-2.85, -1.4, 1.15, true);
  // Luminárias quadradas de sobrepor no forro do mezanino.
  [[-8.6, -4.6], [-7, -4.6], [-5.4, -4.6], [-8.6, -3.2], [-7, -3.2], [-5.4, -3.2], [-4.3, -1.7]].forEach(([x, z]) => downlight(g, x, 3.28, z));
  [[-8.6, -4.9, 5], [-5.6, -4.9, 5], [-4.4, -2, 3]].forEach(([x, z, k]) => {
    const s = new T.SpotLight('#ffecd6', k * 2.6, 8, 0.85, 0.9, 1.6);
    s.position.set(x, 3.2, z); s.target.position.set(x, 0, z - 0.7);
    g.add(s, s.target);
  });

  // Coluna de concreto, perto da fachada da frente.
  const { x: kx, z: kz, r: kr } = COLUMN;
  add(g, cyl(kr, kr, 7, 48), std('#ffffff', 1, 0, { ...smoothConcrete(1.4, 3.4), normalScale: new T.Vector2(0.5, 0.5) }), kx, 3.5, kz);
  add(g, cyl(kr + 0.003, kr + 0.003, 0.01, 48), std('#6d6c6a', 0.8), kx, 2.5, kz, false); // junta da fôrma
  contact(g, kx, kz, 1.2, 1.2, 0.7);
  // As duas fachadas de vidro: o trecho da frente da parede esquerda e a da frente, com a porta bem de frente
  // para o balcão (x = 0).
  facade(g, { at: [-10.4, 0, LZ1], turn: -Math.PI / 2, len: 9 - LZ1, seed: 3 });
  facade(g, { at: [-10.4, 0, 9], len: 18, doors: [10.4], seed: 8 });

  // Som: duas torres, o rack e o tapete entre elas.
  const rug = add(g, new T.PlaneGeometry(2.6, 1.5), std('#7a706a', 1, 0, weave(26, 15)), -4.6, 0.006, -3.9, false);
  rug.rotation.x = -Math.PI / 2;
  speaker(g, contact, -5.5, -5.2, 0.2, cones); speaker(g, contact, -3.5, -5.2, -0.15, cones);
  [0.12, 0.42, 0.72].forEach(y => add(g, box(0.62, 0.03, 0.46), std('#141414', 0.4), -4.5, y, -5.3));
  [[0.21, 0.13], [0.5, 0.11], [0.8, 0.1]].forEach(([y, h]) => add(g, rbox(0.5, h, 0.36, 0.008), std('#2a2b2d', 0.35, 0.5), -4.5, y, -5.3));
  [[-0.28, -0.2], [0.28, -0.2], [-0.28, 0.2], [0.28, 0.2]].forEach(([x, z]) => add(g, cyl(0.018, 0.018, 0.8, 8), std('#8d8f92', 0.3, 0.9), -4.5 + x, 0.4, -5.3 + z));
  contact(g, -4.5, -5.3, 0.8, 0.6, 0.7);

  // Banco de concreto, banquetas de madeira e xícaras. O banco fica de comprido, de frente para o salão.
  const B = BENCH, bench = add(g, box(B.len, B.h, B.w), std('#ffffff', 1, 0, rescale(concrete(), 1.7, 0.6, 0.1, 0)), B.x, B.h / 2, B.z);
  bench.rotation.y = Math.PI / 2;
  contact(g, B.x, B.z, B.w + 0.2, B.len + 0.2, 0.6);
  const ply = std('#e9c48e', 1, 0, wood(1, 0.6));
  [[-6.55, 0.35], [-6.4, 1.75], [-6.75, 2.75]].forEach(([x, z], i) => {
    add(g, cyl(0.24, 0.24, 0.035, 32), ply, x, 0.42, z);
    for (let k = 0; k < 3; k++) add(g, tube([[x + Math.sin(k * 2.1 + i) * 0.1, 0.41, z + Math.cos(k * 2.1 + i) * 0.1], [x + Math.sin(k * 2.1 + i) * 0.22, 0, z + Math.cos(k * 2.1 + i) * 0.22]], 0.02, 2, 8), ply);
    add(g, cyl(0.04, 0.032, 0.085, 20), std(i ? '#f0efeb' : '#33373a', 0.5), x + 0.05, 0.48, z);
    contact(g, x, z, 0.5, 0.5, 0.5);
  });
  // Almofadas deitadas no banco (achatadas no meio, como quem já sentou nelas) e revistas.
  [[0.25, '#b8862d', 0.35, 0], [2.12, '#6f7a5c', -0.2, 0.03]].forEach(([z, c, r, lift]) => {
    const p = add(g, rbox(0.44, 0.44, 0.13, 0.08), std(c, 1, 0, weave(5, 5)), B.x - 0.02, B.h + 0.06 + lift, B.z - B.len / 2 + z);
    p.rotation.set(-Math.PI / 2 + lift, 0, r);
    p.scale.z = 0.8;
  });
  ['#d9d2c3', '#2f3f4a', '#c9584a'].forEach((c, i) => (add(g, box(0.24, 0.012, 0.31), std(c, 0.6), B.x - 0.2 + i * 0.01, B.h + 0.007 + i * 0.013, B.z + 0.1).rotation.y = 1.7 - i * 0.22));

  // Caixote de discos no chão, perto do balcão.
  const crateW = std('#d2a56f', 1, 0, wood(1, 0.35)), cx = -2.35, cz = 0.95;
  [[0, 0.16, 0.4, 0.02, 0.3], [0, -0.16, 0.4, 0.02, 0.3]].forEach(([x, z, w, d, h]) => add(g, box(w, h, d), crateW, cx + x, h / 2 + 0.02, cz + z));
  [-0.19, 0.19].forEach(x => add(g, box(0.02, 0.3, 0.32), crateW, cx + x, 0.17, cz));
  add(g, box(0.4, 0.02, 0.34), crateW, cx, 0.02, cz);
  for (let i = 0; i < 26; i++) add(g, box(0.006, 0.31, 0.29), std(['#e3dccd', '#a8423a', '#39566b', '#c98a4b', '#23211f', '#7a8d6a'][i % 6], 0.7), cx - 0.16 + i * 0.0125, 0.2, cz).rotation.z = -0.06;
  contact(g, cx, cz, 0.45, 0.4, 0.75);

  // Vasos de formas diferentes; a planta de folha grande fica longe da caixa de som para não atravessá-la.
  plant(g, -9.6, -4.4, 1.05, 'copa', rnd, 'alto'); plant(g, -6.4, -5.5, 1.1, 'copa', rnd, 'cilindro'); plant(g, -9.3, -1.4, 0.95, 'folha', rnd, 'bola');
  plant(g, -3.05, -0.95, 0.95, 'copa', rnd, 'alto'); plant(g, -7.05, -4.85, 0.8, 'folha', rnd, 'bola');
  // Mais plantas: uma fileira na frente do mármore da esquerda (atrás do banco), perto da coluna e dos dois lados da porta.
  plant(g, -9.75, 0.2, 1.15, 'copa', rnd, 'cilindro'); plant(g, -9.8, 1.55, 0.9, 'folha', rnd, 'bola'); plant(g, -9.75, 2.6, 1.25, 'copa', rnd, 'alto');
  plant(g, -9.55, 8.1, 1.2, 'folha', rnd, 'cilindro'); plant(g, -5.2, 8.15, 1.05, 'copa', rnd, 'bola');
  plant(g, -1.75, 8.3, 0.95, 'copa', rnd, 'alto'); plant(g, 1.75, 8.3, 0.95, 'copa', rnd, 'alto');
  plant(g, 5.5, 8.25, 1.1, 'folha', rnd, 'bola');

  // Parede da direita, como a de mármore do café de Kyoto: placas altas com frisos escuros, rodapé recuado,
  // uma fileira de plantas em vasos variados, um degrau baixo de granito escuro e spots que lavam o mármore.
  const RX = 7.45, PW = 1.2, PH = 4.4;
  for (let i = 0; i < 7; i++) {
    const t = mb.map.clone(); t.repeat.set(0.3, 1.1); t.offset.set(0.13 + i * 0.3, 0.05); t.needsUpdate = true;
    const p = add(g, box(0.05, PH, PW - 0.012), std('#ffffff', 0.22, 0, { map: t }), RX - 0.025, 0.08 + PH / 2, 0.15 + i * PW + PW / 2);
    p.receiveShadow = true;
  }
  add(g, box(0.02, PH, PW * 7), std('#2b2a28', 0.8), RX - 0.006, 0.08 + PH / 2, 0.15 + PW * 3.5, false); // os frisos (fundo escuro entre as placas)
  add(g, box(0.06, 0.08, PW * 7), base, RX - 0.03, 0.04, 0.15 + PW * 3.5, false);
  add(g, box(0.9, 0.12, 1.6), std('#5c5c5e', 0.55, 0, rescale(granite(1, 1), 0.3, 0.5)), RX - 0.45, 0.06, 7.7);
  contact(g, RX - 0.45, 7.7, 1.1, 1.7, 0.5);
  [[1.4, 'copa', 'cilindro', 1.45], [3.1, 'folha', 'bola', 1.25], [4.8, 'copa', 'alto', 1.3], [6.4, 'folha', 'cilindro', 1.35]].forEach(([z, kind, vase, k]) => plant(g, RX - 0.8, z, k, kind, rnd, vase));
  [1.2, 3.6, 6].forEach(z => {
    downlight(g, RX - 0.7, 6.95, z);
    const s = new T.SpotLight('#ffecd6', 24, 8, 0.33, 0.55, 1.2);
    s.position.set(RX - 0.45, 6.9, z); s.target.position.set(RX, 2.6, z);
    g.add(s, s.target);
  });
  contact(g, RX - 0.15, 4.3, 0.5, 8.6, 0.35);

  // Cantos: escurece o encontro do piso com as paredes.
  contact(g, 0.4, -1.95, 7.2, 1.2, 0.5); contact(g, -6.5, -6, 7.6, 1, 0.45); contact(g, 5.5, -0.3, 4.6, 0.9, 0.4);
  // Pendentes industriais em cima do balcão.
  [-1.75, 0, 1.75].forEach(x => pendant(g, x, 2.72, 0));
  return { cones, floor };
}
