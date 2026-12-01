// Os instrumentos. Cada voz recebe (t, s, v): hora de tocar, estilo atual e valor do passo.
// Para criar um instrumento novo: escreva a função, adicione em VOICES e em js/data/rows.js.
import { A } from './context.js';
import { on } from '../state.js';
import { keys } from './keys.js';

function env(g, t, peak, dec, att = 0.002) {
  const G = g.gain;
  G.setValueAtTime(0.0001, t);
  G.exponentialRampToValueAtTime(peak, t + att);
  G.exponentialRampToValueAtTime(0.0001, t + att + dec);
}
// Corte (choke) num ganho separado do envelope. Não use cancelScheduledValues no envelope: como as notas
// são agendadas antes da hora, ele apaga a queda em andamento e o som anterior volta ao volume máximo.
function cuttable(g, dest) {
  const cut = A.ctx.createGain();
  g.connect(cut).connect(dest);
  return cut.gain;
}
const cutAt = (gain, t, speed) => gain.setTargetAtTime(0, t, speed);

function noise(t, dur) {
  const n = A.ctx.createBufferSource();
  n.buffer = A.noiseBuf;
  n.start(t);
  n.stop(t + dur);
  return n;
}
function osc(type, freq, t, dur, dest) {
  const o = A.ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.connect(dest);
  o.start(t);
  o.stop(t + dur);
  return o;
}
function filter(type, freq, q = 1) {
  const f = A.ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

function kick(t, s, lvl = 1) {
  const g = A.ctx.createGain();
  const o = osc('sine', s.kp * (s.ks || 3.4), t, s.kd + 0.1, g);
  o.frequency.setValueAtTime(s.kp * (s.ks || 3.4), t);
  o.frequency.exponentialRampToValueAtTime(s.kp, t + 0.06);
  env(g, t, lvl, s.kd);
  g.connect(A.ch.kick.drive);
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
  G.exponentialRampToValueAtTime(0.0001, t + 0.25);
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
  G.exponentialRampToValueAtTime(0.0001, t + 0.35);
}

// 808 baixo: monofônico (uma nota corta a anterior) e com glide opcional.
let lastBass = null;
export function resetBass() {
  if (lastBass) cutAt(lastBass.cut, A.ctx.currentTime, 0.015);
  lastBass = null;
}
function bass(t, s, semis) {
  const midi = (s.root || 29) + semis, fq = 440 * 2 ** ((midi - 69) / 12), bd = s.bd || 0.9;
  if (lastBass) cutAt(lastBass.cut, t, 0.015);
  const g = A.ctx.createGain();
  const o = osc('sine', fq, t, bd + 0.2, g);
  if (s.glide && lastBass && t - lastBass.t < 1.2) {
    o.frequency.setValueAtTime(lastBass.f, t);
    o.frequency.exponentialRampToValueAtTime(fq, t + 0.09);
  }
  // Cauda longa: ainda audível (-25 dB) ao fim de `bd`, e só então some.
  const G = g.gain;
  G.setValueAtTime(0.0001, t);
  G.exponentialRampToValueAtTime(0.9, t + 0.005);
  G.exponentialRampToValueAtTime(0.05, t + bd);
  G.exponentialRampToValueAtTime(0.0001, t + bd + 0.15);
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
};

on('style', resetBass);
