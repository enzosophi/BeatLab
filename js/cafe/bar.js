// O balcão de concreto e o que está em cima dele: controladora de DJ, fone e café coado.
import { T, std, add, box, cyl, ball, rbox, tube } from './three.js';
import { concrete, CONCRETE_SIZE, speckle, brushed, oak } from './textures.js';
import { buildBackbar } from './backbar.js';
import { controller, headphones } from './controller.js';
import { rescale } from './noise.js';
import { contact } from './room.js';

export const TOP = 1.02; // altura do tampo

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
  // Bloco de concreto e, por cima, o tampo de madeira clara (4 cm), um pouco maior que o bloco.
  const WOOD = 0.04;
  block(g, 5.2, 0.98, TOP - WOOD);
  const o = oak(), grain = k => rescale(o, 5.26 / 1.6, k);
  const wood = std('#ffffff', 1, 0, { ...grain(1), normalScale: new T.Vector2(0.4, 0.4) }), edge = std('#ffffff', 1, 0, grain(0.05));
  add(g, box(5.26, WOOD, 1.04), [edge, edge, wood, edge, edge, edge], 0, TOP - WOOD / 2, 0);
  contact(g, 0, 0, 5.4, 1.15, 0.85);

  // Bancada baixa atrás, presa na parede: gavetas e o canto do café.
  buildBackbar(g);

  // Toca-discos na ponta perto da câmera; o café coado fica na outra ponta.
  const dj = controller(g, 0.98, 0.02), cups = coffee(g);
  hits.push(...dj.hits);
  headphones(g, 2.0, 0.14);
  const { decks, leds } = dj;
  return { hits, decks, leds, cups };
}
