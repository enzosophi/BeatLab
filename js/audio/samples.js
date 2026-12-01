// Bancos de samples: baixa só quando o banco é escolhido, guarda na memória e toca.
// Enquanto carrega (ou se falhar), playSample devolve false e o som sintetizado assume.
import { A, initAudio } from './context.js';
import { state, bank, on, emit } from '../state.js';

const TIMEOUT_MS = 6000; // por tentativa
// Pico de saída de cada linha, calibrado pelos níveis medidos do sintetizado.
const PEAK = { kick: 0.75, snare: 0.6, clap: 0.28, ch: 0.12, oh: 0.12, cow: 0.5 };

const loaded = {};  // id do banco -> { linha: { buf, gain } }
const pending = {}; // id do banco -> Promise em andamento

// AbortController em vez de AbortSignal.timeout: funciona em navegadores mais antigos.
async function fetchData(url) {
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(url, { signal: ac.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.arrayBuffer();
  } finally {
    clearTimeout(timer);
  }
}

const decode = async url => A.ctx.decodeAudioData(await fetchData(url));

// Tenta cada servidor. O .ogg é menor; o .m4a só entra se o navegador não decodificar ogg.
async function loadSample(bases, file) {
  const errs = [];
  for (const base of bases) {
    try {
      return await decode(base + file + '.ogg').catch(e => {
        if (e.name !== 'EncodingError') throw e;
        return decode(base + file + '.m4a');
      });
    } catch (e) {
      errs.push(`${new URL(base).host}: ${e.name === 'AbortError' ? 'demorou demais' : e.message}`);
    }
  }
  throw new Error(errs.join(' | '));
}

function peakOf(buf) {
  let max = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    for (const x of buf.getChannelData(c)) max = Math.max(max, Math.abs(x));
  }
  return max || 1;
}

const missing = b => Object.keys(b.f).filter(row => !loaded[b.id]?.[row]);

// Carrega só o que falta; um arquivo com falha não derruba os outros. Devolve o último erro.
async function loadBank(b) {
  const rows = (loaded[b.id] ||= {});
  let error = null;
  await Promise.all(missing(b).map(async row => {
    try {
      const buf = await loadSample(b.bases, b.f[row]);
      rows[row] = { buf, gain: PEAK[row] / peakOf(buf) };
    } catch (e) {
      error = e;
      console.warn(`Som não carregou (${b.nome}, ${row}):`, e.message);
    }
  }));
  return error;
}

// O fechado corta o aberto (choke), como no chimbal sintetizado.
let openHat = null;
function choke(t) {
  if (!openHat) return;
  openHat.gain.cancelScheduledValues(t);
  openHat.gain.setTargetAtTime(0.0001, t, 0.008);
  openHat = null;
}

export function playSample(row, t, s, lvl = 1) {
  const smp = loaded[state.bank]?.[row];
  if (!smp) return false;
  const isHat = row === 'ch' || row === 'oh';
  if (isHat) choke(t);
  const g = A.ctx.createGain(), n = A.ctx.createBufferSource();
  g.gain.value = smp.gain * lvl * (isHat ? s.hv || 1 : 1);
  n.buffer = smp.buf;
  n.connect(g).connect(A.ch[row].in);
  n.start(t);
  if (row === 'oh') openHat = g;
  return true;
}

// status: 'loading' | 'ready' | 'partial' | 'error'. `rows` = linhas que já tocam sample.
on('bank', () => {
  const b = bank();
  const tell = (status, error) =>
    emit('bankstatus', { id: b.id, status, rows: Object.keys(loaded[b.id] || {}), reason: error ? error.message : '' });
  if (!b.f || !missing(b).length) return tell('ready');
  initAudio();
  tell('loading');
  pending[b.id] ||= loadBank(b).then(error => {
    delete pending[b.id];
    const left = missing(b).length;
    tell(!left ? 'ready' : left < Object.keys(b.f).length ? 'partial' : 'error', error);
  });
});
