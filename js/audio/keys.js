// Piano por síntese FM (um oscilador modula a frequência de outro), tocando acordes ou notas soltas.
// Cada estilo tem um timbre que combina com ele (`piano` no estilo); na tela do piano a pessoa pode trocar.
// Um acorde corta o anterior, como o músico que troca de posição no teclado.
import { A, initAudio } from './context.js';
import { on, state, pitchCents } from '../state.js';
import { chordsOf } from '../data/chords.js';
import { sustain } from './synth.js';

// Timbres. mods: [razão, profundidade, queda em s] de cada modulador; wave: onda da portadora;
// body/tail: volume relativo aos 0,6 s e no fim; dur: duração do acorde; trem: tremolo; lp: filtro (Hz);
// wob: oscilação de afinação de fita (cents); oct: transpõe; strum: atraso entre as notas.
export const PATCHES = {
  rhodes: { n: 'Piano elétrico', mods: [[1, 1.1, 1.2], [14, 0.5, 0.09]], body: 0.45, tail: 0.12, dur: 2.4, trem: 0.12, gain: 0.11, strum: 0.008 },
  fita: { n: 'Piano de fita', mods: [[1, 0.9, 1.4], [14, 0.25, 0.06]], body: 0.5, tail: 0.18, dur: 2.6, trem: 0.06, lp: 1900, wob: 14, gain: 0.12, strum: 0.014 },
  quente: { n: 'Piano quente', mods: [[1, 0.7, 0.7], [2, 0.25, 0.3]], body: 0.35, tail: 0.06, dur: 1.6, trem: 0, lp: 2800, gain: 0.12, strum: 0.006 },
  house: { n: 'Piano house', mods: [[1, 2.4, 0.45], [4, 0.9, 0.12], [7, 0.3, 0.05]], body: 0.25, tail: 0.04, dur: 1.1, trem: 0, gain: 0.125, strum: 0.002, oct: 12 },
  sinos: { n: 'Sinos', mods: [[3.5, 1.6, 1.6], [7.1, 0.4, 0.2]], body: 0.55, tail: 0.2, dur: 3, trem: 0, gain: 0.095, strum: 0.012, oct: 12 },
  stab: { n: 'Stab de synth', wave: 'sawtooth', mods: [], body: 0.2, tail: 0.02, dur: 0.55, trem: 0, lp: 2400, sweep: true, gain: 0.13, strum: 0 },
};
export const PATCH_IDS = Object.keys(PATCHES);
// Timbre em uso no estilo: o escolhido na tela do piano ou o do estilo.
export const patchOf = s => state.songs[s.id]?.patch || s.piano || 'rhodes';

const hz = m => 440 * 2 ** ((m - 69) / 12);

function op(freq, t, dur, wave = 'sine') {
  const o = A.ctx.createOscillator();
  o.type = wave;
  o.frequency.value = freq;
  o.start(t);
  o.stop(t + dur + 0.1);
  return o;
}

// Modulador: de `depth` vezes a frequência até quase zero em `dec` segundos.
function modulate(carrier, freq, ratio, depth, dec, t, dur) {
  const g = A.ctx.createGain();
  g.gain.setValueAtTime(freq * depth, t);
  g.gain.exponentialRampToValueAtTime(freq * depth * 0.03, t + dec);
  op(freq * ratio, t, dur).connect(g).connect(carrier.frequency);
}

function note(P, midi, t, dest, len, wob) {
  const f = hz(midi + (P.oct || 0)), dur = len ? len + 0.2 : P.dur, g = A.ctx.createGain(), car = op(f, t, dur, P.wave);
  P.mods.forEach(([r, d, dec]) => modulate(car, f, r, d, dec, t, dur));
  if (wob) wob.connect(car.detune);
  const G = P.gain;
  if (len) sustain(g.gain, t, G, G * Math.max(0.2, P.body), len, 0.006, 0.12);
  else {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(G, t + 0.006);
    g.gain.exponentialRampToValueAtTime(G * P.body, t + Math.min(0.6, P.dur * 0.4));
    g.gain.exponentialRampToValueAtTime(G * P.tail, t + P.dur - 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + P.dur);
  }
  car.connect(g).connect(dest);
}

// A cadeia de um acorde (ou nota): tremolo, filtro, oscilação de fita. Devolve onde ligar as notas e a saída.
function chain(P, t, dur, dest) {
  const out = A.ctx.createGain();
  let head = out;
  if (P.lp) {
    const lp = A.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = P.lp;
    if (P.sweep) { lp.frequency.setValueAtTime(P.lp * 2.2, t); lp.frequency.exponentialRampToValueAtTime(P.lp * 0.5, t + dur * 0.8); }
    lp.connect(out);
    head = lp;
  }
  if (P.trem) {
    const trem = A.ctx.createGain(), depth = A.ctx.createGain();
    depth.gain.value = P.trem;
    trem.gain.value = 1 - P.trem;
    op(4.6, t, dur).connect(depth).connect(trem.gain);
    trem.connect(head);
    head = trem;
  }
  let wob = null;
  if (P.wob) {
    wob = A.ctx.createGain();
    wob.gain.value = P.wob;
    op(0.45, t, dur).connect(wob);
  }
  out.connect(dest);
  return { head, out, wob };
}

let last = null;
const cutAt = (t, speed) => { if (last) last.gain.setTargetAtTime(0, t, speed); last = null; };
export const resetKeys = (t = A.ctx?.currentTime) => cutAt(t, 0.04);

// Acorde `i` do estilo (linha "Piano el." da mesa e a tela do piano).
export function keys(t, s, i, len) {
  const chords = chordsOf(s), c = chords[i % chords.length], P = PATCHES[patchOf(s)] || PATCHES.rhodes;
  cutAt(t, 0.03);
  const { head, out, wob } = chain(P, t, len ? len + 0.2 : P.dur, A.ch.keys.in);
  c.m.forEach((m, k) => note(P, m, t + k * P.strum, head, len, wob));
  last = out;
}

// Nota solta, tocada no teclado da tela do piano. Várias podem soar juntas.
export function playNote(s, midi) {
  initAudio();
  const P = PATCHES[patchOf(s)] || PATCHES.rhodes, t = A.ctx.currentTime + 0.01;
  A.cents = pitchCents(); // o teclado também segue a afinação master e o nightcore / slowed
  try {
    const { head, wob } = chain(P, t, P.dur, A.ch.keys.in);
    note(P, midi, t, head, 0, wob);
  } finally {
    A.cents = 0;
  }
}

on('style', () => resetKeys());
on('play', playing => { if (!playing) resetKeys(); });
