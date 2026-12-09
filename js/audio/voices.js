// Os instrumentos (bateria básica e 808 baixo; o resto vem de voices-perc.js, voices-mel.js e keys.js). Cada voz recebe (t, s, v): hora de tocar, estilo atual e valor do passo.
// Para criar um instrumento novo: escreva a função, adicione em VOICES e em js/data/rows.js.
import { A } from './context.js';
import { on } from '../state.js';
import { keys, resetKeys } from './keys.js';
import { env, cuttable, cutAt, noise, osc, filter, sustain, stretch } from './synth.js';
import { PERC, PERC_RELEASE } from './voices-perc.js';
import { MEL, MEL_RELEASE, MEL_TIMBRES } from './voices-mel.js';
import { SOLO, SOLO_RELEASE } from './voices-solo.js';
import { SYN, SYN_RELEASE } from './voices-synth.js';
import { SMP_VOICES, SMP_RELEASE } from './sampler.js';
import { SYN_VOICES, SYN_RELEASE2 } from './mysynth.js';
import { ROWS } from '../data/rows.js';

// Distorção pesada do bumbo de hardstyle e jumpstyle (kx no estilo = quanto empurra): a senoide vira quase
// quadrada e a cauda longa "ruge" afinada. Um passa-baixas tira o chiado que a distorção cria.
const hardCurves = {};
function hardInto(k) {
  const c = (hardCurves[k] ||= (() => {
    const a = new Float32Array(2048);
    for (let i = 0; i < 2048; i++) { const x = i / 1023.5 - 1; a[i] = Math.tanh(k * x) / Math.tanh(k); }
    return a;
  })());
  const sh = A.ctx.createWaveShaper(), lp = A.ctx.createBiquadFilter(), out = A.ctx.createGain();
  sh.curve = c;
  sh.oversample = '2x';
  lp.type = 'lowpass';
  lp.frequency.value = 3800;
  out.gain.value = 0.62;
  sh.connect(lp).connect(out).connect(A.ch.kick.in);
  return sh;
}

// Um bumbo corta a cauda do anterior (no roll, as batidas não embolam).
let lastKick = null;
function kick(t, s, lvl = 1) {
  const g = A.ctx.createGain(), kd = stretch(s.kd); // nota longa: a cauda do bumbo segura até o fim
  const o = osc('sine', s.kp * (s.ks || 3.4), t, kd + 0.1, g);
  o.frequency.setValueAtTime(s.kp * (s.ks || 3.4), t);
  o.frequency.exponentialRampToValueAtTime(s.kp, t + 0.06);
  if (s.kx) { // hardstyle: a cauda fica alta por mais tempo, para a distorção transformá-la num "rugido" afinado
    const G = g.gain;
    G.setValueAtTime(0.0001, t);
    G.exponentialRampToValueAtTime(lvl, t + 0.002);
    G.exponentialRampToValueAtTime(lvl * 0.45, t + kd * 0.7);
    G.exponentialRampToValueAtTime(0.0001, t + kd);
  } else env(g, t, lvl, kd);
  if (lastKick) cutAt(lastKick, t, 0.006);
  lastKick = cuttable(g, s.kx ? hardInto(s.kx) : A.ch.kick.drive);
  if (!s.kc) return;
  const c = A.ctx.createGain(); // clique do ataque
  noise(t, 0.03).connect(filter('bandpass', 3500, 0.7)).connect(c).connect(A.ch.kick.in);
  env(c, t, s.kc * lvl, 0.012, 0.0005);
}

function snare(t, s, lvl = 1) {
  const g = A.ctx.createGain();
  noise(t, 0.3).connect(filter('highpass', s.st || 1400)).connect(g).connect(A.ch.snare.in);
  env(g, t, 0.55 * lvl, 0.18);
  const og = A.ctx.createGain();
  const o = osc('triangle', 220, t, 0.15, og);
  o.frequency.setValueAtTime(220, t);
  o.frequency.exponentialRampToValueAtTime(170, t + 0.08);
  env(og, t, 0.45 * lvl, 0.09);
  og.connect(A.ch.snare.in);
}

function clap(t, s, lvl = 1) {
  const g = A.ctx.createGain(), G = g.gain;
  noise(t, 0.35).connect(filter('bandpass', 1200, 1.1)).connect(g).connect(A.ch.clap.in);
  G.setValueAtTime(0.0001, t);
  [0, 0.012, 0.024].forEach(o => { G.setValueAtTime(0.8 * lvl, t + o); G.exponentialRampToValueAtTime(0.08 * lvl, t + o + 0.01); });
  G.setValueAtTime(0.6 * lvl, t + 0.034);
  G.exponentialRampToValueAtTime(0.0001, t + stretch(0.25));
}

// ---- Timbres de bateria estilo TR-909 (js/data/timbres.js): sintetizados, valem por cima do kit.
// Caixa: dois tons afinados que caem rápido e um ruído chiado e estalado por cima.
function snare909(t, s, lvl = 1) {
  [[185, 0.5], [330, 0.28]].forEach(([f, a]) => {
    const g = A.ctx.createGain(), o = osc('triangle', f * 1.3, t, 0.2, g);
    o.frequency.setValueAtTime(f * 1.3, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.025);
    env(g, t, a * lvl, 0.11);
    g.connect(A.ch.snare.in);
  });
  const n = A.ctx.createGain();
  noise(t, 0.3).connect(filter('highpass', 2200)).connect(filter('lowpass', 9500)).connect(n).connect(A.ch.snare.in);
  env(n, t, 0.62 * lvl, 0.22, 0.001);
}
// Palmas: quatro rajadas de ruído bem juntas e uma cauda mais longa, mais clara e "espalhada" que a da 808.
function clap909(t, s, lvl = 1) {
  const g = A.ctx.createGain(), G = g.gain;
  noise(t, 0.45).connect(filter('highpass', 700)).connect(filter('bandpass', 1150, 1.4)).connect(g).connect(A.ch.clap.in);
  G.setValueAtTime(0.0001, t);
  [0, 0.009, 0.018, 0.027].forEach(o => { G.setValueAtTime(0.9 * lvl, t + o); G.exponentialRampToValueAtTime(0.1 * lvl, t + o + 0.008); });
  G.setValueAtTime(0.6 * lvl, t + 0.036);
  G.exponentialRampToValueAtTime(0.0001, t + stretch(0.34));
}

// Chimbal: 6 quadradas desafinadas (mesmo truque da 808). O fechado corta o aberto (choke).
const HAT_FREQS = [205.3, 304.4, 369.6, 522.7, 540, 800];
let openHat = null;
function hat(t, open, lvl, s) {
  if (openHat) { cutAt(openHat, t, 0.008); openHat = null; }
  const g = A.ctx.createGain(), dur = open ? 0.38 : 0.05;
  const bp = filter('bandpass', 10000);
  if (s.hn) noise(t, dur + 0.1).connect(bp);
  else HAT_FREQS.forEach(f => osc('square', f, t, dur + 0.1, bp));
  bp.connect(filter('highpass', 7000)).connect(g);
  const cut = cuttable(g, A.ch[open ? 'oh' : 'ch'].in);
  env(g, t, 0.16 * lvl * (s.hv || 1), dur);
  if (open) openHat = cut;
}

function cow(t, s, lvl = 1) {
  const g = A.ctx.createGain(), G = g.gain, f = filter('bandpass', 800, 1.5);
  [540, 800].forEach(fr => osc('square', fr, t, 0.4, f));
  f.connect(g).connect(A.ch.cow.in);
  G.setValueAtTime(0.0001, t);
  G.exponentialRampToValueAtTime(0.35 * lvl, t + 0.002);
  G.exponentialRampToValueAtTime(0.08 * lvl, t + 0.06);
  G.exponentialRampToValueAtTime(0.0001, t + stretch(0.35));
}

// 808 baixo: monofônico (uma nota corta a anterior) e com glide opcional.
let lastBass = null;
export function resetBass(t = A.ctx?.currentTime) {
  if (lastBass) cutAt(lastBass.cut, t, 0.015);
  lastBass = null;
}
function bass(t, s, semis, len) {
  const midi = (s.root || 29) + semis, fq = 440 * 2 ** ((midi - 69) / 12), bd = len || s.bd || 0.9;
  if (lastBass) cutAt(lastBass.cut, t, 0.015);
  const g = A.ctx.createGain();
  const o = osc('sine', fq, t, bd + 0.2, g);
  if (s.glide && lastBass && (len || t - lastBass.t < 1.2)) {
    o.frequency.setValueAtTime(lastBass.f, t);
    o.frequency.exponentialRampToValueAtTime(fq, t + 0.09);
  }
  // Cauda longa: ainda audível (-25 dB) ao fim de `bd`, e só então some.
  const G = g.gain;
  if (len) sustain(G, t, 0.9, 0.55, len);
  else {
    G.setValueAtTime(0.0001, t);
    G.exponentialRampToValueAtTime(0.9, t + 0.005);
    G.exponentialRampToValueAtTime(0.05, t + bd);
    G.exponentialRampToValueAtTime(0.0001, t + bd + 0.15);
  }
  lastBass = { cut: cuttable(g, A.ch.bass.drive), t, f: fq };
}

export const VOICES = {
  kick,
  snare,
  clap,
  ch: (t, s, lvl = 1) => hat(t, false, lvl, s),
  oh: (t, s, lvl = 1) => hat(t, true, lvl, s),
  cow,
  bass,
  keys,
  ...PERC,
  ...MEL,
  ...SOLO,
  ...SYN,
  ...SMP_VOICES,
  ...SYN_VOICES,
  // Sons de arquivo (audio/mine.js): quem toca é o samples.js; sem o arquivo, ficam mudos.
  ...Object.fromEntries(ROWS.filter(r => r.mine).map(r => [r.k, () => {}])),
};

// Timbre escolhido no Mixer: instrumento -> timbre -> voz.
export const TIMBRE_VOICES = { ...MEL_TIMBRES, snare: { '909': snare909 }, clap: { '909': clap909 } };

// Solta a nota sustentada de um instrumento no tempo t.
export const RELEASE = { bass: resetBass, keys: resetKeys, ...PERC_RELEASE, ...MEL_RELEASE, ...SOLO_RELEASE, ...SYN_RELEASE, ...SMP_RELEASE, ...SYN_RELEASE2 };

on('style', () => resetBass());
