// Cria o AudioContext uma única vez (só depois de um clique, regra dos navegadores)
// e monta a cadeia: vozes -> canais (grave) -> efeitos (reverb, tom) -> master (volume) -> filtro -> compressor -> limitador -> saída.
import { state, style, on } from '../state.js';
import { buildChannels } from './channels.js';
import { buildFx } from './fx.js';

export const A = { ctx: null, master: null, mix: null, send: null, filt: null, out: null, ch: null, noiseBuf: null, cents: 0, art: '' }; // cents/art: afinação e efeito da nota que está sendo criada

// Limitador suave: não mexe em nada até 0,85 e arredonda o resto até 1, para o grave alto não estalar.
function limiter(ctx) {
  const RANGE = 4, N = 4097, curve = new Float32Array(N), K = 0.85;
  for (let i = 0; i < N; i++) {
    const x = (i / (N - 1) * 2 - 1) * RANGE, a = Math.abs(x);
    curve[i] = Math.sign(x) * (a < K ? a : K + (1 - K) * Math.tanh((a - K) / (1 - K)));
  }
  const pre = ctx.createGain(), shape = ctx.createWaveShaper();
  pre.gain.value = 1 / RANGE; // a curva só aceita entrada entre -1 e 1
  shape.curve = curve;
  pre.connect(shape);
  return { in: pre, out: shape };
}

export function initAudio() {
  if (A.ctx) { A.ctx.resume(); return A; }
  const ctx = (A.ctx = new (window.AudioContext || window.webkitAudioContext)());

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.ratio.value = 4;

  A.filt = ctx.createBiquadFilter();
  A.filt.type = 'lowpass';
  A.filt.frequency.value = style().lp;

  A.master = ctx.createGain();
  A.master.gain.value = state.vol;
  const lim = limiter(ctx);
  A.master.connect(A.filt).connect(comp).connect(lim.in);
  A.out = lim.out; // o gravador escuta aqui
  lim.out.connect(ctx.destination);

  // Todos os canais somam no `mix` antes do volume: é onde o loop do gravador escuta e toca.
  A.mix = ctx.createGain();
  A.send = buildFx(ctx, A.mix, A.master).send; // entrada do reverb: cada canal manda uma parte
  A.ch = buildChannels(ctx, A.mix, A.send);

  // Afinação por instrumento: osciladores, filtros e samples criados enquanto uma voz toca já nascem com o
  // detune dela (A.cents, posto pelo sequenciador). Assim nenhuma voz precisa saber da afinação.
  for (const m of ['createOscillator', 'createBiquadFilter', 'createBufferSource']) {
    const make = ctx[m].bind(ctx);
    ctx[m] = () => { const n = make(); if (A.cents) n.detune.value = A.cents; return n; };
  }

  // 1 segundo de ruído branco, reaproveitado por caixa e palmas.
  A.noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = A.noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  return A;
}

on('style', () => { if (A.ctx) A.filt.frequency.setTargetAtTime(style().lp, A.ctx.currentTime, 0.05); });
on('volume', () => { if (A.ctx) A.master.gain.setTargetAtTime(state.vol, A.ctx.currentTime, 0.02); });
