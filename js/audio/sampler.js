// Sampler: doze espaços (Sampler 1 a 12) que tocam um arquivo de áudio da própria pessoa. O arquivo é lido e
// decodificado no navegador (nada é enviado para fora). Cada espaço tem: trecho (início e fim), tocar ao contrário,
// One-shot (toca o trecho uma vez) ou Loop (repete o trecho enquanto a nota durar) e a nota original do sample,
// para ele seguir a melodia no tom da música. A afinação fina é a do painel Hz, como nos outros instrumentos.
import { A, initAudio } from './context.js';
import { smpOf, emit } from '../state.js';
import { ROWS, midiOf } from '../data/rows.js';
import { adsr } from './synth.js';

export const SMP_KEYS = ROWS.filter(r => r.smp).map(r => r.k);
export const MAX_MB = 40, MAX_SECS = 60; // acima disso o sample fica pesado na memória (60 s estéreo ≈ 21 MB)
const PEAKS = 600;   // colunas do desenho da onda
const FADE = 0.004;  // entrada e saída de cada nota, contra estalos

const slots = {};    // k -> { name, buf, rev, peaks, gain }
const playing = {};  // k -> [{ n, g }] notas soando (cada espaço corta a nota anterior, como um pad de sampler)
export const sampleOf = k => slots[k] || null;

// Pico de cada coluna (mínimo e máximo), calculado uma vez: desenhar a onda não percorre o áudio inteiro.
function peaksOf(buf) {
  const d = buf.getChannelData(0), d2 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : d, n = d.length;
  const out = new Float32Array(PEAKS * 2);
  let top = 0;
  for (let c = 0; c < PEAKS; c++) {
    let lo = 0, hi = 0;
    const a = Math.floor((c * n) / PEAKS), b = Math.max(a + 1, Math.floor(((c + 1) * n) / PEAKS));
    for (let i = a; i < b; i++) { const x = (d[i] + d2[i]) / 2; if (x < lo) lo = x; if (x > hi) hi = x; }
    out[c * 2] = lo; out[c * 2 + 1] = hi;
    top = Math.max(top, -lo, hi);
  }
  return { list: out, top: top || 1 };
}

function reversed(buf) {
  const r = A.ctx.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
  for (let c = 0; c < buf.numberOfChannels; c++) { const a = buf.getChannelData(c).slice(); a.reverse(); r.copyToChannel(a, c); }
  return r;
}

// Corta em MAX_SECS (o resto do arquivo não fica na memória).
function crop(buf) {
  const len = Math.min(buf.length, Math.round(MAX_SECS * buf.sampleRate));
  if (len === buf.length) return buf;
  const r = A.ctx.createBuffer(buf.numberOfChannels, len, buf.sampleRate);
  for (let c = 0; c < buf.numberOfChannels; c++) r.copyToChannel(buf.getChannelData(c).subarray(0, len), c);
  return r;
}

// Lê um File (do botão ou arrastado). Devolve { ok, msg }.
export async function loadFile(k, file) {
  if (!file) return { ok: false, msg: 'Nenhum arquivo.' };
  if (file.size > MAX_MB * 1024 * 1024) return { ok: false, msg: `Arquivo grande demais (máximo ${MAX_MB} MB). Corte um trecho antes.` };
  initAudio();
  let buf;
  try { buf = await A.ctx.decodeAudioData(await file.arrayBuffer()); }
  catch { return { ok: false, msg: `Não deu para ler "${file.name}". Use WAV, MP3, OGG, M4A ou FLAC.` }; }
  const long = buf.duration > MAX_SECS;
  return { ok: true, msg: setBuffer(k, crop(buf), file.name.replace(/\.[^.]+$/, '')) + (long ? ` Só os primeiros ${MAX_SECS} s foram guardados.` : '') };
}

// Põe um AudioBuffer pronto no espaço k (também usado pelos testes). O trecho volta a ser o som inteiro.
export function setBuffer(k, buf, name = 'sample') {
  hush(k, A.ctx.currentTime);
  const peaks = peaksOf(buf);
  slots[k] = { name: name.slice(0, 40), buf, rev: null, peaks, gain: 0.7 / peaks.top };
  Object.assign(smpOf(k), { start: 0, end: 1 });
  emit('smp', k);
  emit('panel');
  return `"${slots[k].name}" carregado (${buf.duration.toFixed(1).replace('.', ',')} s).`;
}
export function clearSample(k) {
  hush(k, A.ctx?.currentTime || 0);
  delete slots[k];
  emit('smp', k);
  emit('panel');
}

// Trecho escolhido, em segundos, no buffer que vai tocar (ao contrário, o trecho é espelhado).
export function regionOf(k) {
  const d = slots[k], o = smpOf(k), dur = d.buf.duration;
  const a = o.start * dur, b = o.end * dur;
  return o.rev ? { buf: (d.rev ||= reversed(d.buf)), a: dur - b, b: dur - a } : { buf: d.buf, a, b };
}

// Quanto acelerar para tocar a nota v: sem nota original definida, a nota 0 toca o sample como foi gravado.
// Com ela, a nota original vai para a oitava mais perto da nota 0, para o sample não ficar fino ou grosso demais.
function rateFor(k, s, v) {
  const o = smpOf(k), zero = midiOf(k, s, 0);
  if (o.root == null) return 2 ** (v / 12);
  const root = zero + ((((o.root - zero) % 12) + 18) % 12) - 6;
  return 2 ** ((zero + v - root) / 12);
}

function hush(k, t) {
  (playing[k] || []).forEach(({ n, g }) => {
    g.gain.cancelScheduledValues(t);
    g.gain.setTargetAtTime(0, t, FADE);
    try { n.stop(t + 0.05); } catch { /* já parou */ }
  });
  playing[k] = [];
}

// A voz: (t, s, v, len). len = duração da nota (piano roll, Contínuo ou Loop até a próxima nota).
export function samplerVoice(k) {
  return (t, s, v = 0, len) => {
    const d = slots[k];
    if (!d) return;
    hush(k, t);
    const o = smpOf(k), { buf, a, b } = regionOf(k), rate = rateFor(k, s, v);
    const n = A.ctx.createBufferSource(), g = A.ctx.createGain(); // createBufferSource já vem com a afinação (Hz)
    n.buffer = buf;
    n.playbackRate.value = rate;
    const span = Math.max(0.005, b - a), once = span / rate;
    let dur = len || once;
    if (o.loop) { n.loop = true; n.loopStart = a; n.loopEnd = b; }
    else dur = Math.min(dur, once);
    // ADSR do volume, com um mínimo de entrada e de saída contra estalos. No One-shot a soltura acontece antes do
    // fim do trecho (senão o som acabaria seco); no Loop, depois da nota, com o trecho ainda repetindo.
    const env = { a: Math.max(FADE, o.a), d: o.d, s: o.s, r: Math.max(FADE, o.r) };
    const gate = o.loop ? dur : Math.max(FADE, dur - (len && len < once ? 0 : Math.min(env.r, dur * 0.5)));
    const stopAt = adsr(g.gain, t, 0, d.gain, env, gate);
    n.connect(g).connect(A.ch[k].in);
    n.start(t, a);
    n.stop(Math.min(stopAt, o.loop ? Infinity : t + once) + 0.02);
    const list = (playing[k] ||= []);
    list.push({ n, g });
    n.onended = () => { const i = list.findIndex(x => x.n === n); if (i >= 0) list.splice(i, 1); };
  };
}

export const SMP_VOICES = Object.fromEntries(SMP_KEYS.map(k => [k, samplerVoice(k)]));
export const SMP_RELEASE = Object.fromEntries(SMP_KEYS.map(k => [k, t => hush(k, t)]));
