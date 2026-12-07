// Cria o AudioContext uma única vez (só depois de um clique, regra dos navegadores)
// e monta a cadeia: vozes -> canais (grave) -> efeitos (reverb, tom) -> master (volume) -> filtro -> compressor -> limitador -> saída.
import { state, style, on } from '../state.js';
import { buildChannels, wireMaster, rewireAll } from './channels.js';
import { loadCrusher } from './crusher.js';
import { buildPerf } from './perf.js';
import { buildFx } from './fx.js';

export const A = { ctx: null, master: null, mix: null, send: null, filt: null, out: null, ch: null, noiseBuf: null, cents: 0, art: '', hold: 0 }; // cents/art: afinação e efeito da nota que está sendo criada; hold: duração escolhida (s) do som de batida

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

// A cadeia inteira num contexto (o de verdade, ou um offline para exportar): master, efeitos, modo DJ e canais.
// Põe tudo em A; quem chama guarda o A anterior se precisar voltar a ele.
export function buildGraph(ctx, dest) {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.ratio.value = 4;
  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.value = style().lp;
  const master = ctx.createGain();
  master.gain.value = state.vol;
  const lim = limiter(ctx);
  master.connect(filt).connect(comp).connect(lim.in);
  lim.out.connect(dest);
  // mcomp: a saturação do master entra entre o filtro e este compressor; out: o gravador escuta aqui.
  Object.assign(A, { ctx, filt, master, mcomp: comp, mShape: '', msat: null, mcrush: null, out: lim.out, cents: 0, art: '' });
  // Todos os canais somam no `mix` antes do volume: é onde o loop do gravador escuta e toca.
  A.mix = ctx.createGain();
  A.perf = buildPerf(ctx, A.master); // modo DJ: beat repeat, tape stop e filtro, na música inteira
  A.fx = buildFx(ctx, A.mix, A.perf.in);
  A.send = A.fx.send; // entrada do reverb e do delay: cada canal manda uma parte
  A.ch = buildChannels(ctx, A.mix, A.send);
  wireMaster();
  patchDetune(ctx);
  return A;
}

// Afinação por instrumento: osciladores, filtros e samples criados enquanto uma voz toca já nascem com o
// detune dela (A.cents, posto pelo sequenciador). Assim nenhuma voz precisa saber da afinação.
function patchDetune(ctx) {
  for (const m of ['createOscillator', 'createBiquadFilter', 'createBufferSource']) {
    const make = ctx[m].bind(ctx);
    ctx[m] = () => { const n = make(); if (A.cents) n.detune.value = A.cents; return n; };
  }
}

export function initAudio() {
  if (A.rendering) return A; // exportando: A aponta para o contexto offline até acabar
  if (A.ctx) { A.ctx.resume(); return A; }
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  buildGraph(ctx, ctx.destination);
  loadCrusher(ctx).then(ok => ok && rewireAll()); // o bitcrusher chega em segundo plano; quem já o ligou é religado

  // 1 segundo de ruído branco, reaproveitado por caixa e palmas.
  A.noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = A.noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  return A;
}

on('style', () => { if (A.ctx) A.filt.frequency.setTargetAtTime(style().lp, A.ctx.currentTime, 0.05); });
on('volume', () => { if (A.ctx) A.master.gain.setTargetAtTime(state.vol, A.ctx.currentTime, 0.02); });
