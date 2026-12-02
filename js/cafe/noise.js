// Ruído e mapas: a base das texturas do café. Tudo em arrays simples, para gerar rápido.
import { T } from './three.js';

// Ruído suave em várias oitavas, de 0 a 1, que se repete nas bordas. nx × ny = tamanho das manchas maiores.
export function field(w, h, nx, ny, oct = 3, seed = 1) {
  const out = new Float32Array(w * h);
  let s = seed * 7919 + 13, amp = 0.5, total = 0;
  for (let o = 0; o < oct; o++, amp /= 2) {
    const cx = nx << o, cy = ny << o, g = new Float32Array(cx * cy);
    for (let i = 0; i < g.length; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; }
    const x0 = new Int32Array(w), x1 = new Int32Array(w), fx = new Float32Array(w);
    for (let x = 0; x < w; x++) {
      const p = (x / w) * cx, i = Math.floor(p), f = p - i;
      x0[x] = i % cx; x1[x] = (i + 1) % cx; fx[x] = f * f * (3 - 2 * f);
    }
    for (let y = 0, at = 0; y < h; y++) {
      const p = (y / h) * cy, i = Math.floor(p), f = p - i, v = f * f * (3 - 2 * f), r0 = (i % cy) * cx, r1 = ((i + 1) % cy) * cx;
      for (let x = 0; x < w; x++, at++) {
        const u = fx[x], a = g[r0 + x0[x]], b = g[r1 + x0[x]];
        const top = a + (g[r0 + x1[x]] - a) * u, bot = b + (g[r1 + x1[x]] - b) * u;
        out[at] += (top + (bot - top) * v) * amp;
      }
    }
    total += amp;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

export const smooth = (a, b, x) => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); };

// Desenha um canvas pixel a pixel; `fn(i, x, y, c)` preenche c = [r, g, b].
export function paint(w, h, fn) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  if (!fn) return cv;
  const img = g.createImageData(w, h), d = img.data, c = [0, 0, 0];
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    fn(i, x, y, c);
    d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return cv;
}

export function tex(cv, { color = true, rx = 1, ry = 1, wrap = T.RepeatWrapping } = {}) {
  const t = new T.CanvasTexture(cv);
  if (color) t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = wrap;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}

// Cinza de um array 0..1 (usado como mapa de aspereza).
export const grayMap = (a, w, h, o) => tex(paint(w, h, (i, x, y, c) => { c[0] = c[1] = c[2] = a[i] * 255; }), { color: false, ...o });

// Relevo: transforma alturas (0..1) em mapa de normais.
export function normalMap(a, w, h, k, o) {
  return tex(paint(w, h, (i, x, y, c) => {
    const l = a[x ? i - 1 : i + w - 1], r = a[x < w - 1 ? i + 1 : i - w + 1], u = a[y ? i - w : i + w * (h - 1)], d = a[y < h - 1 ? i + w : x];
    const nx = (l - r) * k, ny = (d - u) * k, n = 127 / Math.sqrt(nx * nx + ny * ny + 1);
    c[0] = 128 + nx * n; c[1] = 128 + ny * n; c[2] = 128 + n;
  }), { color: false, ...o });
}

// Cópia de um conjunto de mapas com outra repetição (a imagem é a mesma).
export function rescale(maps, rx, ry, ox = 0, oy = 0) {
  return Object.fromEntries(Object.entries(maps).map(([k, t]) => {
    if (!t?.isTexture) return [k, t];
    const c = t.clone();
    c.repeat.set(rx, ry);
    c.offset.set(ox, oy);
    c.needsUpdate = true;
    return [k, c];
  }));
}
