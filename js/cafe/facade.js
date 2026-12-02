// Fachada de vidro como a do café de Kyoto: vidro do chão ao teto, montantes prateados finos e fundos,
// poucas travessas, um rodapé de metal rente ao chão, porta de vidro com moldura prateada e a rua lá fora.
import { T, std, add, box, cyl, random } from './three.js';
import { paint, tex } from './noise.js';

const H = 6.95; // altura do vidro (o forro está em 7 m)

// A rua vista de dentro, desenhada uma vez por fachada: calçada, asfalto com faixa de pedestres,
// prédios com janelas e letreiros, um ônibus de vez em quando. Um pouco desfocada, como atrás de vidro.
function street(seed, w = 2048, h = 768) {
  const c = paint(w, h), g = c.getContext('2d'), rnd = random(seed), H0 = h * 0.8; // H0: onde a rua encontra os prédios
  const sky = g.createLinearGradient(0, 0, 0, H0);
  sky.addColorStop(0, '#c8d8e6'); sky.addColorStop(1, '#eef1f2');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  // Prédios: altura, tom e grade de janelas variados.
  for (let x = -20; x < w;) {
    const bw = rnd(110, 260), top = rnd(h * 0.05, h * 0.45), k = rnd(165, 225) | 0, tint = rnd(-8, 8);
    g.fillStyle = `rgb(${k + tint},${k},${k - tint})`; g.fillRect(x, top, bw, H0 - top);
    g.fillStyle = `rgb(${k - 25},${k - 22},${k - 18})`; g.fillRect(x, top, 3, H0 - top);
    const fw = rnd(14, 26), fh = rnd(16, 28), gx = rnd(6, 12), gy = rnd(10, 16);
    for (let y = top + 14; y < H0 - 60; y += fh + gy) for (let wx = x + 10; wx < x + bw - fw - 6; wx += fw + gx) {
      const lit = rnd() < 0.15;
      const v = 95 + rnd(45) | 0; // vidro refletindo o céu, quase sem cor
      g.fillStyle = lit ? 'rgba(255,236,190,.55)' : `rgba(${v},${v + 8},${v + 16},.5)`;
      g.fillRect(wx, y, fw, fh);
    }
    if (rnd() < 0.5) { // letreiro vertical
      g.fillStyle = ['#c9412b', '#1f4e8c', '#f2c230', '#2b2b2b'][rnd(4) | 0];
      g.fillRect(x + bw - 26, top + rnd(30, 120), 16, rnd(60, 140));
    }
    // Térreo: loja com vitrine.
    g.fillStyle = `rgb(${k - 60},${k - 58},${k - 52})`; g.fillRect(x + 4, H0 - 56, bw - 8, 52);
    g.fillStyle = 'rgba(255,240,215,.35)'; g.fillRect(x + 10, H0 - 50, bw - 20, 36);
    x += bw + rnd(0, 6);
  }
  // Árvores de rua.
  for (let i = 0; i < 9; i++) {
    const x = rnd(w), y = H0 - rnd(10, 30), r = rnd(26, 46);
    g.fillStyle = '#5a4a3c'; g.fillRect(x - 3, y, 6, 40);
    g.fillStyle = `hsl(${rnd(95, 120)},${rnd(12, 22)}%,${rnd(30, 40)}%)`; g.beginPath(); g.arc(x, y - r * 0.4, r, 0, 7); g.fill();
  }
  // Rua: calçada do outro lado, asfalto com faixas e faixa de pedestres, calçada deste lado (perto, embaixo).
  const lane = (y0, y1, col) => { g.fillStyle = col; g.fillRect(0, h * y0, w, h * (y1 - y0)); };
  lane(0.8, 0.83, '#aaa8a2'); lane(0.83, 0.93, '#5d5f61'); lane(0.93, 1, '#a3a19b');
  g.fillStyle = '#e9e9e4';
  for (let x = 0; x < w; x += 90) g.fillRect(x, h * 0.877, 46, 3);
  const cx = rnd(w * 0.2, w * 0.8);
  for (let i = 0; i < 9; i++) g.fillRect(cx + i * 22, h * 0.835, 12, h * 0.09);
  g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1;
  for (let x = 0; x < w; x += 24) { g.beginPath(); g.moveTo(x, h * 0.93); g.lineTo(x, h); g.stroke(); }
  if (rnd() < 0.7) { // ônibus verde-claro parado do outro lado
    const bx = rnd(w * 0.1, w * 0.7);
    g.fillStyle = '#a9c4ad'; g.fillRect(bx, h * 0.77, 300, h * 0.11);
    g.fillStyle = '#2e3b40'; g.fillRect(bx + 10, h * 0.785, 280, h * 0.035);
    g.fillStyle = '#222'; [40, 250].forEach(o => { g.beginPath(); g.arc(bx + o, h * 0.88, 13, 0, 7); g.fill(); });
  }
  // Desfoque leve: a rua fica fora de foco atrás do vidro.
  const b = paint(w, h), q = b.getContext('2d');
  q.filter = 'blur(2.2px) saturate(.75)';
  q.drawImage(c, 0, 0);
  return tex(b, { wrap: T.ClampToEdgeWrapping });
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
