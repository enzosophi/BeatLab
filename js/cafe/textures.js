// Texturas do café, todas desenhadas em canvas na hora (nenhuma imagem baixada):
// concreto, mármore, granito do piso, sombra de contato e sulcos do vinil.
import { T } from './three.js';

// Ruído suave que se repete a cada `n` células (0 a 1).
function noise(n, seed) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const g = Float32Array.from({ length: n * n }, rnd);
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const at = (a, b) => g[((b % n + n) % n) * n + ((a % n + n) % n)];
    return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
  };
}

function fbm(n, oct) {
  let t = 0, amp = 0.5;
  const f = [];
  for (let o = 0; o < oct; o++) { f.push([n, amp, 2 ** o]); t += amp; amp /= 2; }
  return (x, y) => f.reduce((sum, [fn, a, k]) => sum + fn(x * k, y * k) * a, 0) / t;
}

function canvas(w, h, pixel) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (pixel) {
    const img = g.createImageData(w, h), d = img.data;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
      const p = pixel(x / w, y / h);
      d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }
  return c;
}

export function tex(c, color = true, rx = 1, ry = 1) {
  const t = new T.CanvasTexture(c);
  if (color) t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.MirroredRepeatWrapping; // espelhar evita emenda visível
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Concreto do balcão: liso e azulado embaixo, áspero e furadinho em faixas no meio, com a linha da fôrma.
export function concrete() {
  const n = fbm(noise(64, 7), 4), W = 1536, H = 384, height = new Uint8Array(W * H);
  let at = 0;
  const col = canvas(W, H, (u, v) => {
    const edge = 0.63 + 0.1 * (n(u * 14, 3) - 0.5) * 2, rough = v < edge ? 1 : 0;
    const a = n(u * 22, v * 5.5), band = smooth(0.4, 0.62, n(u * 9, v * 5 + 7));
    const pits = smooth(0.57, 0.7, n(u * 150 + 5, v * 52)) * band * rough * 0.75 + smooth(0.62, 0.74, n(u * 46, v * 26 + 3)) * band * rough * 0.5;
    const seam = Math.exp(-(((v - edge) / 0.014) ** 2)) * smooth(0.42, 0.62, n(u * 46, 9)) * 0.55;
    const boards = [0.2, 0.4, 0.6, 0.8].some(b => Math.abs(u - b) < 0.0009) ? 0.16 : 0;
    const dark = Math.min(0.85, pits + seam + boards), grain = Math.random() - 0.5;
    height[at++] = Math.max(0, Math.min(255, 180 - dark * 150 + (a - 0.5) * 50 + grain * 14));
    const k = (152 + (a - 0.5) * 44 + (rough ? 10 : -8) + grain * 14) * (1 - dark * 0.5);
    return [k, k * 1.006, k * 1.02];
  });
  at = 0;
  const bump = canvas(W, H, () => { const k = height[at++]; return [k, k, k]; });
  return { map: tex(col), bumpMap: tex(bump, false) };
}

// Mármore branco com veios cinza na diagonal.
export function marble() {
  const n = fbm(noise(64, 99), 5);
  return tex(canvas(1024, 512, (x, v) => {
    const u = x * 1.8, w = n(u * 4, v * 4) * 2.2, q = u * 3.1 + v * 3 + w;
    const vein = Math.pow(1 - Math.abs(Math.sin(q * 2.3)), 14) * (0.3 + n(u * 6 + 4, v * 6)) + Math.pow(1 - Math.abs(Math.sin(q * 5.1 + 1)), 22) * 0.35;
    const k = 226 + (n(u * 9, v * 9) - 0.5) * 22 - Math.min(1, vein) * 92;
    return [k, k * 0.995, k * 0.985];
  }));
}

// Placas de granito escuro com junta clara.
export function tiles(rx, ry) {
  const m = noise(256, 5), n = fbm(noise(64, 55), 3), S = 512;
  const c = canvas(S, S, (u, v) => {
    const speck = (m(u * 250, v * 250) - 0.5) * 34, big = (n(u * 4, v * 4) - 0.5) * 14;
    const tint = ((u < 0.5) !== (v < 0.5) ? 3 : -3), k = 112 + speck + big + tint;
    return [k, k, k * 1.02];
  });
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(176,176,176,.75)';
  [0, S / 2].forEach(p => { g.fillRect(p, 0, 2, S); g.fillRect(0, p, S, 2); });
  const t = tex(c, true, rx, ry);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}

// Reboco da parede: quase liso, só para a luz não ficar chapada.
export function plaster() {
  const n = fbm(noise(64, 12), 4);
  return tex(canvas(256, 256, (u, v) => { const k = 236 + (n(u * 8, v * 8) - 0.5) * 9; return [k, k, k * 0.992]; }), true, 2, 2);
}

// Sombra de contato: escurece o chão debaixo dos objetos (a "oclusão" que falta sem ray tracing).
export function blob() {
  const c = canvas(128, 128), g = c.getContext('2d');
  g.filter = 'blur(12px)';
  g.fillStyle = '#000';
  g.fillRect(26, 26, 76, 76);
  return new T.CanvasTexture(c);
}

// Disco visto de cima: sulcos, brilho em leque e o selo com o nome do gênero.
export function vinyl(label, ring, ink, name) {
  const S = 512, c = canvas(S, S), g = c.getContext('2d'), R = S / 2;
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
