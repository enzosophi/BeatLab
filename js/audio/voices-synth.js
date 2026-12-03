// Synths de synthwave com efeito próprio: pad sombrio (chorus e reverb), baixo rolante e lead hipnótico (eco e
// distorção leve). Os efeitos ficam montados no canal de cada um, uma vez por contexto de áudio, e as notas
// passam por eles.
import { A } from './context.js';
import { on, stepDur } from '../state.js';
import { midiOf } from '../data/rows.js';
import { chordsOf } from '../data/chords.js';
import { env, osc, filter, gain, hz, mono, sustain } from './synth.js';

const one = { darkpad: mono(0.25), rollbass: mono(0.008), hypnolead: mono(0.02) };

// Efeitos fixos de um canal, um conjunto por AudioContext (os testes usam contextos à parte).
const chains = new WeakMap();
function fx(k, build) {
  const all = chains.get(A.ctx) || chains.set(A.ctx, {}).get(A.ctx);
  if (!all[k]) {
    const keep = A.cents;
    A.cents = 0; // os efeitos não podem herdar a afinação da nota que os criou
    all[k] = build(A.ctx);
    A.cents = keep;
  }
  return all[k];
}

// Reverb: resposta de sala feita de ruído que decai (2,4 s), um pouco mais longa à direita para abrir.
function impulse(ctx, secs) {
  const n = Math.round(ctx.sampleRate * secs), buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch), tail = secs * (ch ? 1.08 : 1);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-i / ctx.sampleRate) * (6.9 / tail));
  }
  return buf;
}

// Pad: chorus (duas cópias com atraso oscilando) e reverb grande. Devolve a entrada da cadeia.
const padFx = () => fx('darkpad', ctx => {
  const input = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain(), verb = ctx.createConvolver(), dest = A.ch.darkpad.in;
  dry.gain.value = 0.7;
  wet.gain.value = 2.2; // o convolver normaliza a resposta e sai bem mais baixo que o som seco
  verb.buffer = impulse(ctx, 2.4);
  const chorus = ctx.createGain();
  input.connect(chorus);
  [[0.012, 0.31], [0.019, 0.47]].forEach(([base, rate]) => {
    const d = ctx.createDelay(0.05), lfo = ctx.createOscillator(), depth = ctx.createGain();
    d.delayTime.value = base;
    lfo.frequency.value = rate;
    depth.gain.value = 0.003;
    lfo.connect(depth).connect(d.delayTime);
    lfo.start();
    input.connect(d).connect(chorus);
  });
  chorus.connect(dry).connect(dest);
  chorus.connect(verb).connect(wet).connect(dest);
  return input;
});

// Lead: distorção leve e eco de semicolcheia pontuada (3 passos), com o eco perdendo agudo a cada volta.
const soft = (() => {
  const c = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; c[i] = Math.tanh(2.2 * x) / Math.tanh(2.2); }
  return c;
})();
const leadFx = () => fx('hypnolead', ctx => {
  const input = ctx.createWaveShaper(), echo = ctx.createDelay(2), fb = ctx.createGain(), tone = ctx.createBiquadFilter(), wet = ctx.createGain(), dest = A.ch.hypnolead.in;
  input.curve = soft;
  fb.gain.value = 0.42;
  wet.gain.value = 0.5;
  tone.type = 'lowpass';
  tone.frequency.value = 2600;
  input.connect(dest);
  input.connect(echo);
  echo.connect(tone).connect(fb).connect(echo);
  tone.connect(wet).connect(dest);
  return { input, echo };
});

// Pad sombrio: metais sintetizados dos anos 80. Serras e uma quadrada uma oitava abaixo, com o filtro que
// "sopra" (abre no ataque como um metal) e depois se acomoda, entrando devagar no chorus e no reverb.
function darkpad(t, s, i, len) {
  const c = chordsOf(s), g = gain(), lp = filter('lowpass', 400, 1.6), dur = len ? len + 0.8 : 2.8;
  c[i % c.length].m.forEach((m, k) => {
    [-9, 9].forEach(d => { osc('sawtooth', hz(m), t, dur + 0.1, lp).detune.value += d; });
    if (!k) { const q = gain(); q.gain.value = 0.6; osc('square', hz(m) / 2, t, dur + 0.1, q); q.connect(lp); }
  });
  lp.frequency.setValueAtTime(380, t);
  lp.frequency.exponentialRampToValueAtTime(2300, t + 0.28);
  lp.frequency.exponentialRampToValueAtTime(1150, t + 0.9);
  lp.connect(g);
  const G = g.gain, peak = 0.032, end = Math.max(0.6, len || 2);
  G.setValueAtTime(0.0001, t);
  G.linearRampToValueAtTime(peak, t + 0.12);
  G.setValueAtTime(peak, t + end);
  G.linearRampToValueAtTime(0.0001, t + dur);
  one.darkpad.next(t, g, padFx());
}

// Baixo rolante: serra curta e percussiva num passa-baixas que fecha quase na hora. Feito para as três
// semicolcheias entre um bumbo e outro.
function rollbass(t, s, semis) {
  const f = hz(midiOf('rollbass', s, semis)), dur = Math.min(0.16, stepDur() * 0.9), g = gain(), lp = filter('lowpass', 700, 2);
  lp.frequency.setValueAtTime(1500, t);
  lp.frequency.exponentialRampToValueAtTime(260, t + dur);
  osc('sawtooth', f, t, dur + 0.05, lp);
  const sub = gain();
  sub.gain.value = 0.5;
  osc('sine', f, t, dur + 0.05, sub);
  sub.connect(g);
  lp.connect(g);
  env(g, t, 0.32, dur, 0.002);
  one.rollbass.next(t, g, A.ch.rollbass.drive);
}

// Lead hipnótico: pluck retrô (quadrada e serra com o filtro fechando rápido) que repete e ecoa.
function hypnolead(t, s, semis) {
  const f = hz(midiOf('hypnolead', s, semis)), g = gain(), lp = filter('lowpass', 3000, 3), { input, echo } = leadFx();
  echo.delayTime.setValueAtTime(stepDur() * 3, t);
  lp.frequency.setValueAtTime(4200, t);
  lp.frequency.exponentialRampToValueAtTime(600, t + 0.22);
  osc('square', f, t, 0.4, lp).detune.value -= 5;
  osc('sawtooth', f, t, 0.4, lp).detune.value += 5;
  lp.connect(g);
  env(g, t, 0.13, 0.3, 0.003);
  one.hypnolead.next(t, g, input);
}

export const SYN = { darkpad, rollbass, hypnolead };
export const SYN_RELEASE = { darkpad: one.darkpad.reset };
const hush = () => { if (A.ctx) Object.values(one).forEach(m => m.reset()); };
on('style', hush);
on('play', playing => { if (!playing) hush(); });
