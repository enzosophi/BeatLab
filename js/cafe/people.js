// As pessoas do café: figuras sem rosto, como nas maquetes de arquitetura.
import { T, std, add, ball, cyl, tube, random } from './three.js';

// Cabeça com pescoço e cabelo cacheado; olha para baixo (para o balcão ou para a xícara).
function head(hairColor, skin, seed) {
  const h = new T.Group(), rnd = random(seed);
  add(h, ball(0.105, 28), skin, 0, 0.13, 0.01).scale.set(0.86, 1.16, 0.96);
  add(h, cyl(0.05, 0.056, 0.13, 18), skin, 0, 0.0, -0.01);
  const n = 90, m = new T.InstancedMesh(ball(0.03, 10), std(hairColor, 0.95), n), o = new T.Object3D();
  for (let i = 0; i < n; i++) {
    // Espiral sobre a calota da cabeça, deixando o rosto livre.
    const y = 1 - (i / n) * 1.25, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4;
    let x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (z > 0.2 && y < 0.55) z = -z;
    o.position.set(x * 0.098, 0.145 + y * 0.118, z * 0.104);
    o.scale.setScalar(rnd(0.8, 1.35));
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  }
  m.castShadow = true;
  h.add(m);
  return h;
}

// opções: seat (altura do assento; sem ela, a pessoa fica de pé), top/leg/hair (cores), work (mãos no balcão).
export function person(parent, { x, z, ry = 0, seat, top, leg, hair, work }) {
  const g = new T.Group(), up = new T.Group(), skin = std('#c99f80', 0.75), cloth = std(top, 0.95), pants = std(leg, 0.95), shoe = std('#e4e3df', 0.7);
  g.position.set(x, 0, z); g.rotation.y = ry;
  const hip = seat ? seat + 0.1 : 0.92;
  up.position.y = hip;
  g.add(up);

  // Tronco: perfil girado e achatado, com ombros.
  const prof = [[0.0, -0.04], [0.155, -0.03], [0.165, 0.06], [0.155, 0.2], [0.18, 0.36], [0.195, 0.44], [0.17, 0.5], [0.09, 0.545], [0.05, 0.56]];
  add(up, new T.LatheGeometry(prof.map(p => new T.Vector2(...p)), 32), cloth).scale.set(1.12, 1, 0.72);
  add(up, new T.TorusGeometry(0.068, 0.02, 10, 24), std('#f1f0ec', 0.9), 0, 0.548, 0.005).rotation.x = Math.PI / 2;
  const hd = head(hair, skin, Math.round(Math.abs(x * 31)) + 3);
  hd.position.set(0, 0.6, 0.01);
  hd.rotation.x = 0.35;
  up.add(hd);

  const arm = (s, elbow, hand) => {
    add(up, tube([[s * 0.19, 0.46, 0], [s * 0.245, 0.36, 0.01], elbow, hand], 0.052, 24, 12), cloth);
    add(up, ball(0.05, 14), cloth, s * 0.185, 0.455, 0);
    add(up, ball(0.042, 14), skin, ...hand).scale.set(0.9, 0.7, 1.25);
  };
  if (work) { arm(-1, [-0.34, 0.24, 0.26], [-0.23, 0.46, 0.62]); arm(1, [0.28, 0.15, 0.1], [0.17, 0.14, 0.4]); }
  else { arm(-1, [-0.25, 0.14, 0.06], [-0.1, 0.12, 0.28]); arm(1, [0.25, 0.14, 0.06], [0.1, 0.14, 0.29]); }

  [-1, 1].forEach(s => {
    if (seat) {
      add(g, tube([[s * 0.09, hip, 0], [s * 0.11, hip + 0.01, 0.25], [s * 0.11, hip - 0.01, 0.44], [s * 0.11, hip - 0.12, 0.47], [s * 0.11, 0.1, 0.45]], 0.07, 26, 12), pants);
      add(g, ball(0.07, 14), shoe, s * 0.11, 0.05, 0.5).scale.set(0.75, 0.7, 1.5);
    } else add(g, cyl(0.085, 0.07, hip, 16), pants, s * 0.09, hip / 2, 0);
  });
  if (seat) add(g, ball(0.16, 20), pants, 0, hip - 0.01, 0.02).scale.set(1.1, 0.6, 1);
  parent.add(g);
  return { body: up, head: hd, tilt: 0.35 };
}
