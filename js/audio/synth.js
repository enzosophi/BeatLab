// Peças de síntese usadas por todos os instrumentos.
import { A } from './context.js';

// Envelope: sobe em `att` segundos até `peak` e cai em `dec`.
export function env(g, t, peak, dec, att = 0.002) {
  const G = g.gain;
  G.setValueAtTime(0.0001, t);
  G.exponentialRampToValueAtTime(peak, t + att);
  G.exponentialRampToValueAtTime(0.0001, t + att + dec);
}

// Corte (choke) num ganho separado do envelope. Não use cancelScheduledValues no envelope: como as notas
// são agendadas antes da hora, ele apaga a queda em andamento e o som anterior volta ao volume máximo.
export function cuttable(g, dest) {
  const cut = A.ctx.createGain();
  g.connect(cut).connect(dest);
  return cut.gain;
}
export const cutAt = (gain, t, speed) => gain.setTargetAtTime(0, t, speed);

// Nota sustentada: sobe, acomoda em `sus`, fica até `len` segundos e solta.
export function sustain(G, t, peak, sus, len, att = 0.006, rel = 0.07) {
  const settle = Math.min(0.6, len * 0.5);
  G.setValueAtTime(0.0001, t);
  G.exponentialRampToValueAtTime(peak, t + Math.min(att, settle * 0.5));
  G.exponentialRampToValueAtTime(sus, t + settle);
  G.setValueAtTime(sus, t + len);
  G.exponentialRampToValueAtTime(0.0001, t + len + rel);
}

export const gain = () => A.ctx.createGain();

export function noise(t, dur) {
  const n = A.ctx.createBufferSource();
  n.buffer = A.noiseBuf;
  n.loop = dur > 0.9;
  n.start(t);
  n.stop(t + dur);
  return n;
}

export function osc(type, freq, t, dur, dest) {
  const o = A.ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.connect(dest);
  o.start(t);
  o.stop(t + dur);
  return o;
}

export function filter(type, freq, q = 1) {
  const f = A.ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

export const hz = midi => 440 * 2 ** ((midi - 69) / 12);

// Instrumento que toca uma nota (ou acorde) por vez: a nova corta a anterior.
// Devolve { next(t, g, dest): liga o som e corta o anterior; reset(): corta agora }.
export function mono(speed = 0.02) {
  let last = null;
  return {
    next(t, g, dest) {
      if (last) cutAt(last, t, speed);
      last = cuttable(g, dest);
    },
    reset(t = A.ctx.currentTime) {
      if (last) cutAt(last, t, 0.03);
      last = null;
    },
  };
}
