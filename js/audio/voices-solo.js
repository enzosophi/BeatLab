// Guitarra solo: uma nota por vez, para melodia e solo. A palheta é uma corda de Karplus-Strong e o "sustain"
// do amplificador saturado vem de uma serra e uma quadrada na mesma nota; tudo passa por um fuzz forte e pelo
// filtro da caixa do amplificador. Cada passo pode ter um efeito de mão esquerda (A.art, posto pelo
// sequenciador): bend de meio tom ou de um tom, slide vindo da nota anterior ou vibrato.
import { A } from './context.js';
import { on } from '../state.js';
import { midiOf } from '../data/rows.js';
import { osc, filter, gain, hz, mono } from './synth.js';
import { pluck } from './voices-mel.js';

const one = mono(0.02); // nota nova abafa a anterior, como a mão na corda
let lastMidi = null;     // altura em que a nota anterior terminou (para o slide)

const drive = (() => {
  const c = new Float32Array(4096);
  for (let i = 0; i < 4096; i++) { const x = i / 2047.5 - 1; c[i] = Math.tanh(9 * x) / Math.tanh(9); }
  return c;
})();

// Efeitos de mão esquerda, em cents, somados ao "detune" de cada parte da nota (a afinação já está lá dentro).
function shape(params, art, t, midi) {
  const bases = params.map(p => p.value);
  if (art === 'b1' || art === 'b2') { // puxa a corda até meio tom ou um tom acima, em curva
    const up = art === 'b1' ? 100 : 200;
    params.forEach((p, i) => { p.setValueAtTime(bases[i], t + 0.045); p.setTargetAtTime(bases[i] + up, t + 0.05, 0.045); });
    return up;
  }
  if (art === 'sl' && lastMidi !== null && lastMidi !== midi) { // escorrega da nota anterior até esta
    const from = (lastMidi - midi) * 100;
    params.forEach((p, i) => { p.setValueAtTime(bases[i] + from, t); p.setTargetAtTime(bases[i], t + 0.005, 0.045); });
  }
  return 0;
}

function sologtr(t, s, semis, len) {
  const midi = midiOf('sologtr', s, semis), f = hz(midi), art = A.art || '', dur = len || 1.1;
  const pre = gain(), body = gain(), g = gain(), shaper = A.ctx.createWaveShaper();
  pre.gain.value = 2.4;
  shaper.curve = drive;
  shaper.oversample = '4x';

  // Palheta: a corda dá o ataque e o brilho do começo.
  const str = A.ctx.createBufferSource();
  str.buffer = pluck(midi, 2.4, 0.998);
  str.connect(pre);
  str.start(t);
  str.stop(t + dur + 0.25);
  // Sustain: a nota que o amplificador saturado segura enquanto a corda ainda vibra.
  const saw = osc('sawtooth', f, t, dur + 0.25, body), sq = osc('square', f, t, dur + 0.25, body);
  sq.detune.value += 6;
  body.gain.setValueAtTime(0, t);
  body.gain.linearRampToValueAtTime(0.16, t + 0.06);
  body.connect(filter('lowpass', 2600, 0.7)).connect(pre);

  const params = [str.detune, saw.detune, sq.detune];
  const bent = shape(params, art, t, midi);
  if (art === 'vb') { // vibrato que entra devagar, como a mão que começa a balançar depois de tocar
    const lfo = A.ctx.createOscillator(), depth = gain();
    lfo.detune.value = 0;
    lfo.frequency.value = 5.6;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(0, t + 0.12);
    depth.gain.linearRampToValueAtTime(38, t + 0.4);
    lfo.connect(depth);
    params.forEach(p => depth.connect(p));
    lfo.start(t);
    lfo.stop(t + dur + 0.25);
  }
  lastMidi = midi + bent / 100;

  // Fuzz, caixa do amplificador (corta o chiado do fuzz) e o "meio" que faz o solo aparecer.
  const mid = filter('peaking', 1500, 0.9);
  mid.gain.value = 5;
  pre.connect(filter('highpass', 120, 0.7)).connect(shaper).connect(filter('lowpass', 4200, 0.8)).connect(mid).connect(g);
  const G = g.gain, lvl = 0.12;
  G.setValueAtTime(0.0001, t);
  G.exponentialRampToValueAtTime(lvl, t + 0.004);
  G.setValueAtTime(lvl, t + dur);
  G.exponentialRampToValueAtTime(0.0001, t + dur + 0.15);
  one.next(t, g, A.ch.sologtr.in);
}

export const SOLO = { sologtr };
export const SOLO_RELEASE = { sologtr: one.reset };
const hush = () => { lastMidi = null; if (A.ctx) one.reset(); };
on('style', hush);
on('play', playing => { if (!playing) hush(); });
