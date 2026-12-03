// Efeitos gerais, entre a soma dos canais e o volume: reverb de salão (liga e desliga) e o "tom de fita" dos modos
// de velocidade (nightcore e speed up mais brilhantes, slowed mais escuro). O andamento e a afinação dos modos
// ficam no sequenciador (state.js: speedRate e speedCents).
import { state, on } from '../state.js';

// Sala grande: ruído que decai em 3,2 s, com o lado direito um pouco mais longo para abrir o estéreo.
function hall(ctx, secs) {
  const n = Math.round(ctx.sampleRate * secs), buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch), tail = secs * (ch ? 1.1 : 1);
    for (let i = 0; i < n; i++) {
      const t = i / ctx.sampleRate, fade = Math.min(1, t / 0.012); // entrada suave, sem "tapa" no começo
      d[i] = (Math.random() * 2 - 1) * fade * Math.exp(-t * (6.9 / tail));
    }
  }
  return buf;
}

const WET = 1.6;  // o convolver normaliza a resposta e sai bem mais baixo que o som seco
const DRY = 0.86; // com o reverb ligado o seco abaixa um pouco, para o volume total não subir
const TONE = { nightcore: 3.5, speedup: 1.5, slowed: -5 }; // dB acima de 4,5 kHz

let fx = null;

// input -> seco -> tom -> dest; input -> sem grave -> pré-atraso -> reverb -> molhado -> tom.
export function buildFx(ctx, input, dest) {
  const dry = ctx.createGain(), wet = ctx.createGain(), tone = ctx.createBiquadFilter(), cut = ctx.createBiquadFilter(),
    pre = ctx.createDelay(0.2), verb = ctx.createConvolver();
  tone.type = 'highshelf';
  tone.frequency.value = 4500;
  cut.type = 'highpass'; // o grave no reverb embola o bumbo e o 808
  cut.frequency.value = 220;
  pre.delayTime.value = 0.03;
  verb.buffer = hall(ctx, 3.2);
  wet.gain.value = 0;
  input.connect(dry).connect(tone).connect(dest);
  input.connect(cut).connect(pre).connect(verb).connect(wet).connect(tone);
  fx = { ctx, dry, wet, tone };
  applyFx(true);
  return fx;
}

function applyFx(now = false) {
  if (!fx) return;
  const t = fx.ctx.currentTime, tc = now ? 0.001 : 0.08, on = state.fx.reverb;
  fx.wet.gain.setTargetAtTime(on ? WET : 0, t, tc);
  fx.dry.gain.setTargetAtTime(on ? DRY : 1, t, tc);
  fx.tone.gain.setTargetAtTime(TONE[state.fx.speed] || 0, t, tc);
}

on('fx', () => applyFx());
