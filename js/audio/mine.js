// Efeitos de voz do jumpstyle e do hardtekk (Risada, Boing, Superjump...). Cada linha com `mine` em rows.js toca
// um arquivo inteiro, e uma batida nova corta a anterior da mesma linha. O som vem de um destes lugares:
//   1. sons/meus/<arquivo>: um sample seu, que fica só no seu computador (a pasta não vai para o Git, veja
//      sons/meus/LEIA.md);
//   2. sem ele, a versão CC0 do Freesound indicada em `cc0` (é o que toca no site publicado).
import { A } from './context.js';
import { ROWS } from '../data/rows.js';
import { emit } from '../state.js';

const DIR = 'sons/meus/', FS = 'https://cdn.freesound.org/previews/';
const PEAK = 0.45; // pico de saída, perto das vozes de efeito sintetizadas
const MINE = ROWS.filter(r => r.mine);
const local = {}, bufs = {}, decoding = {}, last = {};
const isMine = k => MINE.some(r => r.k === k);

// Linha que pode aparecer na prateleira: as comuns sempre; as de arquivo se têm o arquivo ou a versão CC0.
export const shown = k => !isMine(k) || k in local || !!MINE.find(r => r.k === k).cc0;
// O som desta linha é o seu arquivo (true) ou a versão do Freesound (false)?
export const isLocal = k => k in local;

// Procura os seus arquivos uma vez, ao abrir a página.
export async function loadMine() {
  await Promise.all(MINE.map(async r => {
    try {
      const res = await fetch(DIR + encodeURIComponent(r.mine));
      if (res.ok) local[r.k] = await res.arrayBuffer();
    } catch { /* sem o arquivo: toca a versão CC0 */ }
  }));
  if (Object.keys(local).length) emit('pattern');
}

// Arquivo da linha decodificado. A versão do Freesound tenta OGG e, se o navegador não abrir, MP3.
async function open(k) {
  if (local[k]) return A.ctx.decodeAudioData(local[k].slice(0));
  const id = MINE.find(r => r.k === k).cc0, errs = [];
  for (const ext of ['-hq.ogg', '-hq.mp3']) {
    try {
      const res = await fetch(FS + id + ext);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await A.ctx.decodeAudioData(await res.arrayBuffer());
    } catch (e) { errs.push(e.message); }
  }
  throw new Error(errs.join(' | '));
}

function decode(k) {
  return (decoding[k] ||= open(k).then(buf => {
    let peak = 0, on = 0;
    for (let c = 0; c < buf.numberOfChannels; c++) for (const x of buf.getChannelData(c)) peak = Math.max(peak, Math.abs(x));
    const d = buf.getChannelData(0);
    while (on < d.length && Math.abs(d[on]) < peak * 0.05) on++; // pula o silêncio do começo
    return (bufs[k] = { buf, gain: PEAK / (peak || 1), off: on < d.length ? Math.max(0, on / buf.sampleRate - 0.001) : 0 });
  }).catch(e => { delete decoding[k]; throw e; })); // falhou (sem internet?): tenta de novo na próxima batida
}

function play(k, smp, t, v) {
  const n = A.ctx.createBufferSource(), g = A.ctx.createGain();
  n.buffer = smp.buf;
  g.gain.value = smp.gain * v;
  n.connect(g).connect(A.ch[k].in);
  n.start(t, smp.off);
  last[k]?.gain.setTargetAtTime(0, t, 0.01);
  last[k] = g;
}

// Toca a linha k no tempo t. Devolve false se a linha não é de arquivo. Na primeira vez o arquivo ainda
// está sendo aberto: toca assim que ficar pronto.
export function playMine(k, t, v = 1) {
  if (!isMine(k)) return false;
  if (!shown(k)) return true; // sem arquivo e sem versão CC0: fica em silêncio
  if (bufs[k]) play(k, bufs[k], t, v);
  else {
    const ctx = A.ctx, ch = A.ch;
    decode(k).then(smp => { if (A.ctx === ctx && A.ch === ch) play(k, smp, Math.max(t, ctx.currentTime), v); })
      .catch(e => console.warn(`Som não abriu (${k}):`, e.message));
  }
  return true;
}

// Abre antes os sons que estão na mesa, para a primeira batida já sair na hora.
export function warmMine(keys) {
  if (A.ctx) keys.filter(k => isMine(k) && shown(k)).forEach(k => decode(k).catch(() => {}));
}
