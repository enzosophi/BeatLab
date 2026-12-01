// Cria o AudioContext uma única vez (só depois de um clique, regra dos navegadores)
// e monta a cadeia: vozes -> master (volume) -> filtro -> compressor -> saída.
import { state, style, on } from '../state.js';

export const A = { ctx: null, master: null, filt: null, drive: null, noiseBuf: null };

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
  A.master.connect(A.filt).connect(comp).connect(ctx.destination);

  // Saturação (tanh) para bumbo e 808: cria harmônicos que aparecem em caixas pequenas.
  A.drive = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(3 * x) / Math.tanh(3); }
  A.drive.curve = curve;
  const driveOut = ctx.createGain();
  driveOut.gain.value = 0.75;
  A.drive.connect(driveOut).connect(A.master);

  // 1 segundo de ruído branco, reaproveitado por caixa e palmas.
  A.noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = A.noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  return A;
}

on('style', () => { if (A.ctx) A.filt.frequency.setTargetAtTime(style().lp, A.ctx.currentTime, 0.05); });
on('volume', () => { if (A.ctx) A.master.gain.setTargetAtTime(state.vol, A.ctx.currentTime, 0.02); });
