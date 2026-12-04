// Efeitos gerais: reverb de sala, delay (eco) no tempo da música e o "tom de fita" dos modos de velocidade
// (nightcore e speed up mais brilhantes, slowed mais escuro). O andamento e a afinação dos modos ficam no sequenciador (state.js:
// speedRate e speedCents).
//
// O reverb e o delay não ficam no fim da mixagem inteira: cada canal manda uma parte para eles (channels.js), e o
// bumbo e os baixos quase não mandam. Grave no reverb vira um "ronco" embolado; grave no eco embola a batida.
// Os tempos (eco e pré-delay) seguem o andamento: mudar o BPM ou o modo de velocidade ajusta na hora.
import { state, on, NOTE_BEATS, PRE_BEATS, beatSec } from '../state.js';

// Resposta de uma sala: primeiras reflexões (as paredes mais próximas, ecos separados nos primeiros 70 ms) e
// depois a cauda difusa, que vai perdendo os agudos mais depressa que os graves, como numa sala de verdade
// (ar e paredes absorvem mais os agudos). Os dois lados são diferentes, para abrir o estéreo.
const RT60 = 2.4; // segundos até a cauda cair 60 dB
const EARLY = [[0.0071, 0.0089], [0.0113, 0.0137], [0.0173, 0.0151], [0.0233, 0.0259], [0.0311, 0.0287], [0.0409, 0.0443], [0.0531, 0.0499], [0.0667, 0.0701]];

// rt: segundos até a cauda cair 60 dB; space: afasta as primeiras reflexões (salão = paredes mais longe).
function room(ctx, rt = RT60, space = 1) {
  const sr = ctx.sampleRate, n = Math.round(sr * rt * 1.15), buf = ctx.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const fc = 1500 + 7000 * Math.exp(-t * 1.6);         // o brilho cai com o tempo
      const a = 1 - Math.exp(-2 * Math.PI * fc / sr);
      lp += a * ((Math.random() * 2 - 1) - lp);
      const build = Math.min(1, Math.max(0, (t - 0.012 * space) / (0.05 * space))); // a cauda cresce depois das primeiras reflexões
      d[i] = lp * build * Math.exp(-t * 6.9 / rt) * (8500 / fc) ** 0.35; // repõe parte do volume que o filtro tira
    }
    EARLY.forEach((pair, j) => { // cada reflexão é um estalinho curto e abafado, não um pulso seco
      const at = Math.round(pair[ch] * space * sr), g = 0.55 * 0.82 ** j * (j % 2 ? -1 : 1);
      for (let k = 0; k < 24 && at + k < n; k++) d[at + k] += g * Math.exp(-k / 5) * 0.35;
    });
  }
  return buf;
}

// Salão do macro Slowed + Reverb: cauda bem mais longa e mais escura, o "eco de catedral" do estilo.
const HALL_RT = 4.6, HALL_SPACE = 1.8;
const WET = 1.0;  // volume do reverb (o convolver normaliza a resposta)
const DRY = 0.94; // com o reverb ligado o seco abaixa um pouco, para o volume total não subir
const DL_WET = 0.8; // volume do eco com o dry/wet no meio
// Dry/wet: até o meio o efeito sobe e o seco fica cheio; do meio em diante o seco desce até sumir.
const dryOf = m => Math.min(1, 2 * (1 - m)), wetOf = m => Math.min(1, 2 * m);
const TONE = { nightcore: 3.5, speedup: 1.5, slowed: -5 }; // dB acima de 4,5 kHz

let fx = null;

// input -> seco -> tom -> dest;  send -> sem grave -> pré-atraso -> sala -> sem o chiado de cima -> molhado -> tom.
// Devolve { send }: a entrada do reverb, onde os canais mandam a sua parte.
// Desempenho: a convolução é o processamento mais pesado do áudio (cerca de 2/3 do total), então a sala só fica
// ligada enquanto o reverb está ligado (e até a cauda acabar). A resposta da sala é calculada num momento
// ocioso depois que o áudio liga, para não atrasar o primeiro Play nem o clique no Reverb.
export function buildFx(ctx, input, dest) {
  const dry = ctx.createGain(), wet = ctx.createGain(), tone = ctx.createBiquadFilter(), send = ctx.createGain(),
    cut = ctx.createBiquadFilter(), damp = ctx.createBiquadFilter(), pre = ctx.createDelay(2), verb = ctx.createConvolver();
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
  const hall = ctx.createConvolver(), hallDamp = ctx.createBiquadFilter(), hallWet = ctx.createGain();
  hallDamp.type = 'lowpass';
  hallDamp.frequency.value = 4200;
  hallDamp.Q.value = 0.5;
  hallWet.gain.value = 0;
  hall.connect(hallDamp).connect(hallWet).connect(tone);
  const me = (fx = { ctx, dry, wet, tone, send, pre, verb, hallWet, dl: buildDelay(ctx, send, tone) });
  // Duas salas: a de sempre e o salão do macro. Cada uma só fica ligada enquanto é usada (e até a cauda acabar).
  me.slots = {
    room: { conv: verb, rt: RT60, wired: false, timer: 0, want: () => state.fx.reverb && !state.fx.hall, make: c => room(c) },
    hall: { conv: hall, rt: HALL_RT, wired: false, timer: 0, want: () => state.fx.reverb && state.fx.hall, make: c => room(c, HALL_RT, HALL_SPACE) },
  };
  applyFx(true);
  if (!(ctx instanceof OfflineAudioContext)) (window.requestIdleCallback || setTimeout)(() => fill(me), { timeout: 3000 });
  return fx;
}

// A exportação monta outra cadeia (offline) e depois devolve a de verdade.
export const adoptFx = f => { fx = f; };

const fill = f => { const s = f.slots.room; if (!s.conv.buffer) s.conv.buffer = s.make(f.ctx); };

// Liga a sala na hora; desliga só depois que a cauda do reverb terminou de soar.
function wire(s) {
  const f = fx, on = s.want();
  clearTimeout(s.timer);
  if (on) {
    if (!s.conv.buffer) s.conv.buffer = s.make(f.ctx);
    if (!s.wired) { f.pre.connect(s.conv); s.wired = true; }
  } else if (s.wired) {
    s.timer = setTimeout(() => { if (!s.want() && s.wired) { f.pre.disconnect(s.conv); s.wired = false; } }, s.rt * 1300);
  }
}

// Delay estéreo com o eco escurecendo a cada volta (passa-baixas no retorno), como num eco de fita.
// Normal: cada lado ecoa a si mesmo. Ping-pong: o eco entra pela esquerda e pula de um lado para o outro.
function buildDelay(ctx, send, out) {
  const n = {
    cut: ctx.createBiquadFilter(), in: ctx.createGain(), split: ctx.createChannelSplitter(2), mono: ctx.createGain(),
    dL: ctx.createDelay(4), dR: ctx.createDelay(4), lpL: ctx.createBiquadFilter(), lpR: ctx.createBiquadFilter(),
    fbL: ctx.createGain(), fbR: ctx.createGain(), merge: ctx.createChannelMerger(2), wet: ctx.createGain(), ping: null, open: false,
  };
  n.cut.type = 'highpass';
  n.cut.frequency.value = 300;
  [n.lpL, n.lpR].forEach(f => { f.type = 'lowpass'; f.frequency.value = 4500; f.Q.value = 0.5; });
  n.mono.gain.value = 0.5;
  n.wet.gain.value = 0;
  send.connect(n.cut);
  n.in.connect(n.split);
  n.merge.connect(n.wet).connect(out);
  return n;
}
function routeDelay(n, ping) {
  if (n.ping === ping) return;
  [n.split, n.mono, n.dL, n.dR, n.lpL, n.lpR, n.fbL, n.fbR].forEach(x => x.disconnect());
  n.dL.connect(n.merge, 0, 0);
  n.dR.connect(n.merge, 0, 1);
  n.dL.connect(n.lpL).connect(n.fbL);
  n.dR.connect(n.lpR).connect(n.fbR);
  if (ping) {
    n.split.connect(n.mono, 0); n.split.connect(n.mono, 1); n.mono.connect(n.dL);
    n.fbL.connect(n.dR); n.fbR.connect(n.dL); // esquerda -> direita -> esquerda...
  } else {
    n.split.connect(n.dL, 0); n.split.connect(n.dR, 1);
    n.fbL.connect(n.dL); n.fbR.connect(n.dR);
  }
  n.ping = ping;
}
// Desligar só fecha a entrada: os ecos que já estão soando terminam sozinhos, sem corte seco.
function openDelay(n, on) {
  if (on === n.open) return;
  if (on) n.cut.connect(n.in); else n.cut.disconnect();
  n.open = on;
}

// Tempos que seguem o andamento. glide: desliza (mexendo no BPM com o som tocando, o eco muda de tom de leve,
// como numa fita) em vez de pular e estalar.
function applyTimes(now = false) {
  if (!fx) return;
  const t = fx.ctx.currentTime, b = beatSec(), f = state.fx;
  const put = (p, v) => (now ? (p.value = v) : p.setTargetAtTime(v, t, 0.04));
  const d = Math.min(3.9, NOTE_BEATS[f.dlNote] * b);
  put(fx.dl.dL.delayTime, d);
  put(fx.dl.dR.delayTime, d);
  put(fx.pre.delayTime, f.rvPre === 'short' ? 0.022 : Math.min(1.9, PRE_BEATS[f.rvPre] * b));
}

function applyFx(now = false) {
  if (!fx) return;
  const t = fx.ctx.currentTime, tc = now ? 0.001 : 0.08, f = state.fx, rv = f.reverb, dl = f.delay;
  wire(fx.slots.room);
  wire(fx.slots.hall);
  routeDelay(fx.dl, !!f.dlPing);
  openDelay(fx.dl, dl);
  fx.wet.gain.setTargetAtTime(rv && !f.hall ? WET * wetOf(f.rvMix) : 0, t, tc);
  fx.hallWet.gain.setTargetAtTime(rv && f.hall ? WET * wetOf(f.rvMix) : 0, t, tc);
  fx.dry.gain.setTargetAtTime((rv ? DRY * dryOf(f.rvMix) : 1) * (dl ? dryOf(f.dlMix) : 1), t, tc);
  if (dl) fx.dl.wet.gain.setTargetAtTime(DL_WET * wetOf(f.dlMix), t, tc); // desligado, o volume fica: a cauda acaba
  fx.dl.fbL.gain.setTargetAtTime(f.dlFb, t, tc);
  fx.dl.fbR.gain.setTargetAtTime(f.dlFb, t, tc);
  fx.tone.gain.setTargetAtTime(TONE[f.speed] || 0, t, tc);
  applyTimes(now);
}

on('fx', () => applyFx());
on('fxp', () => applyFx());
on('tempo', () => applyTimes());
on('style', () => applyTimes());
