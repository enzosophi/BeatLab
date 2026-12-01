// A sala: piso de granito, paredes brancas, mármore ao fundo, mezanino de ripas, coluna, caixas de som,
// plantas e a área de mesas. Medidas em metros; o balcão fica na origem e a câmera olha de +z.
import { T, std, add, box, cyl, ball, rbox, tube, random } from './three.js';
import { marble, tiles, plaster, blob } from './textures.js';
import { person } from './people.js';

let shade;
// Mancha escura no chão (ou em outra altura) embaixo de um objeto.
export function contact(g, x, z, w, d, k = 0.55, y = 0.004) {
  shade ||= blob();
  const m = new T.Mesh(new T.PlaneGeometry(w * 1.75, d * 1.75), new T.MeshBasicMaterial({ map: shade, transparent: true, opacity: k, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  g.add(m);
}

function plant(g, x, z, s, kind, rnd) {
  add(g, cyl(0.2 * s, 0.17 * s, 0.36 * s), std('#e9e8e4', 0.6), x, 0.18 * s, z);
  add(g, cyl(0.17 * s, 0.17 * s, 0.02), std('#2c241c', 1), x, 0.355 * s, z, false);
  contact(g, x, z, 0.5 * s, 0.5 * s, 0.6);
  const big = kind === 'folha', leaf = new T.PlaneGeometry(1, 1, 2, 5), p = leaf.attributes.position;
  // Folha: losango arredondado que dobra para baixo na ponta.
  for (let i = 0; i < p.count; i++) {
    const v = p.getY(i) + 0.5, w = Math.sin(Math.PI * Math.min(1, v * 0.96 + 0.03)) * (big ? 0.34 : 0.24);
    p.setXYZ(i, p.getX(i) * 2 * w, v, -0.35 * v * v + Math.abs(p.getX(i)) * 0.12);
  }
  leaf.computeVertexNormals();
  const n = big ? 9 : 150, m = new T.InstancedMesh(leaf, std(big ? '#5d8a58' : '#7d9f70', 0.55, 0, { side: T.DoubleSide }), n), o = new T.Object3D(), c = new T.Color();
  o.rotation.order = 'YXZ';
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + rnd(0.4), h = big ? rnd(0.5, 0.95) : rnd(0.5, 1.75), r = big ? 0.05 : rnd(0.06, 0.34) * (1.15 - Math.abs(h - 1.05) * 0.8);
    o.position.set(x + Math.sin(a) * r * s, h * s, z + Math.cos(a) * r * s);
    o.rotation.set(big ? rnd(0.25, 0.7) : rnd(0.7, 1.7), a, 0);
    o.scale.setScalar((big ? rnd(0.65, 0.95) : rnd(0.15, 0.25)) * s);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, c.setHSL(rnd(0.27, 0.33), rnd(0.18, 0.3), rnd(0.42, 0.68)));
    if (big) add(g, tube([[x, 0.35 * s, z], [x + Math.sin(a) * 0.02, h * s * 0.7, z], [o.position.x, o.position.y, o.position.z]], 0.011 * s, 8, 5), m.material, 0, 0, 0);
  }
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  if (!big) add(g, tube([[x, 0.3 * s, z], [x + 0.03, 0.9 * s, z], [x - 0.02, 1.6 * s, z]], 0.018 * s, 10, 6), std('#5a4632', 1));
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

export function buildRoom(scene) {
  const g = new T.Group(), rnd = random(42), cones = [], people = [];
  scene.add(g);
  const white = std('#ffffff', 0.92, 0, { map: plaster() }), ceil = std('#f3f2ee', 0.95, 0, { emissive: '#f3efe6', emissiveIntensity: 0.42 }), dark = std('#1b1c1e', 0.9), base = std('#3a3b3d', 0.7);

  // Piso, com a linha em círculo gravada na pedra.
  const floor = add(g, new T.PlaneGeometry(28, 24), std('#ffffff', 0.62, 0, { map: tiles(11.6, 10), envMapIntensity: 0.5 }), -3, 0, 2, false);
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
    const t = mb.clone(); t.repeat.set(0.25, 1); t.offset.set(i * 0.25, 0); t.needsUpdate = true; // os veios continuam de um painel para o outro
    add(g, box(1.34, 3.1, 0.06), std('#ffffff', 0.28, 0, { map: t }), -9.4 + i * 1.37, 1.6, -6.1);
  }
  add(g, box(1.8, 3.3, 0.06), white, -3.8, 1.65, -6.1);
  add(g, box(7.6, 3.3, 0.1), dark, -6.5, 1.65, -6.2);
  add(g, box(7.2, 0.14, 0.04), base, -6.4, 0.07, -6.05, false);
  add(g, box(8, 4, 0.1), dark, -6.6, 5.4, -6.2);
  add(g, box(26, 0.1, 22), dark, -2, 7.05, 2, false);

  // Mezanino em dois degraus: forro branco, frente de ripas e guarda-corpo de vidro.
  const wood = std('#8a4f2b', 0.55), woodD = std('#4e2a16', 0.8), glass = std('#b9c7c9', 0.05, 0, { transparent: true, opacity: 0.16 });
  const deck = (x, z, w, d) => add(g, box(w, 0.16, d), ceil, x, 3.36, z);
  deck(-6.5, -4.2, 7.3, 4); deck(-4.3, -1.6, 2.9, 1.5);
  const front = (x, z, len, alongZ) => {
    const f = new T.Group();
    f.position.set(x, 0, z); if (alongZ) f.rotation.y = Math.PI / 2;
    add(f, box(len, 1.06, 0.06), woodD, 0, 3.84, -0.05);
    for (let i = 0; i < 12; i++) add(f, box(len + 0.04, 0.05, 0.07), wood, 0, 3.36 + i * 0.087, 0.0);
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
  add(g, cyl(0.46, 0.46, 7, 48), std('#a9acae', 0.34, 0.85), -7.3, 3.5, 1.2);
  add(g, cyl(0.465, 0.465, 0.012, 48), std('#55585a', 0.5, 0.6), -7.3, 2.5, 1.2, false);
  contact(g, -7.3, 1.2, 1.2, 1.2, 0.7);
  add(g, new T.PlaneGeometry(18, 7), new T.MeshBasicMaterial({ color: '#dfe9ee' }), -10.6, 3.5, 3, false).rotation.y = Math.PI / 2;
  for (let i = 0; i < 8; i++) add(g, box(0.1, 7, 0.07), std('#6c7073', 0.5, 0.6), -10.4, 3.5, -5 + i * 2.1, false);
  [1.1, 3.4].forEach(y => add(g, box(0.08, 0.06, 16), std('#6c7073', 0.5, 0.6), -10.4, y, 2.5, false));

  // Som: duas torres, o rack e o tapete entre elas.
  const rug = add(g, new T.PlaneGeometry(2.6, 1.5), std('#4b4744', 1), -4.6, 0.006, -3.9, false);
  rug.rotation.x = -Math.PI / 2;
  speaker(g, -5.5, -5.2, 0.2, cones); speaker(g, -3.5, -5.2, -0.15, cones);
  [0.12, 0.42, 0.72].forEach(y => add(g, box(0.62, 0.03, 0.46), std('#141414', 0.4), -4.5, y, -5.3));
  [[0.21, 0.13], [0.5, 0.11], [0.8, 0.1]].forEach(([y, h]) => add(g, rbox(0.5, h, 0.36, 0.008), std('#2a2b2d', 0.35, 0.5), -4.5, y, -5.3));
  [[-0.28, -0.2], [0.28, -0.2], [-0.28, 0.2], [0.28, 0.2]].forEach(([x, z]) => add(g, cyl(0.018, 0.018, 0.8, 8), std('#8d8f92', 0.3, 0.9), -4.5 + x, 0.4, -5.3 + z));
  contact(g, -4.5, -5.3, 0.8, 0.6, 0.7);

  // Banco de concreto, banquetas de madeira e quem está tomando café.
  add(g, box(2.6, 0.42, 0.8), std('#a5a6a6', 0.9), -7.9, 0.21, -3.4);
  contact(g, -7.9, -3.4, 2.8, 1, 0.6);
  const ply = std('#d6b483', 0.6);
  [[-6.9, -2.2], [-8.2, -2.1], [-5.9, -2.9]].forEach(([x, z], i) => {
    add(g, cyl(0.24, 0.24, 0.035, 32), ply, x, 0.42, z);
    for (let k = 0; k < 3; k++) add(g, tube([[x + Math.sin(k * 2.1 + i) * 0.1, 0.41, z + Math.cos(k * 2.1 + i) * 0.1], [x + Math.sin(k * 2.1 + i) * 0.22, 0, z + Math.cos(k * 2.1 + i) * 0.22]], 0.02, 2, 8), ply);
    add(g, cyl(0.04, 0.032, 0.085, 20), std(i ? '#f0efeb' : '#33373a', 0.5), x + 0.05, 0.48, z);
    contact(g, x, z, 0.5, 0.5, 0.5);
  });
  people.push(person(g, { x: -8.4, z: -3.25, ry: 0.4, seat: 0.42, top: '#c9b48f', leg: '#2d3138', hair: '#1d1916' }));
  people.push(person(g, { x: -7.5, z: -3.3, ry: -0.2, seat: 0.42, top: '#b8862d', leg: '#23262b', hair: '#17130f' }));

  plant(g, -9.6, -4.4, 1.2, 'copa', rnd); plant(g, -6.4, -5.5, 1.15, 'copa', rnd); plant(g, -9.3, -1.4, 0.95, 'folha', rnd);
  plant(g, -3.05, -0.95, 1.02, 'copa', rnd); plant(g, -5.95, -4.9, 0.8, 'folha', rnd); plant(g, 3.9, 0.35, 1.05, 'folha', rnd);

  // Cantos: escurece o encontro do piso com as paredes.
  contact(g, 0.4, -1.95, 7.2, 1.2, 0.5); contact(g, -6.5, -6, 7.6, 1, 0.45); contact(g, 5.5, -0.3, 4.6, 0.9, 0.4);
  return { cones, people };
}
