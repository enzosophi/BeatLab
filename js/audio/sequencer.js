// Relógio do sequenciador. Agenda as notas ~120 ms à frente com o relógio do áudio
// (preciso), e avisa a interface qual passo está tocando com o evento 'step'.
import { A, initAudio } from './context.js';
import { VOICES, RELEASE, resetBass } from './voices.js';
import { resetKeys } from './keys.js';
import { playSample } from './samples.js';
import { lowTo } from './channels.js';
import { state, style, bank, bankOf, introOf, pattern, steps, onMesa, lowAt, isOn, autoOf, played, sourceOf, lengthFrom, stepDur, tuneOf, stepTuneAt, speedCents, artAt, rateOf, on, emit } from '../state.js';
import { ROWS, isMel, rowOf } from '../data/rows.js';

const LOOKAHEAD = 0.12; // segundos agendados à frente
const TICK_MS = 25;     // de quanto em quanto tempo o agendador roda

let playing = false, cur = 0, tick = 0, nextT = 0, timer = null, queue = [], warm = false; // tick: passos desde o Play, sem voltar a zero
export const isPlaying = () => playing;

// Usa o sample do banco escolhido; se não houver (ou ainda não carregou), sintetiza.
function voice(row, t, s, v, len) {
  if (!playSample(row, t, s, v, len)) VOICES[row](t, s, v, len);
}

// Toca um instrumento no tempo t (por `len` segundos, se for som contínuo). Nos que aceitam roll, v = 2, 3 ou 4 divide o passo
// (`sd`, a duração do passo dele). A afinação do instrumento, a do passo `step` e a do modo de velocidade
// (nightcore, slowed...) valem para tudo o que a voz criar agora.
export function trigger(row, t, v, len, sd = stepDur(), step = -1) {
  const s = { ...style(), ...bankOf(row).syn }; // cada instrumento pode usar um kit diferente (Mixer)
  t += s.lag?.[row] || 0;
  A.cents = tuneOf(row) + stepTuneAt(row, step) + speedCents();
  A.art = artAt(row, step); // bend, slide ou vibrato da Guitarra solo
  try {
    if (rowOf(row).roll && v > 1) {
      const d = sd / v;
      for (let i = 0; i < v; i++) voice(row, t + i * d, s, i ? 0.75 : 1);
    } else {
      voice(row, t, s, v, len);
    }
  } finally {
    A.cents = 0;
    A.art = '';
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
  trigger(row, A.ctx.currentTime + 0.02, v, undefined, undefined, s);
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
  trigger(k, t, v, len + REST, undefined, src);
  held[k] = { src, v, until: t + len };
}

// Instrumento com BPM próprio: os passos dele que caem dentro deste passo da mesa, cada um na sua hora.
// Ele dá a volta nos passos sozinho (a intro dele também toca uma vez só); o swing não vale para ele.
function ownSteps(k, r, sd) {
  const n = steps(), i0 = introOf(), a = Math.ceil(tick * r - 1e-9), b = Math.ceil((tick + 1) * r - 1e-9);
  for (let j = a; j < b; j++) {
    const s = j < i0 ? j : i0 + (j - i0) % (n - i0), t = nextT + (j / r - tick) * sd, v = played(k, s);
    lowTo(k, lowAt(k, s), t);
    queue.push({ row: k, step: s, t });
    if (isOn(k, v)) trigger(k, t, v, autoOf(k) === 'hold' ? lengthFrom(k, s) * sd / r + REST : undefined, sd / r, s);
  }
}

function schedule() {
  while (nextT < A.ctx.currentTime + LOOKAHEAD) {
    const i0 = introOf();
    if (cur >= steps()) cur = i0; // a mesa pode ter encolhido
    // 'intro' marca o começo da música quando há intro; 'bar', o começo de cada volta do loop (o loop do
    // gravador emenda aí). Sem intro, a primeira volta já começa no passo 1.
    if (!cur && i0) emit('intro', nextT);
    if (cur === i0) emit('bar', nextT);
    const sd = stepDur(), swingDelay = cur % 2 ? (state.swing / 100) * sd : 0;
    const t = nextT + swingDelay;
    ROWS.forEach(({ k }) => {
      const r = onMesa(k) ? rateOf(k) : 1, hold = onMesa(k) && r === 1 && autoOf(k) === 'hold';
      if (!hold) drop(k, t);
      if (!onMesa(k)) return;
      if (r !== 1) return ownSteps(k, r, sd);
      lowTo(k, lowAt(k, cur), t);
      if (hold) return holdStep(k, t);
      const v = played(k, cur);
      if (isOn(k, v)) trigger(k, t, v, undefined, undefined, cur);
    });
    queue.push({ step: cur, t });
    queue.sort((a, b) => a.t - b.t);
    nextT += sd;
    cur = cur + 1 >= steps() ? i0 : cur + 1; // depois do fim, volta para o primeiro passo depois da intro
    tick++;
  }
}

function frame() {
  if (!playing) return;
  while (queue.length && queue[0].t <= A.ctx.currentTime) {
    const q = queue.shift();
    if (q.row) emit('rowstep', q); else emit('step', q.step);
  }
  requestAnimationFrame(frame);
}

export function start() {
  initAudio();
  resetBass();
  resetKeys();
  playing = true; cur = 0; tick = 0; queue = []; held = {};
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
