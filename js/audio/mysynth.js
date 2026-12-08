// Som do "Meu synth 1 e 2", do House bass, do Baixo hardtekk e dos instrumentos de nota que a pessoa montou à mão (os
// ajustes ficam em state.syn; os presets em data/synths.js). Uma nota (ou um acorde) por vez: a nova corta a anterior
// e, com glide, começa na altura da anterior e escorrega até a dela. Nos de acorde, cada nota do acorde é uma voz.
import { A } from './context.js';
import { synOf, stepDur, on } from '../state.js';
import { midiOf, ROWS, rowOf, HAND_KEYS } from '../data/rows.js';
import { chordsOf } from '../data/chords.js';
import { osc, filter, gain, hz, mono, adsr } from './synth.js';

export const SYN_KEYS = ROWS.filter(r => r.syn).map(r => r.k);
const ALL = SYN_KEYS.concat(HAND_KEYS);
const one = Object.fromEntries(ALL.map(k => [k, mono(0.012)]));
const last = {}; // k -> frequência da última nota (de onde o glide parte)
const PEAK = 0.15, FENV_OCT = 5; // FENV_OCT: o envelope no máximo abre o filtro 5 oitavas acima do corte
const ampOf = k => rowOf(k).amp || 1; // volume de cada um (data/rows.js): os montados à mão ficam perto do som original

function voice(k) {
  return (t, s, semis = 0, len) => {
    const o = synOf(k), dur = len || stepDur() * 2; // dur = quanto a tecla fica "apertada"
    const chord = rowOf(k).mel === 'acorde', cs = chord && chordsOf(s);
    const fs = chord ? cs[semis % cs.length].m.map(hz) : [hz(midiOf(k, s, semis))], f0 = fs[0]; // semis: nos de acorde, qual acorde
    const prev = last[k];
    last[k] = chord ? null : f0;
    const glide = !chord && o.glide > 0 && prev && prev !== f0 ? Math.min(o.glide, dur * 0.9) : 0;
    const g = gain(), lp = filter('lowpass', o.cut, o.res); // o filtro também nasce com a afinação do instrumento
    shapeInto(lp, g, o);
    const layers = [[o.w1, o.o1 * 12, 1]];
    if (o.w2 !== 'off') layers.push([o.w2, o.o2 * 12 + o.semi2, o.mix2]);
    const n = fs.length > 1 ? Math.min(3, Math.round(o.uni)) : Math.round(o.uni); // acorde: até 3 vozes por nota
    layers.forEach(([wave, shift, lvl], li) => {
      const pair = li && o.det2 > 0 ? [-0.5, 0.5] : [0]; // oscilador 2 desafinado: uma cópia acima e outra abaixo
      const bus = gain();
      bus.gain.value = lvl / Math.sqrt(n * pair.length * fs.length); // mais vozes não deixam o som mais alto, só mais largo
      bus.connect(lp);
      for (const fn of fs) for (let i = 0; i < n; i++) for (const p2 of pair) {
        const f = fn * 2 ** (shift / 12);
        const spread = n > 1 ? (i / (n - 1)) * 2 - 1 : 0; // de −1 a +1
        let dest = bus;
        if (spread && o.wide) { dest = A.ctx.createStereoPanner(); dest.pan.value = spread * o.wide; dest.connect(bus); }
        const v = osc(wave, f, t, dur + o.r + 0.05, dest);
        v.detune.value += spread * o.det + p2 * o.det2; // += : a afinação do instrumento (Hz) já está no detune
        if (glide) {
          v.frequency.setValueAtTime(prev * 2 ** (shift / 12), t);
          v.frequency.exponentialRampToValueAtTime(f, t + glide);
        }
      }
    });
    adsr(g.gain, t, 0, PEAK * ampOf(k), o, dur);
    if (o.fenv > 0) adsr(lp.frequency, t, o.cut, Math.min(20000, o.cut * 2 ** (o.fenv * FENV_OCT)), o, dur);
    one[k].next(t, g, A.ch[k].in);
  };
}

// Distorção depois do filtro (drive em dB, dmix de 0 a 1): o som empurrado numa curva suave (tanh) que vira quase
// quadrada com muito drive. Em paralelo com o som limpo, para o subgrave não sumir. Sem drive, o filtro vai direto.
const curves = {};
function curveOf(drive) {
  const d = Math.round(drive);
  return (curves[d] ||= (() => {
    const k = 10 ** (d / 20), a = new Float32Array(2048);
    for (let i = 0; i < 2048; i++) { const x = i / 1023.5 - 1; a[i] = Math.tanh(k * x) / Math.tanh(k); }
    return a;
  })());
}
function shapeInto(src, dest, o) {
  const mix = o.drive > 0 ? o.dmix || 0 : 0;
  if (!mix) return src.connect(dest);
  const dry = gain(), wet = gain(), sh = A.ctx.createWaveShaper();
  dry.gain.value = 1 - mix;
  wet.gain.value = mix * 0.8; // o distorcido é mais denso: um pouco abaixo, para o volume não pular
  sh.curve = curveOf(o.drive);
  sh.oversample = '2x';
  src.connect(dry).connect(dest);
  src.connect(sh).connect(wet).connect(dest);
}

export const SYN_VOICES = Object.fromEntries(SYN_KEYS.map(k => [k, voice(k)]));
export const SYN_RELEASE2 = Object.fromEntries(SYN_KEYS.map(k => [k, t => one[k].reset(t)]));
// Os montados à mão: o sequenciador escolhe entre estes e o som original (state.hand).
export const HAND_VOICES = Object.fromEntries(HAND_KEYS.map(k => [k, voice(k)]));
export const HAND_RELEASE = Object.fromEntries(HAND_KEYS.map(k => [k, t => one[k].reset(t)]));

// Parar ou trocar de estilo: a próxima nota não escorrega de uma nota velha.
const forget = () => { ALL.forEach(k => delete last[k]); if (A.ctx) ALL.forEach(k => one[k].reset()); };
on('style', forget);
on('play', playing => { if (!playing) forget(); });
