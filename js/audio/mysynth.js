// Som do "Meu synth 1 e 2" e do House bass (os ajustes ficam em state.syn; os presets em data/synths.js). Uma nota por vez: a nova
// corta a anterior e, com glide, começa na altura da anterior e escorrega até a dela.
import { A } from './context.js';
import { synOf, stepDur, on } from '../state.js';
import { midiOf, ROWS } from '../data/rows.js';
import { osc, filter, gain, hz, mono, adsr } from './synth.js';

export const SYN_KEYS = ROWS.filter(r => r.syn).map(r => r.k);
const one = Object.fromEntries(SYN_KEYS.map(k => [k, mono(0.012)]));
const last = {}; // k -> frequência da última nota (de onde o glide parte)
const PEAK = 0.15, FENV_OCT = 5; // FENV_OCT: o envelope no máximo abre o filtro 5 oitavas acima do corte

function voice(k) {
  return (t, s, semis = 0, len) => {
    const o = synOf(k), f0 = hz(midiOf(k, s, semis)), dur = len || stepDur() * 2; // dur = quanto a tecla fica "apertada"
    const prev = last[k];
    last[k] = f0;
    const glide = o.glide > 0 && prev && prev !== f0 ? Math.min(o.glide, dur * 0.9) : 0;
    const g = gain(), lp = filter('lowpass', o.cut, o.res); // o filtro também nasce com a afinação do instrumento
    lp.connect(g);
    const layers = [[o.w1, o.o1 * 12, 1]];
    if (o.w2 !== 'off') layers.push([o.w2, o.o2 * 12 + o.semi2, o.mix2]);
    const n = Math.round(o.uni);
    layers.forEach(([wave, shift, lvl]) => {
      const bus = gain();
      bus.gain.value = lvl / Math.sqrt(n); // mais vozes não deixam o som mais alto, só mais largo
      bus.connect(lp);
      const f = f0 * 2 ** (shift / 12);
      for (let i = 0; i < n; i++) {
        const spread = n > 1 ? (i / (n - 1)) * 2 - 1 : 0; // de −1 a +1
        let dest = bus;
        if (spread && o.wide) { dest = A.ctx.createStereoPanner(); dest.pan.value = spread * o.wide; dest.connect(bus); }
        const v = osc(wave, f, t, dur + o.r + 0.05, dest);
        v.detune.value += spread * o.det; // += : a afinação do instrumento (Hz) já está no detune
        if (glide) {
          v.frequency.setValueAtTime(prev * 2 ** (shift / 12), t);
          v.frequency.exponentialRampToValueAtTime(f, t + glide);
        }
      }
    });
    adsr(g.gain, t, 0, PEAK, o, dur);
    if (o.fenv > 0) adsr(lp.frequency, t, o.cut, Math.min(20000, o.cut * 2 ** (o.fenv * FENV_OCT)), o, dur);
    one[k].next(t, g, A.ch[k].in);
  };
}

export const SYN_VOICES = Object.fromEntries(SYN_KEYS.map(k => [k, voice(k)]));
export const SYN_RELEASE2 = Object.fromEntries(SYN_KEYS.map(k => [k, t => one[k].reset(t)]));

// Parar ou trocar de estilo: a próxima nota não escorrega de uma nota velha.
const forget = () => { SYN_KEYS.forEach(k => delete last[k]); if (A.ctx) SYN_KEYS.forEach(k => one[k].reset()); };
on('style', forget);
on('play', playing => { if (!playing) forget(); });
