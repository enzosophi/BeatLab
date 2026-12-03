// Loop: grava uma volta inteira da mesa (ou do microfone) e toca de novo a cada volta, como uma camada.
// Gravar de novo soma outra camada por cima, então dá para mudar a mesa e ir empilhando sons sem ficar preso
// aos passos. A camada nova começa e termina na virada da volta, para emendar sem pulo.
// Fases: off → armed (espera o Play) ou wait (espera a próxima volta) → rec → off.
import { A, initAudio } from './context.js';
import { isPlaying } from './sequencer.js';
import { makeTap } from './recorder.js';
import { state, steps, introOf, stepDur, speedRate, on, emit } from '../state.js';

let layers = [], phase = 'off', src = 'mesa', cap = null, tapped = null, live = [], bars = [];
let inMix = null, inMic = null, mic = null, out = null;
export const loopState = () => ({ phase, layers: layers.length, src, secs: layers.at(-1)?.duration || 0 });
const say = () => emit('loop', loopState());
const cycle = () => (steps() - introOf()) * stepDur(); // a intro toca uma vez só e fica fora do loop

// A entrada do gravador do loop: a mesa (antes do volume) ou o microfone. O loop toca no mesmo `mix`.
async function build() {
  initAudio();
  await A.ctx.resume();
  out = A.ctx.createGain();
  out.gain.value = state.loopVol ?? 0.9;
  out.connect(A.mix);
  const verb = A.ctx.createGain(); // o loop gravado também ganha reverb (um pouco menos: ele já traz o bumbo junto)
  verb.gain.value = 0.5;
  out.connect(verb).connect(A.send);
  inMix = A.ctx.createGain();
  inMic = A.ctx.createGain();
  inMic.gain.value = 0;
  const join = A.ctx.createGain();
  A.mix.connect(inMix).connect(join);
  inMic.connect(join);
  await makeTap(join, take);
}

// O microfone sem os tratamentos de chamada (eles cortam o grave e mexem no volume).
async function openMic() {
  if (mic) return;
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  mic = A.ctx.createMediaStreamSource(stream);
  mic.connect(inMic);
}

export function setSource(s) {
  if (phase !== 'off') return;
  src = s;
  say();
}

export async function recordLoop() {
  if (phase !== 'off') return cancel();
  await (tapped ||= build().catch(e => { tapped = null; throw e; }));
  if (src === 'mic') await openMic();
  inMix.gain.value = src === 'mesa' ? 1 : 0;
  inMic.gain.value = src === 'mic' ? 1 : 0;
  phase = isPlaying() ? 'wait' : 'armed';
  cap = { chunks: [], from: null, to: null };
  say();
}

function cancel() {
  phase = 'off';
  cap = null;
  say();
}

// Quanto o som do microfone chega atrasado: o que você ouve sai da caixa com atraso, e o que você toca
// entra no microfone com outro atraso.
const micLag = () => (A.ctx.outputLatency || A.ctx.baseLatency || 0.01) + 0.02;

function take(at, l, r) {
  if (!cap) return;
  cap.chunks.push({ at, l, r });
  if (cap.from === null) { while (cap.chunks.length > 4) cap.chunks.shift(); return; }
  const lag = src === 'mic' ? micLag() : 0, end = (at + l.length) / A.ctx.sampleRate;
  emit('loopsecs', Math.max(0, Math.min(end - lag, cap.to) - cap.from));
  if (end >= cap.to + lag) finish(lag);
}

function finish(lag) {
  const { chunks, from, to } = cap, sr = A.ctx.sampleRate, a = Math.round((from + lag) * sr), n = Math.round((to - from) * sr);
  cap = null;
  phase = 'off';
  const buf = A.ctx.createBuffer(2, n, sr), L = buf.getChannelData(0), R = buf.getChannelData(1);
  for (const c of chunks) {
    for (let i = Math.max(0, a - c.at); i < c.l.length && c.at + i < a + n; i++) {
      L[c.at + i - a] = c.l[i];
      R[c.at + i - a] = c.r[i];
    }
  }
  // Do microfone só vem a voz: a camada de antes entra junto. Da mesa, ela já foi gravada (estava tocando).
  const prev = layers.at(-1), pr = prev ? speedRate() / prev.speed : 1;
  if (src === 'mic' && prev) for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch), p = prev.getChannelData(ch);
    for (let i = 0; i < n; i++) d[i] += p[Math.floor(i * pr) % p.length];
  }
  buf.speed = speedRate(); // gravado em nightcore/slowed: se o modo mudar, o loop acompanha como uma fita
  layers.push(buf);
  say();
  emit('looped', layers.length);
  if (isPlaying()) joinNow();
}

// Toca a camada de cima na volta que começa em t; se a volta ficou maior que o loop, ele se repete até o fim dela.
// Se o modo de velocidade mudou desde a gravação, a camada toca mais rápida (ou mais lenta) e mais aguda (ou grave).
function playAt(t, offset = 0) {
  const buf = layers.at(-1), end = t + cycle();
  if (!buf) return;
  const pr = speedRate() / buf.speed, dur = buf.duration / pr;
  for (let at = t - offset; at < end - 0.005; at += dur) {
    if (at + dur <= t) continue;
    const s = A.ctx.createBufferSource();
    s.buffer = buf;
    s.playbackRate.value = pr;
    s.connect(out);
    s.start(Math.max(at, t), Math.max(0, t - at) * pr);
    s.stop(Math.min(at + dur, end));
    live.push(s);
    s.onended = () => live.splice(live.indexOf(s), 1);
  }
}
// Camada pronta no meio da volta: entra já, do ponto em que a volta está.
function joinNow() {
  hush();
  const now = A.ctx.currentTime + 0.03, start = bars.filter(b => b <= now).at(-1);
  if (start !== undefined) playAt(now, now - start);
}
function hush() {
  live.forEach(s => { try { s.stop(); } catch { /* já parou */ } });
  live = [];
}

export function undoLoop() {
  if (phase !== 'off' || !layers.length) return;
  layers.pop();
  if (isPlaying()) joinNow(); else hush();
  say();
}
export function clearLoop() {
  if (phase !== 'off') cancel();
  layers = [];
  hush();
  say();
}
export function setLoopVol(v) {
  state.loopVol = v;
  if (out) out.gain.setTargetAtTime(v, A.ctx.currentTime, 0.02);
}

on('bar', t => {
  bars = [...bars.filter(b => b > t - 60), t].slice(-4);
  if (cap && cap.from === null) {
    cap.from = t;
    cap.to = t + cycle();
    phase = 'rec';
    say();
  }
  if (layers.length) playAt(t);
});
on('play', playing => {
  if (playing) return;
  hush();
  bars = [];
  if (phase === 'wait' || phase === 'rec') cancel(); // parou no meio: a camada não vale
});
