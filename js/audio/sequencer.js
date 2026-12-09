// Relógio do sequenciador. Agenda as notas ~120 ms à frente com o relógio do áudio
// (preciso), e avisa a interface qual passo está tocando com o evento 'step'.
import { A, initAudio } from './context.js';
import { VOICES, RELEASE, resetBass, TIMBRE_VOICES } from './voices.js';
import { HAND_VOICES, HAND_RELEASE } from './mysynth.js';
import { resetKeys } from './keys.js';
import { playSample } from './samples.js';
import { lowTo, velTo, duckFrom, chan } from './channels.js';
import { state, style, bank, bankOf, introOf, pattern, steps, onMesa, lowAt, isOn, autoOf, played, sourceOf, lengthFrom, stepDur, tuneOf, stepTuneAt, pitchCents, usesSyn, artAt, rateOf, lenAt, heldLen, sizable, velAt, smpOf, songMode, toneOf, timbreOf, keyShift, arrOf, curPart, partsOf, selectPart, on, emit } from '../state.js';
import { ROWS, PACK_ROWS, isMel, rowOf } from '../data/rows.js';

const LOOKAHEAD = 0.12; // segundos agendados à frente
const TICK_MS = 25;     // de quanto em quanto tempo o agendador roda

let playing = false, cur = 0, tick = 0, nextT = 0, timer = null, queue = [], warm = false; // tick: passos desde o Play, sem voltar a zero
export const isPlaying = () => playing;
// Próxima divisão da batida a partir de t (em passos: 4 = um tempo, 0,5 = meia semicolcheia), sem o swing.
// Parado devolve null. O modo DJ usa para o beat repeat começar junto com uma batida.
// Beat repeat (Modo DJ): enquanto a repetição toca, o sequenciador fica calado de `muteFrom` até `muteTo` (os passos
// continuam andando, então a música volta no tempo certo). Só o sequenciador cala: os pads tocados por cima soam.
let muteFrom = Infinity, muteTo = Infinity;
export function silence(from = Infinity, to = Infinity) { muteFrom = from; muteTo = to; }
// Hora do próximo passo que ainda não foi agendado (o que vem antes já está marcado no áudio). Parado: null.
export const schedEnd = () => (playing ? nextT : null);

export function gridAfter(t, every) {
  if (!playing) return null;
  const sd = stepDur(), k = Math.ceil(((t - nextT) / sd + tick) / every - 1e-6) * every;
  return nextT + (k - tick) * sd;
}

// ---- partes e arranjo. `pos` = bloco do arranjo tocando agora e qual repetição dele (modo arranjo);
// `pending` = parte pedida no modo repetir, que entra quando a parte atual terminar; `jump` = bloco pedido no arranjo.
let pos = null, pending = null, jump = null;
export const pendingPart = () => pending;
export const arrPos = () => (playing && songMode() ? pos : null);

// Escolher uma parte: parado, abre na hora. Tocando no modo repetir, ela entra no fim da volta, sem quebrar o
// ritmo. Tocando no modo arranjo, quem manda é a linha do tempo (veja jumpTo).
export function cuePart(i) {
  if (!playing) return selectPart(i);
  if (songMode()) return;
  pending = i === curPart() ? null : i;
  emit('part');
}
// Pular para um bloco do arranjo: entra no fim da parte que está tocando.
export function jumpTo(j) {
  if (!playing || !songMode()) return;
  jump = j;
  emit('part');
}
export const pendingJump = () => jump;

// Fim da parte que está tocando: decide qual parte vem e de qual passo ela começa.
function partEnd(i0) {
  if (songMode()) {
    const a = arrOf();
    if (jump !== null && jump < a.length) { pos = { i: jump, rep: 0 }; jump = null; }
    else {
      if (!pos || pos.i >= a.length) { // o modo arranjo foi ligado tocando, ou o bloco sumiu
        const j = a.findIndex(b => b.part === curPart());
        pos = j < 0 ? { i: a.length - 1, rep: Infinity } : { i: j, rep: 0 };
      }
      if (++pos.rep >= a[Math.min(pos.i, a.length - 1)].times) pos = { i: (pos.i + 1) % a.length, rep: 0 };
    }
    pending = null;
    selectPart(a[pos.i].part, true);
    queue.push({ part: true, arr: { ...pos }, t: nextT });
    return 0;
  }
  pos = null;
  if (pending !== null && pending < partsOf().length) {
    selectPart(pending, true);
    pending = null;
    queue.push({ part: true, t: nextT });
    return introOf(); // a intro não volta: a parte nova entra depois dela
  }
  pending = null;
  return i0;
}

// Usa o sample do banco escolhido; se não houver (ou ainda não carregou), sintetiza. Montado à mão: o synth do painel.
function voice(row, t, s, v, len) {
  if (HAND_VOICES[row] && usesSyn(row)) return HAND_VOICES[row](t, s, v, len);
  const tv = TIMBRE_VOICES[row]?.[timbreOf(row)]; // timbre do Mixer: vale por cima do kit
  if (tv) return tv(t, s, v, len);
  if (!playSample(row, t, s, v, len)) VOICES[row](t, s, v, len);
}

// Toca um instrumento no tempo t (por `len` segundos, se for som contínuo). Nos que aceitam roll, v = 2, 3 ou 4 divide o passo
// (`sd`, a duração do passo dele). A afinação do instrumento, a do passo `step` e a do modo de velocidade
// (nightcore, slowed...) valem para tudo o que a voz criar agora.
export function trigger(row, t, v, len, sd = stepDur(), step = -1) {
  const s = { ...style(), ...bankOf(row).syn }; // cada instrumento pode usar um kit diferente (Mixer)
  t += s.lag?.[row] || 0;
  A.cents = tuneOf(row) + stepTuneAt(row, step) + pitchCents(); // + afinação master e nightcore / slowed
  if (rowOf(row).mel === 'acorde') A.cents += keyShift() * 100; // os acordes são notas fixas: o Tom entra na afinação
  A.art = artAt(row, step); // bend, slide ou vibrato da Guitarra solo
  velTo(row, velAt(row, step), t); // força da nota (piano roll)
  duckFrom(row, t, isMel(row) ? velAt(row, step) : Math.min(1, v)); // sidechain dos canais que usam este como gatilho
  const keep = chan(row), hit = !(rowOf(row).roll && v > 1) && !rowOf(row).hold && drumLen(row, step, sd);
  if (hit) gate(row, t, hit);
  const tn = !usesSyn(row) && toneOf(row);
  if (tn?.on) shape(row, t, len ?? (hit || (step >= 0 ? lengthFrom(row, step) * sd - 0.008 : sd)), tn);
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
    A.hold = 0;
    A.ch[row] = keep;
  }
}

// Som de batida com duração escolhida (puxando a borda do passo): a voz estica a cauda até o fim da nota (A.hold) e
// passa por um portão que fecha nessa hora. Assim a nota curta corta o som e a longa deixa ele soar, como no FL Studio.
// Sample não estica além do que o arquivo tem: na nota longa ele só toca inteiro.
function drumLen(k, s, sd) {
  if (s < 0 || !sizable(k) || !lenAt(k, s)) return 0;
  return heldLen(k, s) * sd - 0.008;
}
function gate(k, t, len) {
  const ch = A.ch[k], into = dest => {
    const g = A.ctx.createGain();
    g.gain.setValueAtTime(1, t + len);
    g.gain.setTargetAtTime(0, t + len, 0.012);
    g.connect(dest);
    return g;
  };
  const gin = into(ch.in);
  A.ch[k] = { ...ch, in: gin, drive: ch.drive === ch.in ? gin : into(ch.drive) };
  A.hold = len;
}

// Cartão Som do Mixer (instrumentos que não são synth): cada nota passa por um ganho próprio que cai até o Sustain
// em cerca de Decay segundos e, quando a nota acaba (`end` segundos depois de t), some em cerca de Release. Como cada
// nota tem o seu, acordes e notas que se sobrepõem não se atrapalham.
function shape(k, t, end, o) {
  const ch = A.ch[k], into = dest => {
    const g = A.ctx.createGain(), G = g.gain;
    G.setValueAtTime(1, t);
    if (o.s < 1) G.setTargetAtTime(o.s, t, o.d / 3); // ~95% do caminho em `d`
    G.setTargetAtTime(0, t + Math.max(0.005, end), o.r / 3);
    g.connect(dest);
    return g;
  };
  const gin = into(ch.in);
  A.ch[k] = { ...ch, in: gin, drive: ch.drive === ch.in ? gin : into(ch.drive) };
}

// Toca um som avulso (prateleira, nome da linha, clique num passo parado), com o grave do passo `s`.
export function audition(row, v = isMel(row) ? 0 : 1, s = (pattern()[row] || []).findIndex(x => isOn(row, x))) {
  if (rendering) return;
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

// Duração escolhida no piano roll (só nos sons que conseguem segurar a nota); sem ela, cada som usa a sua.
// Termina um tiquinho antes do passo seguinte, para a nota de depois atacar de novo.
// No Sampler em Loop, sem duração escolhida, o trecho repete até a próxima nota da linha.
function noteLen(k, s, sd) {
  if (!isOn(k, pattern()[k][s])) return undefined;
  if (lenAt(k, s) && rowOf(k).hold) return lenAt(k, s) * sd - 0.012;
  return rowOf(k).smp && smpOf(k).loop ? lengthFrom(k, s) * sd - 0.012 : undefined;
}

// ---- som contínuo: o que cada instrumento está segurando
let held = {};
const REST = 0.06; // sobra no fim, para emendar na nota seguinte sem buraco
function drop(k, t) {
  if (held[k]) { RELEASE[k]?.(t); HAND_RELEASE[k]?.(t); } // os dois: pode ter trocado de som no meio da nota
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
    if (isOn(k, v)) trigger(k, t, v, autoOf(k) === 'hold' ? lengthFrom(k, s) * sd / r + REST : noteLen(k, s, sd / r), sd / r, s);
  }
}

function schedule() {
  while (nextT < A.ctx.currentTime + LOOKAHEAD) step1();
}

// Um passo da mesa: agenda as notas dele em nextT e anda para o próximo.
function step1() {
  const i0 = introOf();
  if (cur >= steps()) cur = i0; // a mesa pode ter encolhido
  // 'intro' marca o começo da música quando há intro; 'bar', o começo de cada volta do loop (o loop do
  // gravador emenda aí). Sem intro, a primeira volta já começa no passo 1.
  // Exportando, ninguém ouve esses avisos: o gravador e o loop são do áudio de verdade.
  if (!cur && i0 && !rendering) emit('intro', nextT);
  // No modo arranjo, a volta é o arranjo inteiro: 'bar' só no começo do primeiro bloco.
  if (cur === i0 && !rendering && (!songMode() || !pos || (!pos.i && !pos.rep))) emit('bar', nextT);
  // Swing: as semicolcheias do contratempo (passos pares na tela) atrasam uma fração do passo, de 0 a 75%.
  const sd = stepDur(), swingDelay = cur % 2 ? (Math.min(75, state.swing) / 100) * sd : 0;
  const t = nextT + swingDelay;
  const rows = PACK_ROWS.length ? ROWS.concat(PACK_ROWS.filter(r => onMesa(r.k))) : ROWS; // de pacote, só os da mesa
  if (nextT >= muteFrom - 1e-6 && nextT < muteTo - 1e-6) rows.forEach(({ k }) => drop(k, t)); // calado pelo Repeat
  else rows.forEach(({ k }) => {
    const r = onMesa(k) ? rateOf(k) : 1, hold = onMesa(k) && r === 1 && autoOf(k) === 'hold';
    if (!hold) drop(k, t);
    if (!onMesa(k)) return;
    if (r !== 1) return ownSteps(k, r, sd);
    lowTo(k, lowAt(k, cur), t);
    if (hold) return holdStep(k, t);
    const v = played(k, cur);
    if (isOn(k, v)) trigger(k, t, v, noteLen(k, cur, sd), undefined, cur);
  });
  if (cur % 4 === 0) duckFrom('lfo', nextT); // sidechain "No tempo (LFO)": um pulso em cada tempo (passos 1, 5, 9, 13...)
  queue.push({ step: cur, t });
  queue.sort((a, b) => a.t - b.t);
  nextT += sd;
  cur = cur + 1 >= steps() ? partEnd(i0) : cur + 1; // depois do fim, volta para o primeiro passo depois da intro (ou troca de parte)
  tick++;
}

// ---- exportar: o sequenciador toca a música do começo num contexto offline (A já aponta para ele), tão rápido
// quanto o computador aguentar. As notas são agendadas aos pedaços (a cada 2 s do áudio, com o contexto pausado),
// para não criar milhares de sons de uma vez. total = quantos passos tocam; devolve o áudio pronto.
let rendering = false;
export const isRendering = () => rendering;
export async function renderSteps(c, total, onProgress) {
  const keep = { cur, tick, nextT, queue, held, pos, pending, jump, part: curPart() };
  rendering = true; playing = true;
  cur = 0; tick = 0; queue = []; held = {}; pending = null; jump = null; pos = null;
  resetBass(0);
  resetKeys(0);
  if (songMode()) { pos = { i: 0, rep: 0 }; selectPart(arrOf()[0].part, true); }
  nextT = 0.05;
  const end = nextT + total * stepDur(), CH = 2, len = c.length / c.sampleRate;
  const run = until => {
    while (tick < total && nextT < until) step1();
    if (tick >= total) Object.keys(held).forEach(k => drop(k, end)); // fim da música: solta as notas seguradas
  };
  try {
    run(CH + 0.5);
    for (let t = CH; t < len - 0.05; t += CH) {
      c.suspend(t).then(() => { run(t + CH + 0.5); onProgress?.(t / len); queue = []; c.resume(); });
    }
    return await c.startRendering();
  } finally {
    ({ cur, tick, nextT, queue, held, pos, pending, jump } = keep);
    queue = []; held = {};
    playing = false; rendering = false;
    selectPart(keep.part, true);
    emit('pattern');
    emit('part');
  }
}

// A tela acompanha só o passo mais recente (e o mais recente de cada linha com BPM próprio). Com a aba escondida o
// navegador para os quadros e os passos se acumulam: sem isso, a volta despejaria centenas de uma vez e travaria.
function frame() {
  if (!playing) return;
  let step = null, part = false, arr;
  const rows = {};
  while (queue.length && queue[0].t <= A.ctx.currentTime) {
    const q = queue.shift();
    if (q.part) { part = true; if (q.arr) arr = q.arr; } else if (q.row) rows[q.row] = q; else step = q.step;
  }
  // A troca de parte já valeu para o som (~0,1 s antes); a tela troca agora, junto com o que se ouve.
  if (part) { emit('pattern'); emit('part'); }
  if (arr) emit('arrpos', arr);
  Object.values(rows).forEach(q => emit('rowstep', q));
  if (step !== null) emit('step', step);
  requestAnimationFrame(frame);
}

export function start() {
  if (rendering) return;
  initAudio();
  resetBass();
  resetKeys();
  playing = true; cur = 0; tick = 0; queue = []; held = {}; pending = null; jump = null; pos = null;
  silence();
  // No modo arranjo o Play começa do primeiro bloco.
  if (songMode()) { pos = { i: 0, rep: 0 }; selectPart(arrOf()[0].part); }
  nextT = A.ctx.currentTime + (warm ? 0.06 : 0.25); // na primeira vez o áudio ainda está acordando
  warm = true;
  schedule();
  timer = setInterval(schedule, TICK_MS);
  requestAnimationFrame(frame);
  emit('play', true);
  if (pos) emit('arrpos', pos);
}

export function stop() {
  playing = false;
  clearInterval(timer);
  silence();
  const late = queue.some(q => q.part) || pending !== null; // troca de parte que a tela ainda não mostrou
  if (pending !== null) selectPart(pending, true); // parou antes da parte pedida entrar: ela fica aberta
  queue = []; pending = null; jump = null; pos = null;
  if (late) { emit('pattern'); emit('part'); }
  Object.keys(held).forEach(k => drop(k, A.ctx.currentTime));
  emit('step', -1);
  emit('play', false);
  emit('arrpos', null);
}

export const toggle = () => (playing ? stop() : start());

on('style', () => (held = {})); // trocar de disco já solta as notas
on('hand', k => { if (held[k] && A.ctx) drop(k, A.ctx.currentTime); }); // trocou de som no meio da nota: o próximo passo ataca o novo
