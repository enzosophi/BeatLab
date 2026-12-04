// Modo DJ: efeitos de performance na música inteira, depois do reverb e do delay e antes do master.
//   entrada ─> seco ───────────────────────────────┐
//   entrada ─> [porta] -> eco curto <-> volta ─> repetição ─┼─> soma -> [filtro DJ: passa-baixas ou passa-altas] -> saída
//   entrada ─> atraso variável -> abafador ─> fita ───┘
// Beat repeat (stutter): um atraso guarda sempre o último pedaço da música (1/4, 1/8, 1/16 ou 1/32 do andamento).
// Segurando o botão, a entrada fecha e o pedaço fica dando voltas; a música continua andando por baixo, calada, e
// volta no tempo certo ao soltar. Tocando, a repetição começa na próxima divisão da batida, para o pedaço começar
// junto com uma batida.
// Tape stop: o atraso vai crescendo cada vez mais rápido, o que faz o som desacelerar e afundar o tom até parar,
// como a fita (ou o disco) perdendo a força. Soltando, a música volta na hora.
// Tudo isso é feito com atrasos e ganhos do próprio navegador: parado, custa quase nada.
import { state, on, beatSec } from '../state.js';
import { gridAfter } from './sequencer.js';

export const REP_BEATS = { 4: 1, 8: 0.5, 16: 0.25, 32: 0.125 };
export const TAPE_SEC = 1.1; // quanto demora para parar
const FADE = 0.004;

let P = null;

// Num laço de realimentação o navegador soma um bloco de áudio ao atraso (128 amostras no Chrome). Sem descontar,
// cada volta do Repeat chegaria ~3 ms atrasada e o pedaço escorregaria para fora do tempo. Medido logo abaixo.
let extra = 128;
(async () => {
  try {
    const sr = 48000, c = new OfflineAudioContext(1, 4096, sr), b = c.createBuffer(1, 4096, sr), s = c.createBufferSource();
    const sum = c.createGain(), d = c.createDelay(1), fb = c.createGain();
    b.getChannelData(0)[0] = 1;
    s.buffer = b;
    d.delayTime.value = 1000 / sr;
    fb.gain.value = 0.5;
    s.connect(sum);
    sum.connect(d).connect(fb).connect(sum);
    sum.connect(c.destination);
    s.start();
    const x = (await c.startRendering()).getChannelData(0), at = x.findIndex((v, i) => i > 10 && Math.abs(v) > 0.1);
    if (at > 0) extra = at - 1000;
  } catch { /* fica com o valor do Chrome */ }
})();

export function buildPerf(ctx, dest) {
  const g = v => { const n = ctx.createGain(); n.gain.value = v; return n; };
  const p = {
    ctx, in: g(1), dry: g(1), sum: g(1), out: g(1),
    gate: g(1), rep: ctx.createDelay(2), rsum: g(1), loop: ctx.createDelay(2), fb: g(0), repWet: g(0),
    tape: ctx.createDelay(2), tapeLp: ctx.createBiquadFilter(), tapeWet: g(0),
    lp: null, hp: null, shape: null, repOn: false, tapeOn: false, // shape null: liga o caminho na primeira vez
  };
  p.tapeLp.type = 'lowpass';
  p.tapeLp.frequency.value = 20000;
  p.tapeLp.detune.value = 0;
  p.tape.delayTime.value = 0;
  p.in.connect(p.dry).connect(p.sum);
  // O primeiro pedaço sai do `rep` (atraso exato); as voltas seguintes, do laço `loop` (atraso menos o bloco extra).
  p.in.connect(p.gate).connect(p.rep).connect(p.rsum).connect(p.repWet).connect(p.sum);
  p.rsum.connect(p.loop).connect(p.fb).connect(p.rsum);
  p.in.connect(p.tape).connect(p.tapeLp).connect(p.tapeWet).connect(p.sum);
  p.out.connect(dest);
  P = p;
  wireFilter();
  setRepLen();
  return p;
}

// A exportação monta outra cadeia (offline) e depois devolve a de verdade.
export const adoptPerf = p => { P = p; };

const repLen = () => Math.min(1.9, REP_BEATS[state.dj.rep] * beatSec());
function setRepLen() {
  if (!P || P.repOn) return; // durante a repetição o pedaço não muda de tamanho
  const L = repLen(), now = P.ctx.currentTime;
  P.rep.delayTime.setValueAtTime(L, now);
  P.loop.delayTime.setValueAtTime(Math.max(128, L * P.ctx.sampleRate - extra) / P.ctx.sampleRate, now);
}

export function repeatOn() {
  if (!P || P.repOn) return;
  const now = P.ctx.currentTime, steps = REP_BEATS[state.dj.rep] * 4;
  const t = Math.max(now, gridAfter(now + 0.01, steps) ?? now); // parado: na hora
  P.repOn = true;
  P.gate.gain.setValueAtTime(0, t);   // fecha a entrada: o que já está no atraso fica dando voltas
  P.fb.gain.setValueAtTime(1, t + repLen()); // a primeira volta começa quando o primeiro pedaço termina
  P.dry.gain.setTargetAtTime(0, t, FADE);
  P.repWet.gain.setTargetAtTime(1, t, FADE);
}
export function repeatOff() {
  if (!P || !P.repOn) return;
  const now = P.ctx.currentTime;
  [P.gate.gain, P.fb.gain, P.dry.gain, P.repWet.gain].forEach(a => a.cancelScheduledValues(now));
  P.dry.gain.setTargetAtTime(P.tapeOn ? 0 : 1, now, FADE);
  P.repWet.gain.setTargetAtTime(0, now, FADE);
  P.fb.gain.setValueAtTime(0, now + 0.03); // depois do fade: os restos do pedaço somem
  P.gate.gain.setValueAtTime(1, now + 0.03);
  P.repOn = false;
  setTimeout(setRepLen, 60);
}

export function tapeOn() {
  if (!P || P.tapeOn) return;
  const t = P.ctx.currentTime + 0.005, T = TAPE_SEC, N = 64, curve = new Float32Array(N);
  // Velocidade caindo em linha reta de 1 a 0: o atraso cresce como t²/2T (no fim, metade de T).
  for (let i = 0; i < N; i++) { const x = (i / (N - 1)) * T; curve[i] = (x * x) / (2 * T); }
  P.tapeOn = true;
  P.tape.delayTime.cancelScheduledValues(t);
  P.tape.delayTime.setValueCurveAtTime(curve, t, T);
  P.tapeLp.frequency.cancelScheduledValues(t);
  P.tapeLp.frequency.setValueAtTime(20000, t);
  P.tapeLp.frequency.exponentialRampToValueAtTime(220, t + T);
  // Com o atraso em zero a fita é igual ao seco: dá para trocar de um para o outro sem estalo.
  P.dry.gain.setValueAtTime(0, t);
  P.tapeWet.gain.setValueAtTime(1, t);
  P.tapeWet.gain.setTargetAtTime(0, t + T - 0.06, 0.02); // parou: silêncio até soltar
}
export function tapeOff() {
  if (!P || !P.tapeOn) return;
  const now = P.ctx.currentTime;
  [P.tape.delayTime, P.tapeLp.frequency, P.tapeWet.gain, P.dry.gain].forEach(a => a.cancelScheduledValues(now));
  P.tapeWet.gain.setTargetAtTime(0, now, FADE * 2);
  P.dry.gain.setTargetAtTime(P.repOn ? 0 : 1, now, FADE * 2);
  P.tape.delayTime.setValueAtTime(0, now + 0.04);
  P.tapeLp.frequency.setValueAtTime(20000, now + 0.04);
  P.tapeOn = false;
}

// Filtro de DJ num botão só: no meio desligado; para a esquerda passa-baixas (abafa), para a direita passa-altas
// (tira o grave). Os filtros só entram no caminho fora do meio.
export const DJ_DEAD = 0.03;
export const lpHz = f => 20000 * (150 / 20000) ** Math.min(1, -f); // f de 0 a −1
export const hpHz = f => 20 * (8000 / 20) ** Math.min(1, f);       // f de 0 a +1
function wireFilter() {
  if (!P) return;
  const f = state.dj.filter, shape = f < -DJ_DEAD ? 'l' : f > DJ_DEAD ? 'h' : '', ctx = P.ctx;
  if (shape !== P.shape) {
    P.sum.disconnect();
    P.lp?.disconnect();
    P.hp?.disconnect();
    const mk = type => { const b = ctx.createBiquadFilter(); b.type = type; b.Q.value = 1.1; b.detune.value = 0; return b; };
    if (shape === 'l') { P.lp ||= mk('lowpass'); P.lp.frequency.value = lpHz(f); P.sum.connect(P.lp).connect(P.out); }
    else if (shape === 'h') { P.hp ||= mk('highpass'); P.hp.frequency.value = hpHz(f); P.sum.connect(P.hp).connect(P.out); }
    else P.sum.connect(P.out);
    P.shape = shape;
    return;
  }
  const now = ctx.currentTime;
  if (shape === 'l') P.lp.frequency.setTargetAtTime(lpHz(f), now, 0.015);
  if (shape === 'h') P.hp.frequency.setTargetAtTime(hpHz(f), now, 0.015);
}

on('dj', key => { if (key === 'filter') wireFilter(); if (key === 'rep') setRepLen(); });
on('tempo', setRepLen);
on('fx', setRepLen); // modos de velocidade mudam o andamento
on('style', setRepLen);
