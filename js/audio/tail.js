// Cauda esticada de um sample curto: quando a nota de um som de batida dura mais que o arquivo, um pedaço da cauda
// que ainda soa é repetido até o fim da nota, como segurar o "rugido" do bumbo de jumpstyle no FL Studio.
// O pedaço tem um número inteiro de ondas (o período da nota da cauda, achado por autocorrelação), o volume dele é
// aplainado e as emendas se cruzam suavemente, para não estalar nem "tremer". Em sons de ruído (palmas, prato),
// sem período claro, as emendas cruzadas bastam.

const cache = new WeakMap(); // sample → { at: segundos que o buffer cobre, buf }
const MAX = 8;               // segundos de cauda no máximo

const rms = (d, a, b) => { let e = 0; for (let i = a; i < b; i++) e += d[i] * d[i]; return Math.sqrt(e / Math.max(1, b - a)); };

// Período (em amostras) de d[a..b), entre 40 e 400 Hz; 0 quando não há nota clara (ruído).
function periodOf(d, a, b, sr) {
  const lo = Math.floor(sr / 400), hi = Math.min(Math.floor(sr / 40), Math.floor((b - a) / 2));
  let best = 0, bestC = 0;
  for (let p = lo; p <= hi; p++) {
    let c = 0, e1 = 0, e2 = 0;
    for (let i = a; i + p < b; i++) { c += d[i] * d[i + p]; e1 += d[i] * d[i]; e2 += d[i + p] * d[i + p]; }
    const r = c / Math.sqrt(e1 * e2 || 1);
    if (r > bestC) { bestC = r; best = p; }
  }
  return bestC > 0.6 ? best : 0;
}

// Onde repetir: o pedaço da cauda logo antes de ela cair abaixo de 1/4 do pico (ainda cheio, já sem o ataque).
function loopOf(buf, off) {
  const d = buf.getChannelData(0), sr = buf.sampleRate, start = Math.floor(off * sr);
  let peak = 0;
  for (let i = start; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  const win = Math.floor(sr * 0.01);
  let end = d.length - win;
  while (end > start + win && rms(d, end, end + win) < peak * 0.25 * 0.707) end -= win;
  const want = Math.floor(sr * 0.06), b = Math.max(start + want + win, end), a0 = Math.max(start + Math.floor(sr * 0.03), b - want);
  const p = periodOf(d, a0, b, sr);
  const len = p ? Math.max(p, Math.round((b - a0) / p) * p) : b - a0;
  return { a: b - len, b, p };
}

// Nota (MIDI) da cauda de um sample, ou null se ela não tem nota clara. Usada para afinar o bumbo de um pacote
// importado no tom do estilo, como os kits da web (que trazem a nota medida à mão).
export function pitchOf(buf, off = 0) {
  const { p } = loopOf(buf, off);
  return p ? 69 + 12 * Math.log2(buf.sampleRate / p / 440) : null;
}

// Buffer novo: o sample até o fim do pedaço e, depois, o pedaço repetido até cobrir `need` segundos (a partir do off).
function build(buf, off, need) {
  const sr = buf.sampleRate, { a, b } = loopOf(buf, off), L = b - a;
  const total = Math.min(Math.ceil((off + need + 0.15) * sr), Math.ceil((off + MAX) * sr));
  const out = new AudioBuffer({ length: Math.max(total, b), numberOfChannels: buf.numberOfChannels, sampleRate: sr });
  const X = Math.max(8, Math.min(Math.floor(L / 4), Math.floor(sr * 0.006), a)); // emenda cruzada
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c), o = out.getChannelData(c);
    o.set(d.subarray(0, b));
    // O pedaço (com X amostras a mais no começo, para a emenda) com o volume aplainado no nível do fim, para a cauda
    // não subir e descer a cada volta.
    const w = Math.min(Math.floor(L / 3), Math.floor(sr * 0.01)) || 1, r0 = rms(d, a, a + w) || 1e-6, r1 = rms(d, b - w, b) || 1e-6;
    const seg = new Float32Array(L + X);
    for (let j = 0; j < L + X; j++) seg[j] = d[a - X + j] * (r1 / Math.max(1e-6, r0 + (r1 - r0) * ((j - X) / L)));
    // Cópias a cada L amostras (um número inteiro de ondas: ficam em fase), cada uma cruzando as X primeiras
    // amostras com o fim da anterior (potência constante).
    for (let at = b - X; at < o.length; at += L) {
      for (let j = 0; j < L + X && at + j < o.length; j++) {
        if (j < X) { const k = j / X; o[at + j] = o[at + j] * Math.cos(k * Math.PI / 2) + seg[j] * Math.sin(k * Math.PI / 2); }
        else o[at + j] = seg[j];
      }
    }
  }
  return out;
}

// Buffer que soa pelo menos `need` segundos depois do off (o próprio sample, se já der). Fica guardado por sample.
export function longBuffer(smp, need) {
  if (smp.buf.duration - smp.off >= need) return smp.buf;
  const c = cache.get(smp);
  if (c && c.at >= Math.min(need, MAX)) return c.buf;
  const at = Math.min(MAX, Math.max(need, 2)); // guarda folga, para não refazer a cada nota um pouco maior
  const buf = build(smp.buf, smp.off, at);
  cache.set(smp, { at, buf });
  return buf;
}
