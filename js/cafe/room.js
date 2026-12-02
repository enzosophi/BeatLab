// A sala: piso de granito, paredes brancas, mármore ao fundo, mezanino de ripas, coluna, caixas de som,
// plantas, pendentes e a área de mesas. Medidas em metros; o balcão fica na origem e a câmera olha de +z.
import { T, std, add, box, cyl, ball, rbox, tube, random } from './three.js';
import { marble, granite, plaster, wood, brushed, weave, concrete, outside, blob } from './textures.js';
import { plant } from './plants.js';
export { sway, swayAmp } from './plants.js';
import { rescale } from './noise.js';

let shade;
// Mancha escura no chão (ou em outra altura) embaixo de um objeto.
export function contact(g, x, z, w, d, k = 0.55, y = 0.004) {
  shade ||= blob();
  const m = new T.Mesh(new T.PlaneGeometry(w * 1.75, d * 1.75), new T.MeshBasicMaterial({ map: shade, transparent: true, opacity: k, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  g.add(m);
}

// Caixa de som em torre; devolve os cones para pulsarem com o bumbo.
function speaker(g, x, z, ry, cones) {
  const s = new T.Group(), black = std('#0c0c0d', 0.25);
  s.position.set(x, 0, z); s.rotation.y = ry;
  add(s, rbox(0.46, 1.32, 0.5, 0.015), black, 0, 0.72, 0);
  add(s, box(0.6, 0.05, 0.64), std('#151516', 0.5), 0, 0.03, 0);
  [[1.12, 0.1], [0.82, 0.15], [0.42, 0.15]].forEach(([y, r]) => {
    add(s, new T.TorusGeometry(r, 0.014, 10, 36), std('#8d8f92', 0.3, 0.6), 0, y, 0.272, false);
    const cone = add(s, cyl(r, r * 0.35, 0.03, 36, true), std('#26272a', 0.7, 0, { side: T.DoubleSide }), 0, y, 0.2655, false);
    cone.rotation.x = Math.PI / 2;
    add(s, ball(r * 0.34), std('#303236', 0.4), 0, y, 0.252, false).scale.z = 0.4;
    cones.push(cone);
  });
  g.add(s);
  contact(g, x, z, 0.75, 0.8, 0.75);
}

function glow() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const q = c.getContext('2d'), gr = q.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  q.fillStyle = gr; q.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}

export function buildRoom(scene) {
  const g = new T.Group(), rnd = random(42), cones = [];
  scene.add(g);
  const white = std('#ffffff', 0.9, 0, { ...plaster(3, 3), normalScale: new T.Vector2(0.35, 0.35) }), ceil = std('#f3f2ee', 0.95, 0, { emissive: '#f3efe6', emissiveIntensity: 0.42 }), dark = std('#1b1c1e', 0.9), base = std('#3a3b3d', 0.7);

  // Piso, com a linha em círculo gravada na pedra.
  const floor = add(g, new T.PlaneGeometry(28, 24), std('#ffffff', 1, 0, { ...granite(7.78, 6.67), envMapIntensity: 0.35 }), -3, 0, 2, false);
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
  add(g, box(8, 4, 0.1), dark, -6.6, 5.4, -6.2);
  add(g, box(26, 0.1, 22), dark, -2, 7.05, 2, false);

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
  const lamp = new T.MeshBasicMaterial({ color: '#fff3dc' });
  [[-8.6, -4.6], [-7, -4.6], [-5.4, -4.6], [-8.6, -3.2], [-7, -3.2], [-5.4, -3.2], [-4.3, -1.7]].forEach(([x, z]) => {
    add(g, cyl(0.07, 0.07, 0.02, 20), lamp, x, 3.275, z, false);
  });
  [[-8.6, -4.9, 5], [-5.6, -4.9, 5], [-4.4, -2, 3]].forEach(([x, z, k]) => {
    const s = new T.SpotLight('#ffe3b8', k * 3.2, 8, 0.85, 0.9, 1.6);
    s.position.set(x, 3.2, z); s.target.position.set(x, 0, z - 0.7);
    g.add(s, s.target);
  });

  // Coluna de metal e fachada de vidro à esquerda.
  add(g, cyl(0.46, 0.46, 7, 48), std('#b4b7b9', 1, 0.9, { ...brushed(3, 2), normalScale: new T.Vector2(0.4, 0.4) }), -7.3, 3.5, 1.2);
  add(g, cyl(0.465, 0.465, 0.012, 48), std('#55585a', 0.5, 0.6), -7.3, 2.5, 1.2, false);
  contact(g, -7.3, 1.2, 1.2, 1.2, 0.7);
  add(g, new T.PlaneGeometry(18, 7), new T.MeshBasicMaterial({ map: outside(), color: new T.Color(1.15, 1.15, 1.15) }), -10.6, 3.5, 3, false).rotation.y = Math.PI / 2;
  for (let i = 0; i < 8; i++) add(g, box(0.1, 7, 0.07), std('#6c7073', 0.5, 0.6), -10.4, 3.5, -5 + i * 2.1);
  [1.1, 3.4, 5.6].forEach(y => add(g, box(0.08, 0.06, 16), std('#6c7073', 0.5, 0.6), -10.4, y, 2.5));

  // Som: duas torres, o rack e o tapete entre elas.
  const rug = add(g, new T.PlaneGeometry(2.6, 1.5), std('#7a706a', 1, 0, weave(26, 15)), -4.6, 0.006, -3.9, false);
  rug.rotation.x = -Math.PI / 2;
  speaker(g, -5.5, -5.2, 0.2, cones); speaker(g, -3.5, -5.2, -0.15, cones);
  [0.12, 0.42, 0.72].forEach(y => add(g, box(0.62, 0.03, 0.46), std('#141414', 0.4), -4.5, y, -5.3));
  [[0.21, 0.13], [0.5, 0.11], [0.8, 0.1]].forEach(([y, h]) => add(g, rbox(0.5, h, 0.36, 0.008), std('#2a2b2d', 0.35, 0.5), -4.5, y, -5.3));
  [[-0.28, -0.2], [0.28, -0.2], [-0.28, 0.2], [0.28, 0.2]].forEach(([x, z]) => add(g, cyl(0.018, 0.018, 0.8, 8), std('#8d8f92', 0.3, 0.9), -4.5 + x, 0.4, -5.3 + z));
  contact(g, -4.5, -5.3, 0.8, 0.6, 0.7);

  // Banco de concreto, banquetas de madeira e xícaras.
  add(g, box(2.6, 0.42, 0.8), std('#ffffff', 1, 0, rescale(concrete(), 1.7, 0.6, 0.1, 0)), -7.9, 0.21, -3.4);
  contact(g, -7.9, -3.4, 2.8, 1, 0.6);
  const ply = std('#e9c48e', 1, 0, wood(1, 0.6));
  [[-6.9, -2.2], [-8.2, -2.1], [-5.9, -2.9]].forEach(([x, z], i) => {
    add(g, cyl(0.24, 0.24, 0.035, 32), ply, x, 0.42, z);
    for (let k = 0; k < 3; k++) add(g, tube([[x + Math.sin(k * 2.1 + i) * 0.1, 0.41, z + Math.cos(k * 2.1 + i) * 0.1], [x + Math.sin(k * 2.1 + i) * 0.22, 0, z + Math.cos(k * 2.1 + i) * 0.22]], 0.02, 2, 8), ply);
    add(g, cyl(0.04, 0.032, 0.085, 20), std(i ? '#f0efeb' : '#33373a', 0.5), x + 0.05, 0.48, z);
    contact(g, x, z, 0.5, 0.5, 0.5);
  });
  // Almofadas e revistas deixadas no banco.
  [[-8.75, '#b8862d', 0.2], [-7.1, '#6f7a5c', -0.15]].forEach(([x, c, r]) => {
    const p = add(g, rbox(0.42, 0.42, 0.14, 0.07), std(c, 1, 0, weave(5, 5)), x, 0.6, -3.62);
    p.rotation.set(-0.35, r, 0);
  });
  ['#d9d2c3', '#2f3f4a', '#c9584a'].forEach((c, i) => (add(g, box(0.24, 0.012, 0.31), std(c, 0.6), -7.9 + i * 0.01, 0.427 + i * 0.013, -3.3).rotation.y = 0.2 - i * 0.22));

  // Caixote de discos no chão, perto do balcão.
  const crateW = std('#d2a56f', 1, 0, wood(1, 0.35)), cx = -2.35, cz = 0.95;
  [[0, 0.16, 0.4, 0.02, 0.3], [0, -0.16, 0.4, 0.02, 0.3]].forEach(([x, z, w, d, h]) => add(g, box(w, h, d), crateW, cx + x, h / 2 + 0.02, cz + z));
  [-0.19, 0.19].forEach(x => add(g, box(0.02, 0.3, 0.32), crateW, cx + x, 0.17, cz));
  add(g, box(0.4, 0.02, 0.34), crateW, cx, 0.02, cz);
  for (let i = 0; i < 26; i++) add(g, box(0.006, 0.31, 0.29), std(['#e3dccd', '#a8423a', '#39566b', '#c98a4b', '#23211f', '#7a8d6a'][i % 6], 0.7), cx - 0.16 + i * 0.0125, 0.2, cz).rotation.z = -0.06;
  contact(g, cx, cz, 0.45, 0.4, 0.75);

  // Vasos de formas diferentes; a planta de folha grande fica longe da caixa de som para não atravessá-la.
  plant(g, -9.6, -4.4, 1.05, 'copa', rnd, 'alto'); plant(g, -6.4, -5.5, 1.1, 'copa', rnd, 'cilindro'); plant(g, -9.3, -1.4, 0.95, 'folha', rnd, 'bola');
  plant(g, -3.05, -0.95, 0.95, 'copa', rnd, 'alto'); plant(g, -7.05, -4.85, 0.8, 'folha', rnd, 'bola'); plant(g, 4.15, 0.75, 1.0, 'folha', rnd, 'cilindro');

  // Cantos: escurece o encontro do piso com as paredes.
  contact(g, 0.4, -1.95, 7.2, 1.2, 0.5); contact(g, -6.5, -6, 7.6, 1, 0.45); contact(g, 5.5, -0.3, 4.6, 0.9, 0.4);
  // Pendentes em cima do balcão, com o halo da lâmpada.
  const shadeM = std('#17181a', 0.45, 0.4, { side: T.DoubleSide }), bulb = new T.MeshBasicMaterial({ color: '#ffe2b0' }), halo = new T.SpriteMaterial({ map: glow(), color: '#ffcf8f', transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.5 });
  [-1.75, 0, 1.75].forEach(x => {
    add(g, cyl(0.004, 0.004, 4.4, 6), shadeM, x, 4.8, 0);
    add(g, cyl(0.03, 0.17, 0.17, 36, true), shadeM, x, 2.6, 0);
    add(g, cyl(0.045, 0.045, 0.02, 24), bulb, x, 2.53, 0, false);
    const h = new T.Sprite(halo);
    h.position.set(x, 2.5, 0); h.scale.setScalar(0.7);
    const l = new T.SpotLight('#ffd9a3', 5, 4, 0.75, 0.9, 1.7);
    l.position.set(x, 2.5, 0); l.target.position.set(x, 1, 0);
    g.add(h, l, l.target);
  });
  return { cones, floor };
}
