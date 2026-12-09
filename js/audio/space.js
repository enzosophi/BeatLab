// Espaço de cada canal do Mixer: delay (eco no tempo da música) e convolução.
//
// Delay:  entrada -> seco ----------------------------------------------┐
//         entrada -> atraso -> tom (abafa cada volta) -> volta (fb) -┘  -> molhado -> saída
// No ping-pong, um segundo atraso manda cada eco para o outro lado: o primeiro sai na esquerda, o segundo na
// direita, e assim por diante. O tempo segue o andamento (e o modo de velocidade), em notas.
//
// Convolução: o som é "multiplicado" por uma resposta de impulso, o som que um aparelho ou um lugar devolve a um
// estalo. As respostas são geradas aqui mesmo (nada é baixado): filtros de aparelho (telefone, rádio, caixa de
// guitarra) e espaços (sala, placa, mola, catedral). Nos filtros, o Mix troca o som limpo pelo filtrado; nos
// espaços, ele soma o ambiente ao som, como um reverb.
import { NOTE_BEATS, beatSec, CONV_FILTERS } from '../state.js';

// ---- delay
export function dlyUnit(ctx) {
  const u = {
    in: ctx.createGain(), dry: ctx.createGain(), out: ctx.createGain(), wet: ctx.createGain(), fb: ctx.createGain(),
    d1: ctx.createDelay(4), d2: ctx.createDelay(4), tone: ctx.createBiquadFilter(), merge: ctx.createChannelMerger(2), ping: null,
  };
  u.tone.type = 'lowpass';
  u.tone.frequency.value = 5200; // cada volta sai um pouco mais escura, como num delay de fita
  u.tone.Q.value = 0.5;
  u.tone.detune.value = 0;
  u.in.connect(u.dry).connect(u.out);
  u.in.connect(u.d1);
  u.wet.connect(u.out);
  return u;
}
function wireDly(u, ping) {
  [u.d1, u.tone, u.fb, u.d2, u.merge].forEach(n => n.disconnect());
  u.d1.connect(u.tone);
  if (ping) {
    u.tone.connect(u.merge, 0, 0);       // eco ímpar: esquerda
    u.tone.connect(u.d2);
    u.d2.connect(u.merge, 0, 1);         // eco par: direita
    u.d2.connect(u.fb).connect(u.d1);
    u.merge.connect(u.wet);
  } else {
    u.tone.connect(u.fb).connect(u.d1);
    u.tone.connect(u.wet);
  }
  u.ping = ping;
}
export const dlyTime = note => Math.min(3.9, NOTE_BEATS[note] * beatSec());
// d = { note, fb, mix, ping }. smooth: desliza os valores (mexendo com o som tocando).
export function dlyParams(ctx, u, d, smooth) {
  const now = ctx.currentTime, put = (p, v) => (smooth ? p.setTargetAtTime(v, now, 0.03) : (p.value = v));
  if (u.ping !== d.ping) wireDly(u, d.ping);
  const t = dlyTime(d.note);
  put(u.d1.delayTime, t);
  put(u.d2.delayTime, t);
  put(u.fb.gain, d.fb);
  put(u.wet.gain, d.mix);
}

// ---- convolução
export function convUnit(ctx) {
  const u = { in: ctx.createGain(), dry: ctx.createGain(), conv: ctx.createConvolver(), wet: ctx.createGain(), out: ctx.createGain(), kind: null };
  u.conv.normalize = false; // as respostas já saem no volume certo (abaixo)
  u.in.connect(u.dry).connect(u.out);
  u.in.connect(u.conv).connect(u.wet).connect(u.out);
  return u;
}
export function convParams(ctx, u, c, smooth) {
  const now = ctx.currentTime, put = (p, v) => (smooth ? p.setTargetAtTime(v, now, 0.03) : (p.value = v));
  if (u.kind !== c.kind) { u.conv.buffer = impulse(ctx, c.kind); u.kind = c.kind; }
  const filter = CONV_FILTERS.includes(c.kind);
  put(u.dry.gain, filter ? 1 - c.mix : 1);
  put(u.wet.gain, c.mix);
}

// ---- reverb do canal: a cauda é gerada aqui com o tamanho, o pré-delay e o brilho escolhidos. Um passa-altas
// tira o grave só da cauda (o som seco continua inteiro).
export function rvbUnit(ctx) {
  const u = { in: ctx.createGain(), dry: ctx.createGain(), conv: ctx.createConvolver(), hp: ctx.createBiquadFilter(), wet: ctx.createGain(), out: ctx.createGain(), key: '', timer: 0 };
  u.conv.normalize = false;
  u.hp.type = 'highpass';
  u.hp.Q.value = Math.SQRT1_2;
  u.in.connect(u.dry).connect(u.out);
  u.in.connect(u.conv).connect(u.hp).connect(u.wet).connect(u.out);
  return u;
}
const tails = new Map(); // "taxa|tamanho|pré|brilho" -> AudioBuffer (os últimos usados)
function tail(sr, size, pre, bright) {
  const key = `${sr}|${size}|${pre}|${bright}`;
  let b = tails.get(key);
  if (!b) {
    b = space(sr, { rt60: size, len: Math.min(9, size * 1.2 + pre + 0.05), pre, bright: 0.3 + 0.65 * bright, dark: 0.06 + 0.5 * bright,
      early: [[7, 0.3], [13, 0.22], [21, 0.16]], seed: 13 });
    tails.set(key, b);
    if (tails.size > 24) tails.delete(tails.keys().next().value);
  }
  return b;
}
// smooth: mexendo no botão com o som tocando. Aí a cauda nova só é gerada quando o botão para (gerar uma cauda de
// vários segundos a cada passo do arraste travaria o som); o resto desliza na hora.
export function rvbParams(ctx, u, r, smooth) {
  const now = ctx.currentTime, put = (p, v) => (smooth ? p.setTargetAtTime(v, now, 0.03) : (p.value = v));
  const size = Math.round(r.size * 20) / 20, pre = Math.round(r.pre * 200) / 200, bright = Math.round(r.bright * 20) / 20, key = `${size}|${pre}|${bright}`;
  if (u.key !== key) {
    clearTimeout(u.timer);
    const make = () => { u.conv.buffer = tail(ctx.sampleRate, size, pre, bright); u.key = key; };
    if (smooth && u.key) u.timer = setTimeout(make, 140); else make();
  }
  put(u.hp.frequency, r.low);
  put(u.wet.gain, r.mix * 1.6); // a cauda tem energia 0,5: 1,6 deixa o Mix em 100% com a cauda tão cheia quanto o som
}

// ---- respostas de impulso, geradas uma vez por taxa de amostragem
const made = new Map(); // taxa -> { tipo: AudioBuffer }
export function impulse(ctx, kind) {
  const sr = ctx.sampleRate, m = made.get(sr) || {};
  made.set(sr, m);
  return (m[kind] ||= (IR[kind] || IR.room)(sr));
}

// Filtro FIR passa-faixa (sinc com janela de Blackman): ganho 1 entre f1 e f2.
function bandpass(sr, f1, f2, taps = 2047) {
  const h = new Float32Array(taps), mid = (taps - 1) / 2, a = f1 / sr, b = f2 / sr;
  const sinc = x => (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));
  for (let n = 0; n < taps; n++) {
    const m = n - mid, w = 0.42 - 0.5 * Math.cos((2 * Math.PI * n) / (taps - 1)) + 0.08 * Math.cos((4 * Math.PI * n) / (taps - 1));
    h[n] = (2 * b * sinc(2 * b * m) - 2 * a * sinc(2 * a * m)) * w;
  }
  return h;
}
// Aparelho: o passa-faixa com reflexos curtos da caixa (cada um soma um pouco do som atrasado: a cor "de caixinha").
function device(sr, f1, f2, refl, drive = 1) {
  const bp = bandpass(sr, f1, f2), len = bp.length + Math.ceil(sr * 0.004), h = new Float32Array(len);
  const add = (at, g) => { const o = Math.round(at * sr); for (let i = 0; i < bp.length; i++) h[o + i] += bp[i] * g; };
  add(0, 1);
  refl.forEach(([ms, g]) => add(ms / 1000, g));
  const norm = drive / (1 + refl.reduce((s, [, g]) => s + Math.abs(g), 0) * 0.5);
  for (let i = 0; i < len; i++) h[i] *= norm;
  const buf = new AudioBuffer({ length: len, numberOfChannels: 2, sampleRate: sr });
  buf.getChannelData(0).set(h);
  buf.getChannelData(1).set(h);
  return buf;
}
// Ambiente: ruído que cai 60 dB em rt60 segundos e vai escurecendo (o ar e as paredes engolem o agudo primeiro).
// Cada lado tem o seu ruído, para o ambiente abrir em estéreo. pre = pré-atraso; early = reflexos iniciais;
// bright/dark = quanto agudo no começo e no fim; flutter = eco de vibração (a mola).
function space(sr, { rt60, len, pre = 0, early = [], bright = 0.85, dark = 0.25, flutter = 0, seed = 1 }) {
  const n = Math.ceil(len * sr), buf = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: sr });
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c), p0 = Math.round(pre * sr);
    let y = 0, energy = 0;
    for (let i = p0; i < n; i++) {
      const t = (i - p0) / sr, env = 10 ** (-3 * t / rt60), a = bright + (dark - bright) * Math.min(1, t / rt60);
      y += a * (rnd() - y);
      const fl = flutter ? 0.55 + 0.45 * Math.cos((2 * Math.PI * t) / flutter) ** 8 : 1;
      d[i] = y * env * fl * Math.min(1, t / 0.004); // entra em 4 ms, sem estalo
    }
    early.forEach(([ms, g]) => { const i = p0 + Math.round((ms / 1000) * sr) + c * 7; if (i < n) d[i] += g * (c ? -1 : 1); });
    for (let i = 0; i < n; i++) energy += d[i] * d[i];
    const k = Math.sqrt(0.5 / (energy || 1)); // energia 0,5: o ambiente entra cheio, mas abaixo do som seco
    for (let i = 0; i < n; i++) d[i] *= k;
  }
  return buf;
}
const IR = {
  phone: sr => device(sr, 320, 3400, [[0.35, 0.35], [0.9, -0.2]], 1.4),
  radio: sr => device(sr, 450, 5000, [[0.6, 0.25], [1.7, 0.15]], 1.8),
  cab: sr => device(sr, 85, 4800, [[0.25, 0.45], [0.7, -0.25], [1.3, 0.12]], 1),
  room: sr => space(sr, { rt60: 0.45, len: 0.7, early: [[4, 0.5], [9, 0.35], [15, 0.3], [23, 0.22], [31, 0.15]], bright: 0.7, dark: 0.2, seed: 3 }),
  plate: sr => space(sr, { rt60: 1.8, len: 2.4, bright: 0.95, dark: 0.55, seed: 7 }),
  spring: sr => space(sr, { rt60: 1.4, len: 2, pre: 0.012, flutter: 0.031, bright: 0.6, dark: 0.3, seed: 11 }),
  hall: sr => space(sr, { rt60: 4.2, len: 5, pre: 0.03, early: [[18, 0.3], [37, 0.25], [61, 0.2]], bright: 0.75, dark: 0.12, seed: 5 }),
};
