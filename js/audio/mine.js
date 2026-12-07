// Meus sons: arquivos que você põe em sons/meus/ e que ficam só no seu computador (a pasta não vai para o Git,
// veja sons/meus/LEIA.md). Cada linha com `mine` em rows.js toca o arquivo dela, inteiro, e uma batida nova corta a
// anterior da mesma linha. Sem o arquivo (no site publicado, por exemplo) a linha some da prateleira.
import { A } from './context.js';
import { ROWS } from '../data/rows.js';
import { emit } from '../state.js';

const DIR = 'sons/meus/';
const PEAK = 0.45; // pico de saída, perto das vozes de efeito sintetizadas
const raw = {}, bufs = {}, decoding = {}, last = {};
const MINE = ROWS.filter(r => r.mine);

// Linha que pode aparecer na prateleira: as comuns sempre; as de arquivo só se o arquivo existe.
export const shown = k => !MINE.some(r => r.k === k) || k in raw;

// Procura os arquivos uma vez, ao abrir a página. Os que existem aparecem na prateleira.
export async function loadMine() {
  await Promise.all(MINE.map(async r => {
    try {
      const res = await fetch(DIR + encodeURIComponent(r.mine));
      if (res.ok) raw[r.k] = await res.arrayBuffer();
    } catch { /* sem o arquivo: a linha fica escondida */ }
  }));
  if (Object.keys(raw).length) emit('pattern');
}

function decode(k) {
  return (decoding[k] ||= A.ctx.decodeAudioData(raw[k].slice(0)).then(buf => {
    let peak = 0, on = 0;
    for (let c = 0; c < buf.numberOfChannels; c++) for (const x of buf.getChannelData(c)) peak = Math.max(peak, Math.abs(x));
    const d = buf.getChannelData(0);
    while (on < d.length && Math.abs(d[on]) < peak * 0.05) on++; // pula o silêncio do começo
    return (bufs[k] = { buf, gain: PEAK / (peak || 1), off: on < d.length ? Math.max(0, on / buf.sampleRate - 0.001) : 0 });
  }));
}

// `out`: a entrada do canal na hora da batida. Com duração escolhida no passo, ela é o portão que fecha no fim da
// nota (sequencer.js), que só existe enquanto a batida é criada; por isso é guardada antes de esperar o arquivo.
function play(k, smp, t, v, out = A.ch[k].in) {
  const n = A.ctx.createBufferSource(), g = A.ctx.createGain();
  n.buffer = smp.buf;
  g.gain.value = smp.gain * v;
  n.connect(g).connect(out);
  n.start(t, smp.off);
  last[k]?.gain.setTargetAtTime(0, t, 0.01);
  last[k] = g;
}

// Toca a linha k no tempo t. Devolve false se a linha não é de arquivo. Na primeira vez o arquivo ainda
// está sendo decodificado: toca assim que ficar pronto (alguns milissegundos depois).
export function playMine(k, t, v = 1) {
  if (!MINE.some(r => r.k === k)) return false;
  if (!raw[k]) return true; // o arquivo não está no computador: fica em silêncio
  if (bufs[k]) play(k, bufs[k], t, v);
  else {
    const ctx = A.ctx, ch = A.ch, out = A.ch[k].in;
    decode(k).then(smp => { if (A.ctx === ctx && A.ch === ch) play(k, smp, Math.max(t, ctx.currentTime), v, out); }).catch(e => console.warn(`Som não abriu (${k}):`, e.message));
  }
  return true;
}

