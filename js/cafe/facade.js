// Fachada de vidro como a do café de Kyoto: vidro do chão ao teto, montantes prateados finos e fundos,
// poucas travessas, um rodapé de metal rente ao chão, porta de vidro com moldura prateada e a rua lá fora.
import { T, std, add, box, cyl, random } from './three.js';
import { paint, tex } from './noise.js';

const H = 6.95; // altura do vidro (o forro está em 7 m)

// Lá fora, por enquanto, só a claridade do dia: céu estourado, uma faixa de verde bem fora de foco e a calçada.
// (A rua desenhada saiu; o vidro mostra luz, como numa foto de interior.)
function street(seed, w = 1024, h = 384) {
  const c = paint(w, h), g = c.getContext('2d'), rnd = random(seed), H0 = h * 0.8;
  const sky = g.createLinearGradient(0, 0, 0, H0);
  sky.addColorStop(0, '#dfe5e9'); sky.addColorStop(1, '#f1f2f0');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.filter = 'blur(14px)';
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `hsla(${rnd(80, 110)},${rnd(6, 12)}%,${rnd(62, 74)}%,.55)`;
    g.beginPath(); g.arc(rnd(w), H0 - rnd(10, 60), rnd(30, 70), 0, 7); g.fill();
  }
  g.filter = 'none';
  g.fillStyle = '#c9c8c2'; g.fillRect(0, H0, w, h - H0);
  return tex(c, { wrap: T.ClampToEdgeWrapping });
}

// Uma fachada reta de `len` metros. O grupo fica no começo dela; o vidro passa em z = 0 do grupo,
// com o lado de dentro em -z. `doors` = onde ficam as portas, em metros a partir do começo.
export function facade(g, { at, turn = 0, len, doors = [], seed = 1 }) {
  const f = new T.Group();
  f.position.set(...at);
  f.rotation.y = turn;
  g.add(f);
  const silver = std('#b3b7bb', 0.32, 0.85), dark = std('#3d4043', 0.5, 0.6);
  const glass = std('#d6e2e6', 0.03, 0, { transparent: true, opacity: 0.1, envMapIntensity: 1.4, depthWrite: false });

  // A rua, 6 m para fora (a distância dá profundidade quando a câmera se mexe), e a calçada até lá.
  const view = new T.MeshBasicMaterial({ map: street(seed), color: new T.Color(1.12, 1.12, 1.12) });
  const W = len + 14, out = add(f, new T.PlaneGeometry(W, 9.5), view, len / 2, 4.15, 6, false);
  out.rotation.y = Math.PI;
  const walk = add(f, new T.PlaneGeometry(W, 6), std('#9a9893', 0.9), len / 2, -0.01, 3, false);
  walk.rotation.x = -Math.PI / 2;

  // Vidro inteiro, rodapé de metal e as duas travessas (baixa e alta).
  add(f, box(len, H, 0.012), glass, len / 2, H / 2, 0, false);
  add(f, box(len, 0.09, 0.14), dark, len / 2, 0.045, 0);
  add(f, box(len, 0.07, 0.08), silver, len / 2, 2.75, 0, false);
  add(f, box(len, 0.12, 0.2), silver, len / 2, H - 0.06, 0);

  // Montantes a cada 1,25 m: perfis estreitos e fundos, para dentro. Pulam o vão das portas.
  const DW = 1.9, DH = 2.7, inDoor = x => doors.some(d => Math.abs(x - d) < DW / 2 + 0.05);
  for (let x = 0; x <= len + 0.01; x += 1.25) if (!inDoor(x)) add(f, box(0.045, H, 0.22), silver, x, H / 2, -0.1);

  doors.forEach(d => {
    [-1, 1].forEach(s => add(f, box(0.08, H, 0.24), silver, d + s * (DW / 2 + 0.04), H / 2, -0.1));
    add(f, box(DW + 0.16, 0.1, 0.24), silver, d, DH + 0.05, -0.1);
    // Duas folhas de vidro com moldura fina e puxadores verticais longos.
    [-1, 1].forEach(s => {
      const leaf = new T.Group(), w = DW / 2 - 0.01;
      leaf.position.set(d + s * DW / 4, 0, -0.03);
      f.add(leaf);
      add(leaf, box(w, 0.1, 0.05), silver, 0, 0.05, 0);
      add(leaf, box(w, 0.05, 0.05), silver, 0, DH - 0.025, 0);
      [-1, 1].forEach(e => add(leaf, box(0.04, DH, 0.05), silver, e * (w / 2 - 0.02), DH / 2, 0));
      add(leaf, box(w - 0.08, DH - 0.15, 0.01), glass, 0, DH / 2 + 0.025, 0, false);
      const hx = -s * (w / 2 - 0.12), metal = std('#d4d6d8', 0.2, 0.95);
      [-1, 1].forEach(side => {
        add(leaf, cyl(0.015, 0.015, 1.1, 12), metal, hx, 1.1, side * 0.08);
        [0.6, 1.6].forEach(y => (add(leaf, cyl(0.009, 0.009, 0.08, 8), metal, hx, y, side * 0.045).rotation.x = Math.PI / 2));
      });
    });
    // Tapete de entrada embutido no piso.
    const mat = add(f, new T.PlaneGeometry(DW + 0.2, 1.1), std('#55524e', 1), d, 0.004, -0.75, false);
    mat.rotation.x = -Math.PI / 2;
  });
  return f;
}
