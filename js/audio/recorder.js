// Gravador: copia as amostras que saem para a caixa de som e monta um arquivo WAV.
// Livre: grava até mandar parar. Com voltas: começa e termina exatamente na virada do loop, para emendar.
// Com a música parada, a gravação fica armada (fases: armed → rec) e só começa quando alguém aperta Play.
import { A, initAudio } from './context.js';
import { isPlaying } from './sequencer.js';
import { on, emit } from '../state.js';

const LAT = 0.006;    // atraso do compressor: o som sai esse tanto depois da hora marcada
const TAIL = 0.8;     // segundos a mais depois de parar, para a última nota soar até o fim
export const MAX = 300; // limite de uma gravação, em segundos

let rec = null, tap = null, module = null;
export const isRecording = () => !!rec;

const WORKLET = `registerProcessor('beatlab-tap', class extends AudioWorkletProcessor {
  constructor() { super(); this.n = 0; this.b = [new Float32Array(4096), new Float32Array(4096)]; }
  process([x]) {
    if (!this.n) this.at = currentFrame;
    const l = x[0], r = x[1] || l, m = 128;
    if (l) { this.b[0].set(l, this.n); this.b[1].set(r, this.n); } else this.b.forEach(b => b.fill(0, this.n, this.n + m));
    if ((this.n += m) === 4096) { this.port.postMessage({ at: this.at, l: this.b[0].slice(), r: this.b[1].slice() }); this.n = 0; }
    return true;
  }
});`;

// Escuta um nó de áudio e entrega blocos de amostras (com o quadro em que começam) para `take`.
// Sem AudioWorklet (página fora de https/localhost), usa o método antigo. Também usado pelo loop (looper.js).
export async function makeTap(source, take) {
  const ctx = A.ctx, mute = ctx.createGain();
  mute.gain.value = 0;
  mute.connect(ctx.destination);
  let node;
  if (ctx.audioWorklet) {
    await (module ||= (async () => { // o processador só pode ser registrado uma vez
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
      await ctx.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
    })().catch(e => { module = null; throw e; }));
    node = new AudioWorkletNode(ctx, 'beatlab-tap', { numberOfInputs: 1, numberOfOutputs: 1 });
    node.port.onmessage = e => take(e.data.at, e.data.l, e.data.r);
  } else {
    node = ctx.createScriptProcessor(4096, 2, 1);
    node.onaudioprocess = e => {
      const b = e.inputBuffer;
      take(Math.round(e.playbackTime * ctx.sampleRate) - 4096, b.getChannelData(0).slice(), b.getChannelData(1).slice());
    };
  }
  source.connect(node);
  node.connect(mute);
}
const buildTap = () => makeTap(A.out, take);

function take(at, l, r) {
  if (!rec) return;
  rec.chunks.push({ at, l, r });
  const now = (at + l.length) / A.ctx.sampleRate;
  if (rec.from === null) {
    while (rec.chunks.length > 4) rec.chunks.shift(); // ainda esperando a volta: guarda só o finzinho
    return;
  }
  rec.secs = Math.max(0, Math.min(now, rec.to ?? now) - rec.from);
  if (rec.to === null && rec.secs > MAX) rec.to = rec.from + MAX;
  if (rec.to !== null && now >= rec.to + LAT) return finish();
  emit('rec', { phase: 'rec', secs: rec.secs });
}

function finish() {
  const { chunks, from, to } = rec, sr = A.ctx.sampleRate;
  rec = null;
  const a = Math.round((from + LAT) * sr), n = Math.round((to - from) * sr);
  emit('rec', { phase: 'off' });
  if (n > 0) emit('recorded', { blob: wav(chunks, a, n, sr), secs: n / sr });
}

// WAV estéreo de 16 bits com as amostras a .. a+n.
function wav(chunks, a, n, sr) {
  const buf = new ArrayBuffer(44 + n * 4), d = new DataView(buf), pcm = new Int16Array(buf, 44);
  const text = (o, s) => [...s].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
  text(0, 'RIFF'); d.setUint32(4, 36 + n * 4, true); text(8, 'WAVEfmt '); d.setUint32(16, 16, true);
  d.setUint16(20, 1, true); d.setUint16(22, 2, true); d.setUint32(24, sr, true); d.setUint32(28, sr * 4, true);
  d.setUint16(32, 4, true); d.setUint16(34, 16, true); text(36, 'data'); d.setUint32(40, n * 4, true);
  const s16 = x => Math.max(-32768, Math.min(32767, Math.round(x * 32767)));
  for (const c of chunks) {
    for (let i = Math.max(0, a - c.at); i < c.l.length && c.at + i < a + n; i++) {
      const o = (c.at + i - a) * 2;
      pcm[o] = s16(c.l[i]);
      pcm[o + 1] = s16(c.r[i]);
    }
  }
  return new Blob([buf], { type: 'audio/wav' });
}

// loops = 0 grava livre; senão, quantas voltas. Com a música parada, fica armada esperando o Play.
export async function record(loops = 0) {
  if (rec) return;
  initAudio();
  await A.ctx.resume();
  await (tap ||= buildTap().catch(e => { tap = null; throw e; }));
  if (rec) return; // clicou duas vezes enquanto preparava
  const playing = isPlaying();
  rec = { chunks: [], loops, bars: 0, armed: !playing, from: playing && !loops ? A.ctx.currentTime : null, to: null, secs: 0 };
  emit('rec', { phase: rec.armed ? 'armed' : rec.from === null ? 'wait' : 'rec', secs: 0 });
}

export function stopRecording() {
  if (!rec) return;
  if (rec.from === null) cancel(); // ainda armada ou esperando a volta: desiste
  else rec.to ??= A.ctx.currentTime;
}

function cancel() {
  rec = null;
  emit('rec', { phase: 'off' });
}

// Com intro, a gravação armada começa junto com ela; a volta seguinte (a primeira do loop) não conta.
on('intro', t => {
  if (!rec || rec.to !== null || !rec.armed) return;
  rec.armed = false;
  rec.from = t;
  rec.bars = -1;
  emit('rec', { phase: 'rec', secs: 0 });
});
// O sequenciador avisa a hora exata em que cada volta começa.
on('bar', t => {
  if (!rec || rec.to !== null) return;
  rec.armed = false; // o Play começou a primeira volta
  if (rec.from === null) { rec.from = t; emit('rec', { phase: 'rec', secs: 0 }); }
  else if (rec.loops && ++rec.bars === rec.loops) rec.to = t;
});
on('play', playing => {
  if (playing || !rec || rec.to !== null || rec.armed) return;
  if (rec.from === null) return cancel();
  rec.to = Math.max(rec.from, A.ctx.currentTime) + TAIL;
});
