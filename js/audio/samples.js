// Bancos de samples: baixa só quando o banco é escolhido, guarda na memória e toca.
// Enquanto carrega (ou se falhar), playSample devolve false e o som sintetizado assume.
import { A, initAudio } from './context.js';
import { state, bank, on, emit } from '../state.js';

const TIMEOUT_MS = 10000;
// Pico de saída de cada linha, calibrado pelos níveis medidos do sintetizado.
const PEAK = { kick: 0.75, snare: 0.6, clap: 0.28, ch: 0.12, oh: 0.12, cow: 0.5 };

const loaded = {};  // id do banco -> { linha: { buf, gain } }
const pending = {}; // id do banco -> Promise em andamento

async function fetchBuffer(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!r.ok) throw new Error(`${r.status} em ${url}`);
  return A.ctx.decodeAudioData(await r.arrayBuffer());
}

// .ogg é menor; o .m4a cobre navegadores que não decodificam ogg.
const loadSample = path => fetchBuffer(path + '.ogg').catch(() => fetchBuffer(path + '.m4a'));

function peakOf(buf) {
  let max = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    for (const x of buf.getChannelData(c)) max = Math.max(max, Math.abs(x));
  }
  return max || 1;
}

async function loadBank(b) {
  const rows = await Promise.all(Object.entries(b.f).map(async ([row, file]) => {
    const buf = await loadSample(b.base + file);
    return [row, { buf, gain: PEAK[row] / peakOf(buf) }];
  }));
  loaded[b.id] = Object.fromEntries(rows);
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
  n.connect(g).connect(A.master);
  n.start(t);
  if (row === 'oh') openHat = g;
  return true;
}

// status: 'loading' | 'ready' | 'error'
on('bank', () => {
  const b = bank();
  const tell = status => emit('bankstatus', { id: b.id, status });
  if (!b.f || loaded[b.id]) return tell('ready');
  initAudio();
  tell('loading');
  pending[b.id] ||= loadBank(b).then(() => tell('ready'), err => {
    console.warn('Banco de sons não carregou:', err);
    tell('error');
  }).finally(() => delete pending[b.id]);
});
