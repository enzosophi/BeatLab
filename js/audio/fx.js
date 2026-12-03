// Efeitos gerais: reverb de sala (liga e desliga) e o "tom de fita" dos modos de velocidade (nightcore e speed up
// mais brilhantes, slowed mais escuro). O andamento e a afinação dos modos ficam no sequenciador (state.js:
// speedRate e speedCents).
//
// O reverb não fica no fim da mixagem inteira: cada canal manda uma parte para ele (channels.js), e o bumbo e os
// baixos quase não mandam. Grave no reverb vira um "ronco" embolado que soa como distorção.
import { state, on } from '../state.js';

// Resposta de uma sala: primeiras reflexões (as paredes mais próximas, ecos separados nos primeiros 70 ms) e
// depois a cauda difusa, que vai perdendo os agudos mais depressa que os graves, como numa sala de verdade
// (ar e paredes absorvem mais os agudos). Os dois lados são diferentes, para abrir o estéreo.
const RT60 = 2.4; // segundos até a cauda cair 60 dB
const EARLY = [[0.0071, 0.0089], [0.0113, 0.0137], [0.0173, 0.0151], [0.0233, 0.0259], [0.0311, 0.0287], [0.0409, 0.0443], [0.0531, 0.0499], [0.0667, 0.0701]];

function room(ctx) {
  const sr = ctx.sampleRate, n = Math.round(sr * RT60 * 1.15), buf = ctx.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const fc = 1500 + 7000 * Math.exp(-t * 1.6);         // o brilho cai com o tempo
      const a = 1 - Math.exp(-2 * Math.PI * fc / sr);
      lp += a * ((Math.random() * 2 - 1) - lp);
      const build = Math.min(1, Math.max(0, (t - 0.012) / 0.05)); // a cauda cresce depois das primeiras reflexões
      d[i] = lp * build * Math.exp(-t * 6.9 / RT60) * (8500 / fc) ** 0.35; // repõe parte do volume que o filtro tira
    }
    EARLY.forEach((pair, j) => { // cada reflexão é um estalinho curto e abafado, não um pulso seco
      const at = Math.round(pair[ch] * sr), g = 0.55 * 0.82 ** j * (j % 2 ? -1 : 1);
      for (let k = 0; k < 24 && at + k < n; k++) d[at + k] += g * Math.exp(-k / 5) * 0.35;
    });
  }
  return buf;
}

const WET = 1.0;  // volume do reverb (o convolver normaliza a resposta)
const DRY = 0.94; // com o reverb ligado o seco abaixa um pouco, para o volume total não subir
const TONE = { nightcore: 3.5, speedup: 1.5, slowed: -5 }; // dB acima de 4,5 kHz

let fx = null, unwire = 0;

// input -> seco -> tom -> dest;  send -> sem grave -> pré-atraso -> sala -> sem o chiado de cima -> molhado -> tom.
// Devolve { send }: a entrada do reverb, onde os canais mandam a sua parte.
// Desempenho: a convolução é o processamento mais pesado do áudio (cerca de 2/3 do total), então a sala só fica
// ligada enquanto o reverb está ligado (e até a cauda acabar). A resposta da sala é calculada num momento
// ocioso depois que o áudio liga, para não atrasar o primeiro Play nem o clique no Reverb.
export function buildFx(ctx, input, dest) {
  const dry = ctx.createGain(), wet = ctx.createGain(), tone = ctx.createBiquadFilter(), send = ctx.createGain(),
    cut = ctx.createBiquadFilter(), damp = ctx.createBiquadFilter(), pre = ctx.createDelay(0.2), verb = ctx.createConvolver();
  tone.type = 'highshelf';
  tone.frequency.value = 4500;
  cut.type = 'highpass';
  cut.frequency.value = 280;
  cut.Q.value = 0.6;
  damp.type = 'lowpass';
  damp.frequency.value = 7000;
  damp.Q.value = 0.5;
  pre.delayTime.value = 0.022;
  wet.gain.value = 0;
  input.connect(dry).connect(tone).connect(dest);
  send.connect(cut).connect(pre);
  verb.connect(damp).connect(wet).connect(tone);
  const me = (fx = { ctx, dry, wet, tone, send, pre, verb, wired: false });
  applyFx(true);
  if (!(ctx instanceof OfflineAudioContext)) (window.requestIdleCallback || setTimeout)(() => fill(me), { timeout: 3000 });
  return fx;
}

const fill = f => { if (!f.verb.buffer) f.verb.buffer = room(f.ctx); };

// Liga a sala na hora; desliga só depois que a cauda do reverb terminou de soar.
function wire(on) {
  clearTimeout(unwire);
  const f = fx;
  if (on) {
    fill(f);
    if (!f.wired) { f.pre.connect(f.verb); f.wired = true; }
  } else if (f.wired) {
    unwire = setTimeout(() => { if (!state.fx.reverb && f.wired) { f.pre.disconnect(f.verb); f.wired = false; } }, RT60 * 1300);
  }
}

function applyFx(now = false) {
  if (!fx) return;
  const t = fx.ctx.currentTime, tc = now ? 0.001 : 0.08, on = state.fx.reverb;
  wire(on);
  fx.wet.gain.setTargetAtTime(on ? WET : 0, t, tc);
  fx.dry.gain.setTargetAtTime(on ? DRY : 1, t, tc);
  fx.tone.gain.setTargetAtTime(TONE[state.fx.speed] || 0, t, tc);
}

on('fx', () => applyFx());
