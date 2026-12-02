// Texturas do café, todas desenhadas na hora (nenhuma imagem baixada). Cada uma devolve os mapas de um
// material: cor (map), relevo (normalMap) e aspereza (roughnessMap, que decide onde a luz brilha).
import { T } from './three.js';
import { field, smooth, paint, tex, grayMap, normalMap, rescale } from './noise.js';

// Cada textura é desenhada uma vez; quem pede de novo ganha uma cópia com outra repetição.
function once(make) {
  let made;
  return (rx = 1, ry = 1) => rescale((made ||= make()), rx, ry);
}

// Concreto do balcão, como a amostra: cinza quente, areia fina, furinhos de ar, pedrinhas e trincas finas.
// A textura cobre 1,5 m × 1,5 m (1 pixel ≈ 1 mm) e é aplicada em metros, então não estica em nenhuma face.
export const CONCRETE_SIZE = 1.5;
export const concrete = once(() => {
  const S = 1536, N = S * S, mott = field(S, S, 7, 7, 4, 3), cloud = field(S, S, 24, 24, 3, 5), sand = field(S, S, 380, 380, 1, 7);
  // Furinhos, pedrinhas e trincas: desenhados com o pincel do canvas (rápido) e lidos de volta.
  const fx = paint(S, S), g = fx.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  let s = 12345;
  const r = (a = 1, b) => { s = (s * 16807) % 2147483647; const v = s / 2147483647; return b === undefined ? v * a : a + v * (b - a); };
  const wrapDraw = (x, y, rad, fn) => [-S, 0, S].forEach(ox => [-S, 0, S].forEach(oy => { if (x + ox > -rad && x + ox < S + rad && y + oy > -rad && y + oy < S + rad) fn(x + ox, y + oy); }));
  // Trincas finas: linhas tortas e curtas, mais escuras (canal vermelho = fundo).
  g.lineCap = 'round';
  for (let k = 0; k < 6; k++) {
    let x = r(S), y = r(S), a = r(6.28);
    const n = r(25, 70) | 0;
    for (let i = 0; i < n; i++) {
      const nx = x + Math.cos(a) * 9, ny = y + Math.sin(a) * 9;
      g.strokeStyle = `rgb(${r(92, 112) | 0},128,128)`; g.lineWidth = r(0.5, 1.1);
      wrapDraw(x, y, 12, (X, Y) => { g.beginPath(); g.moveTo(X, Y); g.lineTo(X + nx - x, Y + ny - y); g.stroke(); });
      x = nx; y = ny; a += r(-0.7, 0.7);
      if (r() < 0.06) { const b = a + r(-1.4, 1.4); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * r(15, 40), y + Math.sin(b) * r(15, 40)); g.stroke(); }
    }
  }
  // Furinhos de ar: fundo escuro com borda um pouco levantada.
  // Formas tortas: elipses giradas, às vezes duas grudadas, e quase sempre bem pequenas.
  for (let k = 0; k < 5200; k++) {
    const x = r(S), y = r(S), q = r(), rad = q < 0.75 ? r(0.5, 1.4) : q < 0.97 ? r(1.4, 2.8) : r(3, 5.5), rot = r(3), sq = r(0.45, 1);
    const blob = (X, Y, a, b) => { g.beginPath(); g.ellipse(X, Y, a, b, rot, 0, 7); g.fill(); };
    wrapDraw(x, y, rad + 3, (X, Y) => {
      g.fillStyle = 'rgb(142,128,128)'; blob(X, Y, rad + 1, rad * sq + 1);
      g.fillStyle = `rgb(${r(15, 60) | 0},128,128)`; blob(X, Y, rad, rad * sq);
      if (rad > 1.4 && r() < 0.4) blob(X + Math.cos(rot) * rad, Y + Math.sin(rot) * rad, rad * 0.6, rad * sq * 0.6);
    });
  }
  // Pedrinhas do agregado (canal verde = cor: escura, clara ou rosada; azul = quanto aparece).
  for (let k = 0; k < 3600; k++) {
    const x = r(S), y = r(S), rad = r() < 0.85 ? r(0.7, 2) : r(2, 4.5), tone = [40, 128, 200, 230][r(4) | 0];
    wrapDraw(x, y, rad, (X, Y) => { g.fillStyle = `rgb(150,${tone},${r(150, 255) | 0})`; g.beginPath(); g.ellipse(X, Y, rad, rad * r(0.5, 1), r(3), 0, 7); g.fill(); });
  }
  const px = g.getImageData(0, 0, S, S).data, ht = new Float32Array(N), ro = new Float32Array(N);
  const map = tex(paint(S, S, (i, x, y, c) => {
    const R = px[i * 4], G = px[i * 4 + 1], B = px[i * 4 + 2], hole = Math.max(0, (128 - R) / 118), rim = Math.max(0, (R - 128) / 22);
    const stone = B > 128 ? (B - 128) / 127 : 0, grain = (sand[i] - 0.5) + (Math.random() - 0.5) * 0.7;
    ht[i] = 0.55 + (mott[i] - 0.5) * 0.25 + (cloud[i] - 0.5) * 0.15 + grain * 0.12 - hole * 0.5 + rim * 0.05 + stone * 0.06;
    ro[i] = 0.8 + (cloud[i] - 0.5) * 0.16 + hole * 0.15 - stone * 0.15;
    let k = 176 + (mott[i] - 0.5) * 40 + (cloud[i] - 0.5) * 18 + grain * 17 - hole * 70;
    let cr = k * 1.02, cg = k, cb = k * 0.955; // cinza quente
    if (stone) {
      const t = G < 90 ? [96, 94, 92] : G < 170 ? [150, 146, 140] : G < 215 ? [222, 218, 210] : [196, 160, 150];
      cr += (t[0] - cr) * stone * 0.7; cg += (t[1] - cg) * stone * 0.7; cb += (t[2] - cb) * stone * 0.7;
    }
    c[0] = cr; c[1] = cg; c[2] = cb;
  }));
  return { map, normalMap: normalMap(ht, S, S, 4.5), roughnessMap: grayMap(ro, S, S) };
});

// Piso: placas de granito, cada uma com seu tom e seu polimento, e junta rebaixada.
export function granite(rx, ry) {
  const S = 1024, n = 3, P = S / n, N = S * S, sp = field(S, S, 340, 340, 1, 2), mica = field(S, S, 128, 128, 2, 4), big = field(S, S, 5, 5, 3, 6);
  const tone = [0.1, -0.35, 0.3, -0.15, 0.4, -0.4, 0.25, -0.05, 0.15];
  const ht = new Float32Array(N), ro = new Float32Array(N);
  const map = tex(paint(S, S, (i, x, y, c) => {
    const tx = Math.floor(x / P), ty = Math.floor(y / P), dx = Math.min(x % P, P - (x % P)), dy = Math.min(y % P, P - (y % P)), d = Math.min(dx, dy);
    const joint = 1 - smooth(0.8, 2.2, d), t = tone[ty * n + tx], grain = Math.random() - 0.5;
    const speck = (sp[i] - 0.5) * 56 + (mica[i] > 0.7 ? 16 : 0) - (mica[i] < 0.3 ? 14 : 0);
    ht[i] = 0.7 - joint * 0.5 + grain * 0.02;
    ro[i] = Math.min(1, 0.44 + t * 0.1 + (big[i] - 0.5) * 0.18 + joint * 0.4 + grain * 0.06);
    const k = (94 + t * 13 + (big[i] - 0.5) * 6 + speck * 0.75 + grain * 12) * (1 - joint) + 158 * joint;
    c[0] = k; c[1] = k; c[2] = k * 1.025;
  }), { rx, ry });
  return { map, normalMap: normalMap(ht, S, S, 1.6, { rx, ry }), roughnessMap: grayMap(ro, S, S, { rx, ry }) };
}

// Detalhe do granito: grãos nítidos (preto, cinza, branco e brilho de mica), um pixel ≈ 1 mm.
// Vai por cima do piso, repetido, para a pedra não ficar borrada de perto.
export function graniteDetail() {
  const S = 512, ht = new Float32Array(S * S), ro = new Float32Array(S * S), cl = field(S, S, 64, 64, 1, 8);
  const map = tex(paint(S, S, (i, x, y, c) => {
    const q = Math.random(), clump = cl[i];
    const v = clump > 0.62 && q < 0.5 ? 0.25 : q < 0.13 ? 0.35 : q > 0.93 ? 1.75 : q > 0.82 ? 1.35 : 0.9 + (q - 0.5) * 0.3;
    ht[i] = v * 0.5;
    ro[i] = q > 0.95 ? 0.15 : 0.5;
    c[0] = c[1] = c[2] = Math.min(255, v * 140);
  }), { color: false });
  return { map, normalMap: normalMap(ht, S, S, 0.6), roughnessMap: grayMap(ro, S, S) };
}

// Mármore: veios finos e grossos na diagonal, polido.
export function marble() {
  const w = 1024, h = 512, a = field(w, h, 5, 3, 5, 31), b = field(w, h, 9, 5, 4, 33), soft = field(w, h, 4, 2, 3, 35), mask = field(w, h, 6, 4, 2, 37);
  const map = tex(paint(w, h, (i, x, y, c) => {
    const q = (x / w) * 11 + (y / h) * 7 + a[i] * 3.4, q2 = (x / w) * 21 + (y / h) * 11 + b[i] * 4.2;
    const thick = Math.pow(1 - Math.abs(Math.sin(q)), 16) * smooth(0.38, 0.62, mask[i]), thin = Math.pow(1 - Math.abs(Math.sin(q2)), 34) * 0.5, haze = smooth(0.5, 0.75, soft[i]) * 0.12;
    const k = 228 + (b[i] - 0.5) * 14 - Math.min(1, thick + thin + haze) * 104;
    c[0] = k + thick * 8; c[1] = k; c[2] = k * 0.985;
  }));
  return { map };
}

// Reboco: quase liso, com as marcas da desempenadeira no relevo.
export const plaster = once(() => {
  const S = 512, a = field(S, S, 8, 8, 4, 41), b = field(S, S, 40, 12, 3, 43), ht = new Float32Array(S * S);
  const map = tex(paint(S, S, (i, x, y, c) => {
    ht[i] = a[i] * 0.5 + b[i] * 0.35 + Math.random() * 0.03;
    const k = 233 + (a[i] - 0.5) * 12 + (Math.random() - 0.5) * 3;
    c[0] = k; c[1] = k; c[2] = k * 0.99;
  }));
  return { map, normalMap: normalMap(ht, S, S, 2.4) };
});

// Madeira: fibras no comprimento, com anéis e poros. Clara, para tingir com a cor do material.
export const wood = once(() => {
  const w = 512, h = 512, fiber = field(w, h, 3, 110, 2, 51), ring = field(w, h, 2, 9, 3, 53), pore = field(w, h, 14, 230, 1, 55), ht = new Float32Array(w * h), ro = new Float32Array(w * h);
  const map = tex(paint(w, h, (i, x, y, c) => {
    const r = 0.5 + 0.5 * Math.sin(ring[i] * 26), p = pore[i] > 0.74 ? 1 : 0, t = 0.8 + r * 0.1 + (fiber[i] - 0.5) * 0.34 - p * 0.1;
    ht[i] = 0.5 + (fiber[i] - 0.5) * 0.5 - p * 0.35;
    ro[i] = 0.55 + p * 0.25 - r * 0.12;
    c[0] = 255 * t; c[1] = 242 * t * (0.96 + r * 0.04); c[2] = 224 * t * (0.92 + r * 0.06);
  }));
  return { map, normalMap: normalMap(ht, w, h, 1.4), roughnessMap: grayMap(ro, w, h) };
});

// Carvalho claro de veio reto, como a amostra: fibras finíssimas e retas, tom de mel com faixas suaves, acetinado.
// As fibras correm na horizontal da imagem (ao longo de u).
export const oak = once(() => {
  const S = 1024, N = S * S, fine = field(S, S, 2, 420, 2, 131), mid = field(S, S, 3, 70, 3, 133), tone = field(S, S, 3, 6, 3, 135), ht = new Float32Array(N), ro = new Float32Array(N);
  const map = tex(paint(S, S, (i, x, y, c) => {
    const k = 0.9 + (mid[i] - 0.5) * 0.2 + (fine[i] - 0.5) * 0.16 + (tone[i] - 0.5) * 0.12 + (Math.random() - 0.5) * 0.03;
    ht[i] = fine[i] * 0.6 + mid[i] * 0.4;
    ro[i] = 0.4 + (fine[i] - 0.5) * 0.12 + (1 - tone[i]) * 0.06;
    c[0] = 196 * k; c[1] = 152 * k; c[2] = 106 * k;
  }));
  return { map, normalMap: normalMap(ht, S, S, 1.2), roughnessMap: grayMap(ro, S, S) };
});

// Concreto liso (polido), como a amostra: cinza neutro com manchas suaves, marcas leves da desempenadeira
// e um brilho fosco que varia. Um quadro cobre uns 2 m.
export const smoothConcrete = once(() => {
  const S = 1024, N = S * S, cloud = field(S, S, 4, 4, 5, 141), blot = field(S, S, 10, 10, 3, 143), swirl = field(S, S, 16, 5, 3, 145), ht = new Float32Array(N), ro = new Float32Array(N);
  const map = tex(paint(S, S, (i, x, y, c) => {
    const trowel = smooth(0.4, 0.5, swirl[i]) * (1 - smooth(0.5, 0.62, swirl[i])); // marcas largas e bem suaves
    const k = 182 + (cloud[i] - 0.5) * 30 + (blot[i] - 0.5) * 12 - trowel * 4 + (Math.random() - 0.5) * 4;
    ht[i] = cloud[i] * 0.3 + blot[i] * 0.2 + trowel * 0.05;
    ro[i] = 0.38 + (blot[i] - 0.5) * 0.3 + (cloud[i] - 0.5) * 0.1;
    c[0] = k; c[1] = k * 0.995; c[2] = k * 0.99;
  }));
  return { map, normalMap: normalMap(ht, S, S, 0.8), roughnessMap: grayMap(ro, S, S) };
});

// Metal escovado: riscos na vertical que espalham o brilho.
export const brushed = once(() => {
  const w = 512, h = 256, a = field(w, h, 170, 2, 2, 61), b = field(w, h, 9, 4, 2, 63), ro = a.map((v, i) => 0.24 + (v - 0.5) * 0.42 + (b[i] - 0.5) * 0.12);
  return { roughnessMap: grayMap(ro, w, h), normalMap: normalMap(a, w, h, 0.5) };
});

// Tecido do tapete: trama cruzada.
export const weave = once(() => {
  const S = 128, ht = new Float32Array(S * S);
  const map = tex(paint(S, S, (i, x, y, c) => {
    const over = ((x >> 3) + (y >> 3)) % 2, u = Math.sin(((x % 8) / 8) * Math.PI), v = Math.sin(((y % 8) / 8) * Math.PI);
    ht[i] = over ? u * 0.8 + v * 0.2 : v * 0.8 + u * 0.2;
    const k = 120 + ht[i] * 90 + (Math.random() - 0.5) * 40;
    c[0] = k; c[1] = k * 0.97; c[2] = k * 0.93;
  }));
  return { map, normalMap: normalMap(ht, S, S, 2) };
});

// Plástico texturizado dos aparelhos: pontinhos no relevo.
export const speckle = once(() => {
  const S = 256, a = field(S, S, 90, 90, 1, 71);
  return { normalMap: normalMap(a, S, S, 0.7) };
});

// Folha: nervura central, nervuras laterais e variação de verde.
export function leaf() {
  const w = 128, h = 256, n = field(w, h, 5, 9, 3, 81), ht = new Float32Array(w * h);
  const map = tex(paint(w, h, (i, x, y, c) => {
    const u = Math.abs(x / w - 0.5) * 2, v = y / h, mid = Math.exp(-((u / 0.05) ** 2)), side = Math.pow(1 - Math.abs(Math.sin((v * 13 - u * 2.2) * Math.PI)), 9) * (1 - u) * 0.6;
    const t = 0.74 + (n[i] - 0.5) * 0.4 + mid * 0.25 + side * 0.14 - u * 0.12;
    ht[i] = 0.5 - mid * 0.4 - side * 0.3 + n[i] * 0.15;
    c[0] = 205 * t; c[1] = 235 * t; c[2] = 175 * t;
  }));
  return { map, normalMap: normalMap(ht, w, h, 2) };
}

// Lombada de capa de disco: duas linhas de título e o desgaste nas pontas.
export function spine() {
  const w = 16, h = 256, n = field(w, h, 2, 24, 3, 91);
  return { map: tex(paint(w, h, (i, x, y, c) => {
    const worn = (1 - smooth(0, 0.06, Math.min(y, h - y) / h)) * 0.2, text = (x > 4 && x < 12 && ((y > 26 && y < 96) || (y > 118 && y < 186)) && n[i] > 0.42) ? 0.5 : 0, band = y > 222 && y < 232 ? 0.3 : 0;
    const k = 255 * (1 - text - band * 0.6) * (0.9 + n[i] * 0.14) + worn * 60;
    c[0] = c[1] = c[2] = Math.min(255, k);
  }), { wrap: T.ClampToEdgeWrapping }) };
}

// O que se vê pela fachada: céu claro, prédios e copas fora de foco.
export function outside() {
  const w = 512, h = 256, c = paint(w, h), g = c.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#b9d0e2'); sky.addColorStop(0.55, '#e6edf0'); sky.addColorStop(1, '#c9cdc6');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.filter = 'blur(6px)';
  let s = 48271;
  const rnd = (a, b) => { s = (s * 16807) % 2147483647; return a + (s / 2147483647) * (b - a); };
  for (let x = -20; x < w; x += rnd(34, 70)) { const k = rnd(165, 205); g.fillStyle = `rgb(${k},${k + 4},${k + 8})`; g.fillRect(x, rnd(60, 130), rnd(40, 80), h); }
  for (let i = 0; i < 46; i++) { g.fillStyle = `hsla(${rnd(85, 120)},${rnd(9, 17)}%,${rnd(46, 62)}%,.6)`; g.beginPath(); g.arc(rnd(0, w), rnd(196, 236), rnd(8, 22), 0, 7); g.fill(); }
  g.fillStyle = '#a9a9a5'; g.fillRect(0, 232, w, 30);
  return tex(c);
}

// Sombra de contato: escurece o chão debaixo dos objetos (a "oclusão" que falta sem ray tracing).
export function blob() {
  const c = paint(128, 128), g = c.getContext('2d');
  g.filter = 'blur(12px)';
  g.fillStyle = '#000';
  g.fillRect(26, 26, 76, 76);
  return new T.CanvasTexture(c);
}

// Disco visto de cima: sulcos, brilho em leque e o selo com o nome do gênero.
export function vinyl(label, ring, ink, name) {
  const S = 512, c = paint(S, S), g = c.getContext('2d'), R = S / 2;
  g.fillStyle = '#0d0d0f'; g.fillRect(0, 0, S, S);
  for (let r = R * 0.36; r < R * 0.97; r += 2.5) {
    g.strokeStyle = `rgba(255,255,255,${0.025 + 0.06 * (Math.sin(r * 0.7) > 0.55)})`;
    g.beginPath(); g.arc(R, R, r, 0, 7); g.stroke();
  }
  const fan = g.createConicGradient(0.5, R, R);
  [[0, 0], [0.1, 0.2], [0.2, 0], [0.5, 0], [0.6, 0.17], [0.7, 0], [1, 0]].forEach(([p, a]) => fan.addColorStop(p, `rgba(255,255,255,${a})`));
  g.fillStyle = fan; g.fillRect(0, 0, S, S);
  const disc = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(R, R, r, 0, 7); g.fill(); };
  disc(R * 0.36, ring); disc(R * 0.33, label);
  g.fillStyle = ink; g.textAlign = 'center';
  g.font = '800 30px Anybody, sans-serif';
  g.fillText(name, R, R - 34, R * 0.56);
  disc(6, '#111');
  return tex(c);
}
