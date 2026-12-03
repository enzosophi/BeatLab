// Relógio do sequenciador. Agenda as notas ~120 ms à frente com o relógio do áudio
// (preciso), e avisa a interface qual passo está tocando com o evento 'step'.
import { A, initAudio } from './context.js';
import { VOICES, RELEASE, resetBass } from './voices.js';
import { resetKeys } from './keys.js';
import { playSample } from './samples.js';
import { lowTo } from './channels.js';
import { state, style, bank, pattern, steps, onMesa, lowAt, isOn, autoOf, played, sourceOf, lengthFrom, stepDur, on, emit } from '../state.js';
import { ROWS, isMel, rowOf } from '../data/rows.js';

const LOOKAHEAD = 0.12; // segundos agendados à frente
const TICK_MS = 25;     // de quanto em quanto tempo o agendador roda

let playing = false, cur = 0, nextT = 0, timer = null, queue = [], warm = false;
export const isPlaying = () => playing;

// Usa o sample do banco escolhido; se não houver (ou ainda não carregou), sintetiza.
function voice(row, t, s, v, len) {
  if (!playSample(row, t, s, v)) VOICES[row](t, s, v, len);
}

// Toca um instrumento no tempo t (por `len` segundos, se for som contínuo). Nos que aceitam roll, v = 2, 3 ou 4 divide o passo.
export function trigger(row, t, v, len) {
  const s = { ...style(), ...bank().syn };
  t += s.lag?.[row] || 0;
  if (rowOf(row).roll && v > 1) {
    const d = stepDur() / v;
    for (let i = 0; i < v; i++) voice(row, t + i * d, s, i ? 0.75 : 1);
  } else {
    voice(row, t, s, v, len);
  }
}

// Toca um som avulso (prateleira, nome da linha, clique num passo parado), com o grave do passo `s`.
export function audition(row, v = isMel(row) ? 0 : 1, s = pattern()[row].findIndex(x => isOn(row, x))) {
  initAudio();
  if (!playing) lowTo(row, lowAt(row, Math.max(0, s)), A.ctx.currentTime + 0.02);
  if (!playing || row === 'bass') resetBass();
  if (row === 'keys') resetKeys();
  delete held[row]; // se estava segurando nota, o próximo passo retoma
  if (row === 'sidechain' && !playing) return pumpDemo();
  trigger(row, A.ctx.currentTime + 0.02, v);
}

// O Sidechain sozinho não tem som: parado, mostra o efeito com um acorde de synth pad e quatro bumbos.
function pumpDemo() {
  const s = { ...style(), ...bank().syn }, t = A.ctx.currentTime + 0.03, beat = stepDur() * 4;
  VOICES.synthpad(t, s, 0, beat * 4);
  for (let b = 0; b < 4; b++) { VOICES.kick(t + b * beat, s); VOICES.sidechain(t + b * beat, s); }
}

// ---- som contínuo: o que cada instrumento está segurando
let held = {};
const REST = 0.06; // sobra no fim, para emendar na nota seguinte sem buraco
function drop(k, t) {
  if (held[k]) RELEASE[k](t);
  delete held[k];
}
// Segura a nota acesa até a próxima. Confere a cada passo, então mexer na grade tocando já vale.
function holdStep(k, t) {
  const src = sourceOf(k, cur), h = held[k];
  if (src === null) return drop(k, t);
  const v = pattern()[k][src];
  if (h && cur !== src && h.src === src && h.v === v && t < h.until - 0.02) return;
  const len = lengthFrom(k, cur) * stepDur();
  trigger(k, t, v, len + REST);
  held[k] = { src, v, until: t + len };
}

function schedule() {
  while (nextT < A.ctx.currentTime + LOOKAHEAD) {
    if (cur >= steps()) cur = 0; // a mesa pode ter encolhido
    if (!cur) emit('bar', nextT);
    const swingDelay = cur % 2 ? (state.swing / 100) * stepDur() : 0;
    const t = nextT + swingDelay;
    ROWS.forEach(({ k }) => {
      const hold = onMesa(k) && autoOf(k) === 'hold';
      if (!hold) drop(k, t);
      if (!onMesa(k)) return;
      lowTo(k, lowAt(k, cur), t);
      if (hold) return holdStep(k, t);
      const v = played(k, cur);
      if (isOn(k, v)) trigger(k, t, v);
    });
    queue.push({ step: cur, t });
    nextT += stepDur();
    cur = (cur + 1) % steps();
  }
}

function frame() {
  if (!playing) return;
  while (queue.length && queue[0].t <= A.ctx.currentTime) emit('step', queue.shift().step);
  requestAnimationFrame(frame);
}

export function start() {
  initAudio();
  resetBass();
  resetKeys();
  playing = true; cur = 0; queue = []; held = {};
  nextT = A.ctx.currentTime + (warm ? 0.06 : 0.25); // na primeira vez o áudio ainda está acordando
  warm = true;
  schedule();
  timer = setInterval(schedule, TICK_MS);
  requestAnimationFrame(frame);
  emit('play', true);
}

export function stop() {
  playing = false;
  clearInterval(timer);
  queue = [];
  Object.keys(held).forEach(k => drop(k, A.ctx.currentTime));
  emit('step', -1);
  emit('play', false);
}

export const toggle = () => (playing ? stop() : start());

on('style', () => (held = {})); // trocar de disco já solta as notas
