// O balcão de concreto e o que está em cima dele: dois toca-discos, mixer, fone e café coado.
import { T, std, add, box, cyl, ball, rbox, tube } from './three.js';
import { concrete, CONCRETE_SIZE, speckle, brushed } from './textures.js';
import { rescale } from './noise.js';
import { contact } from './room.js';

export const TOP = 1.02; // altura do tampo

function deck(g, x, hits) {
  const d = new T.Group(), body = std('#1a1a1d', 0.5, 0, speckle(60, 60)), metal = std('#c6c8ca', 1, 0.95, brushed(1, 1));
  d.position.set(x, TOP, 0.02);
  d.rotation.y = Math.PI; // virado para o DJ, que fica atrás do balcão
  g.add(d);
  add(d, rbox(0.46, 0.36, 0.085, 0.012), body, 0, 0.066, 0).rotation.x = -Math.PI / 2;
  add(d, box(0.45, 0.012, 0.35), std('#26272a', 0.55, 0.2, speckle(14, 11)), 0, 0.112, 0);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => add(d, cyl(0.028, 0.032, 0.026, 18), std('#0a0a0a', 0.6), a * 0.19, 0.013, b * 0.14));

  // Prato com a borda pontilhada e o disco em cima.
  const plate = new T.Group();
  plate.position.set(-0.05, 0.122, 0);
  d.add(plate);
  add(plate, cyl(0.168, 0.168, 0.022, 64), metal, 0, 0.005, 0);
  const dots = new T.InstancedMesh(box(0.004, 0.005, 0.004), std('#222326', 0.5), 80), o = new T.Object3D();
  for (let i = 0; i < 80; i++) {
    o.position.set(Math.cos(i * 0.0785) * 0.168, 0.005, Math.sin(i * 0.0785) * 0.168);
    o.rotation.y = -i * 0.0785; o.updateMatrix(); dots.setMatrixAt(i, o.matrix);
  }
  plate.add(dots);
  const rec = add(plate, cyl(0.152, 0.152, 0.004, 72), [std('#0b0b0c', 0.4), std('#ffffff', 0.32), std('#0b0b0c', 0.4)], 0, 0.02, 0);
  add(plate, cyl(0.004, 0.004, 0.02, 10), metal, 0, 0.03, 0, false);

  // Braço em S: gira até o disco quando toca.
  const arm = new T.Group();
  arm.position.set(0.17, 0.118, -0.12);
  d.add(arm);
  add(d, cyl(0.04, 0.044, 0.02, 28), metal, 0.17, 0.124, -0.12);
  add(arm, cyl(0.018, 0.018, 0.05, 18), metal, 0, 0.035, 0);
  add(arm, tube([[0, 0.05, -0.05], [0, 0.052, 0.04], [-0.012, 0.052, 0.12], [0.004, 0.046, 0.19], [-0.018, 0.04, 0.235]], 0.0048, 40, 8), metal);
  add(arm, cyl(0.017, 0.017, 0.035, 18), metal, 0, 0.05, -0.062).rotation.x = Math.PI / 2;
  add(arm, rbox(0.02, 0.05, 0.012, 0.004), body, -0.024, 0.038, 0.252).rotation.set(-Math.PI / 2, 0, 0.3);

  add(d, box(0.018, 0.003, 0.13), std('#050505', 0.6), 0.195, 0.1195, 0.08, false);
  add(d, box(0.024, 0.014, 0.014), std('#8f9194', 0.4, 0.7), 0.195, 0.124, 0.08);
  add(d, cyl(0.019, 0.019, 0.01, 20), std('#8f9194', 0.4, 0.7), -0.195, 0.122, 0.145);
  const light = add(d, cyl(0.006, 0.006, 0.006, 10), new T.MeshBasicMaterial({ color: '#ff4a2e' }), -0.165, 0.121, 0.158, false);

  const hit = add(d, box(0.5, 0.24, 0.42), new T.MeshBasicMaterial({ visible: false }), 0, 0.1, 0, false);
  hit.userData.deck = true;
  hits.push(hit);
  contact(g, x, 0.02, 0.5, 0.4, 0.7, TOP + 0.002);
  return { plate, rec, arm, light };
}

function mixer(g, x) {
  const m = new T.Group(), leds = [];
  m.position.set(x, TOP, 0.02);
  m.rotation.y = Math.PI;
  g.add(m);
  add(m, rbox(0.25, 0.35, 0.1, 0.01), std('#1c1c1f', 0.5, 0, speckle(50, 50)), 0, 0.06, 0).rotation.x = -Math.PI / 2;
  const cap = std('#d8d9da', 0.4), blk = std('#2d2e31', 0.5), red = std('#c9412b', 0.5);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    add(m, cyl(0.0085, 0.01, 0.018, 14), r === 3 && c % 3 === 0 ? red : blk, -0.085 + c * 0.057, 0.119, -0.135 + r * 0.042);
    add(m, box(0.002, 0.002, 0.008), cap, -0.085 + c * 0.057, 0.129, -0.138 + r * 0.042, false);
  }
  [-0.06, 0.06].forEach(fx => {
    add(m, box(0.006, 0.002, 0.085), std('#000', 1), fx, 0.111, 0.07, false);
    add(m, box(0.024, 0.016, 0.013), cap, fx, 0.118, 0.055);
  });
  add(m, box(0.09, 0.002, 0.006), std('#000', 1), 0, 0.111, 0.145, false);
  add(m, box(0.013, 0.016, 0.024), cap, 0.012, 0.118, 0.145);
  for (let s = 0; s < 2; s++) for (let i = 0; i < 7; i++) {
    const on = i > 5 ? '#ff5a3c' : i > 3 ? '#ffc531' : '#62e08a';
    leds.push({ i, on: new T.Color(on), m: add(m, box(0.01, 0.003, 0.006), new T.MeshBasicMaterial({ color: '#1c1d1f' }), -0.009 + s * 0.018, 0.112, 0.03 + 0.09 - i * 0.0115, false) });
  }
  contact(g, x, 0.02, 0.3, 0.4, 0.65, TOP + 0.002);
  return leds;
}

function coffee(g) {
  const white = std('#f4f3ef', 0.3), glass = std('#dfe8ea', 0.05, 0, { transparent: true, opacity: 0.32 }), brew = std('#1d0f08', 0.2), steel = std('#b9bbbd', 0.22, 0.95);
  const x = -1.95, z = -0.1, kx = x - 0.3; // kx: chaleira
  add(g, cyl(0.052, 0.062, 0.11, 32, true), glass, x, TOP + 0.057, z, false);
  add(g, cyl(0.052, 0.058, 0.05, 32), brew, x, TOP + 0.028, z);
  add(g, cyl(0.058, 0.054, 0.012, 32), std('#111', 0.5), x, TOP + 0.117, z);
  add(g, cyl(0.07, 0.028, 0.085, 36, true), std('#f4f3ef', 0.3, 0, { side: T.DoubleSide }), x, TOP + 0.18, z);
  add(g, cyl(0.06, 0.06, 0.008, 36), white, x, TOP + 0.137, z);
  add(g, new T.TorusGeometry(0.026, 0.006, 8, 20), white, x + 0.072, TOP + 0.18, z);
  add(g, cyl(0.056, 0.03, 0.02, 32), std('#2b1609', 0.9), x, TOP + 0.195, z, false);
  add(g, cyl(0.042, 0.037, 0.1, 28), std('#9c9d9d', 0.7), x + 0.24, TOP + 0.05, z + 0.02);
  add(g, cyl(0.038, 0.038, 0.004, 28), brew, x + 0.24, TOP + 0.096, z + 0.02, false);
  // Chaleira de bico fino
  const k = new T.Group();
  k.position.set(kx, TOP, z + 0.06); k.rotation.y = 0.35;
  g.add(k);
  add(k, cyl(0.06, 0.085, 0.14, 36), steel, 0, 0.07, 0);
  add(k, cyl(0.05, 0.058, 0.016, 30), std('#151516', 0.5), 0, 0.148, 0);
  add(k, ball(0.013), std('#151516', 0.5), 0, 0.166, 0);
  add(k, tube([[0.07, 0.035, 0], [0.12, 0.05, 0], [0.115, 0.12, 0], [0.15, 0.155, 0], [0.175, 0.15, 0]], 0.0075, 30, 8), steel);
  add(k, tube([[-0.055, 0.13, 0], [-0.12, 0.14, 0], [-0.125, 0.06, 0], [-0.085, 0.03, 0]], 0.009, 24, 8), std('#151516', 0.5));
  [[x, z, 0.16], [x + 0.24, z + 0.02, 0.11], [kx, z + 0.06, 0.24]].forEach(([a, b, s]) => contact(g, a, b, s, s, 0.6, TOP + 0.002));

  // De onde sai o vapor: coador, xícara e chaleira.
  return [[x, TOP + 0.2, z, 1], [x + 0.24, TOP + 0.1, z + 0.02, 0.8], [kx + 0.15, TOP + 0.15, z, 0.6]];
}

// Fone de DJ largado no balcão.
function headphones(g, x, z) {
  const h = new T.Group(), black = std('#151517', 0.5, 0, speckle(8, 8)), pad = std('#26262a', 0.95);
  h.position.set(x, TOP, z); h.rotation.y = -0.7;
  g.add(h);
  add(h, new T.TorusGeometry(0.085, 0.011, 12, 40, Math.PI), black, 0, 0.03, 0).rotation.x = -Math.PI / 2 + 0.08;
  [-1, 1].forEach(s => {
    add(h, cyl(0.045, 0.045, 0.035, 32), black, s * 0.085, 0.03, 0.035).rotation.x = 0.1;
    add(h, new T.TorusGeometry(0.033, 0.013, 12, 30), pad, s * 0.085, 0.053, 0.035).rotation.x = -Math.PI / 2;
  });
  add(h, tube([[-0.09, 0.012, 0.07], [-0.16, 0.006, 0.14], [-0.3, 0.006, 0.1], [-0.42, 0.006, 0.0]], 0.0035, 30, 6), black);
  contact(g, x, z, 0.26, 0.22, 0.6, TOP + 0.002);
}

// O bloco do balcão: planta de cantos arredondados levantada até o tampo, com as arestas boleadas.
// As coordenadas de textura saem em metros, então o concreto tem o mesmo tamanho em todas as faces.
function block(g, w, d, h) {
  const r = 0.018, plinth = 0.035, s = new T.Shape(), x = w / 2 - r, y = d / 2 - r;
  s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI);
  s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5); s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2);
  const bev = 0.014, geo = new T.ExtrudeGeometry(s, { depth: h - plinth - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.9, bevelOffset: -bev * 0.9, bevelSegments: 4, curveSegments: 6 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, plinth + bev, 0);
  const k = 1 / CONCRETE_SIZE, sides = std('#ffffff', 1, 0, { ...rescale(concrete(), k, k), normalScale: new T.Vector2(1, 1) });
  // O tampo é o mesmo concreto, mais polido pelo uso.
  const top = std('#f4f2ee', 1, 0, { ...rescale(concrete(), k, k, 0.37, 0.21), normalScale: new T.Vector2(0.45, 0.45), roughness: 0.82 });
  add(g, geo, [top, sides]);
  // Rodapé recuado: a linha de sombra que faz o bloco "flutuar" um pouco, como na foto.
  add(g, box(w - 0.05, plinth, d - 0.05), std('#2a2a2b', 0.9), 0, plinth / 2, 0);
}

export function buildBar(scene) {
  const g = new T.Group(), hits = [];
  scene.add(g);
  block(g, 5.2, 0.98, TOP);
  contact(g, 0, 0, 5.4, 1.15, 0.85);

  // Bancada baixa atrás, presa na parede.
  add(g, box(3.9, 0.5, 0.36), std('#f2f1ee', 0.5), -0.1, 0.72, -1.7);
  add(g, box(3.9, 0.03, 0.02), std('#1a1a1a', 0.8), -0.1, 0.93, -1.515, false);
  add(g, box(3.96, 0.03, 0.4), std('#e6e5e1', 0.5), -0.1, 0.985, -1.7);

  // Toca-discos na ponta perto da câmera; o café coado fica na outra ponta.
  const decks = [deck(g, 0.55, hits), deck(g, 1.41, hits)], leds = mixer(g, 0.98), cups = coffee(g);
  headphones(g, 2.05, 0.12);
  return { hits, decks, leds, cups };
}
