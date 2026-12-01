// Piano elétrico por síntese FM (um oscilador modula a frequência de outro), tocando acordes.
// Um acorde corta o anterior, como o músico que troca de posição no teclado.
import { A } from './context.js';
import { on } from '../state.js';
import { chordsOf } from '../data/chords.js';
import { sustain } from './synth.js';

const DUR = 2.4;      // duração do acorde (s)
const STRUM = 0.008;  // atraso entre as notas, para não soar mecânico
const NOTE_GAIN = 0.11;

function op(freq, t, dur = DUR) {
  const o = A.ctx.createOscillator();
  o.frequency.value = freq;
  o.start(t);
  o.stop(t + dur + 0.1);
  return o;
}

// Modulador: de `depth` vezes a frequência até quase zero em `dec` segundos.
function modulate(carrier, freq, ratio, depth, dec, t) {
  const g = A.ctx.createGain();
  g.gain.setValueAtTime(freq * depth, t);
  g.gain.exponentialRampToValueAtTime(freq * depth * 0.03, t + dec);
  op(freq * ratio, t).connect(g).connect(carrier.frequency);
}

function note(midi, t, dest, len) {
  const f = 440 * 2 ** ((midi - 69) / 12), g = A.ctx.createGain(), car = op(f, t, len ? len + 0.2 : DUR);
  modulate(car, f, 1, 1.1, 1.2, t);   // corpo: mais brilho no ataque, depois fica redondo
  modulate(car, f, 14, 0.5, 0.09, t); // "tine": o sininho metálico do ataque
  if (len) sustain(g.gain, t, NOTE_GAIN, NOTE_GAIN * 0.4, len, 0.006, 0.12);
  else {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(NOTE_GAIN, t + 0.006);
    g.gain.exponentialRampToValueAtTime(NOTE_GAIN * 0.45, t + 0.6);
    g.gain.exponentialRampToValueAtTime(NOTE_GAIN * 0.12, t + DUR - 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + DUR);
  }
  car.connect(g).connect(dest);
}

let last = null;
const cutAt = (t, speed) => { if (last) last.gain.setTargetAtTime(0, t, speed); last = null; };
export const resetKeys = (t = A.ctx?.currentTime) => cutAt(t, 0.04);

export function keys(t, s, i, len) {
  const chords = chordsOf(s), c = chords[i % chords.length];
  cutAt(t, 0.03);

  // Tremolo leve, marca do piano elétrico.
  const out = A.ctx.createGain(), trem = A.ctx.createGain(), depth = A.ctx.createGain(), lfo = op(4.6, t, len ? len + 0.2 : DUR);
  depth.gain.value = 0.12;
  trem.gain.value = 0.88;
  lfo.connect(depth).connect(trem.gain);
  trem.connect(out).connect(A.ch.keys.in);

  c.m.forEach((m, k) => note(m, t + k * STRUM, trem, len));
  last = out;
}

on('style', () => resetKeys());
on('play', playing => { if (!playing) resetKeys(); });
