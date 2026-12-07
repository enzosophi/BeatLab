// Bancos de samples: baixa só quando o banco é escolhido, guarda na memória e toca.
// Enquanto carrega (ou se falhar), playSample devolve false e o som sintetizado assume.
import { A, initAudio } from './context.js';
import { bank, bankOf, song, on, emit, stepDur } from '../state.js';
import { isMel, midiOf } from '../data/rows.js';
import { BANKS } from '../data/banks.js';
import { playMine } from './mine.js';
import { playPack } from './packrows.js';
import { longBuffer, pitchOf } from './tail.js';

const TIMEOUT_MS = 6000; // por tentativa
// Pico de saída de cada linha, calibrado pelos níveis medidos do sintetizado.
const PEAK = { kick: 0.75, snare: 0.6, clap: 0.28, ch: 0.12, oh: 0.12, cow: 0.5, tom: 0.5, vox: 0.4, lead: 0.3, rbass: 0.5, crackle: 0.3 };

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

// `sources` = [[url.ogg, url.m4a], ...]: um item por servidor. O formato seguinte só entra se não decodificar.
async function loadSample(sources) {
  const errs = [];
  for (const urls of sources) {
    for (const url of urls) {
      try {
        return await decode(url);
      } catch (e) {
        errs.push(`${new URL(url).host}: ${e.name === 'AbortError' ? 'demorou demais' : e.message}`);
        if (e.name !== 'EncodingError') break;
      }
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

// Onde o som começa: microfone distante grava alguns ms de silêncio, que atrasariam a batida.
function onsetOf(buf, peak) {
  const d = buf.getChannelData(0);
  let i = 0;
  while (i < d.length && Math.abs(d[i]) < peak * 0.05) i++;
  return i < d.length ? Math.max(0, i / buf.sampleRate - 0.001) : 0;
}

const missing = b => Object.keys(b.f).filter(row => !loaded[b.id]?.[row]);

// Carrega só o que falta; um arquivo com falha não derruba os outros. Devolve o último erro.
async function loadBank(b) {
  const rows = (loaded[b.id] ||= {});
  let error = null;
  await Promise.all(missing(b).map(async row => {
    try {
      const buf = await loadSample(b.f[row]), peak = peakOf(buf);
      if (b.pack && row === 'kick' && b.note.kick === undefined) b.note.kick = pitchOf(buf, onsetOf(buf, peak)); // pacote importado
      rows[row] = {
        buf, gain: (PEAK[row] || 0.4) / peak * (b.vol?.[row] || 1), off: onsetOf(buf, peak), cut: b.cut?.[row],
        note: b.note?.[row], end: b.end?.includes(row), loop: b.loop?.includes(row),
      };
    } catch (e) {
      error = e;
      console.warn(`Som não carregou (${b.nome}, ${row}):`, e.message);
    }
  }));
  return error;
}

// O fechado corta o aberto (choke), como no chimbal sintetizado.
let openHat = null, lastKick = null;
function choke(t) {
  if (!openHat) return;
  openHat.gain.setTargetAtTime(0, t, 0.008);
  openHat = null;
}

// Textura (chiado de vinil): uma por vez, a nova corta a anterior com um cruzamento curto.
const texture = {};
function playTexture(row, smp, n, g, cut, t, len) {
  const dur = len || stepDur() * 4, G = g.gain, lv = G.value, room = smp.buf.duration - smp.off;
  n.loop = true;
  n.loopStart = smp.off;
  n.start(t, smp.off + Math.random() * Math.max(0, room - 0.5));
  n.stop(t + dur + 0.2);
  G.setValueAtTime(0, t);
  G.linearRampToValueAtTime(lv, t + 0.02);
  G.setValueAtTime(lv, t + dur);
  G.linearRampToValueAtTime(0, t + dur + 0.15);
  texture[row]?.setTargetAtTime(0, t, 0.01);
  texture[row] = cut.gain;
}

// Nota que o sample deve tocar: o bumbo vai para a frequência do estilo (kp, em Hz) e os instrumentos de nota
// seguem a melodia. Sem `note` no banco, toca como foi gravado.
function wantNote(row, smp, s, v) {
  if (smp.note == null) return null;
  if (row === 'kick') return s.kp ? 69 + 12 * Math.log2(s.kp / 440) : null;
  return isMel(row) ? midiOf(row, s, v) : null;
}

// Nas linhas de nota, `v` é a nota (semitons) e `len` a duração de uma nota segurada; nas outras, `v` é a força.
export function playSample(row, t, s, v = 1, len) {
  if (playMine(row, t, v)) return true; // sons de arquivo seus (sons/meus/)
  if (playPack(row, t, v)) return true; // instrumentos de pacote importado
  const smp = loaded[bankOf(row).id]?.[row];
  if (!smp) return false;
  const isHat = row === 'ch' || row === 'oh', mel = isMel(row);
  if (isHat) choke(t);
  const g = A.ctx.createGain(), cut = A.ctx.createGain(), n = A.ctx.createBufferSource();
  g.gain.value = smp.gain * (mel ? 1 : v) * (isHat ? s.hv || 1 : 1);
  const want = wantNote(row, smp, s, v), rate = want == null ? 1 : 2 ** ((want - smp.note) / 12);
  const held = A.hold && !mel && !smp.end && !smp.loop; // som de batida com duração escolhida (puxando a borda do passo)
  n.buffer = held ? longBuffer(smp, A.hold * rate) : smp.buf; // arquivo mais curto que a nota: a cauda repete até o fim (tail.js)
  n.playbackRate.value = rate;
  n.connect(g).connect(cut).connect(A.ch[row].in);
  if (smp.loop) { playTexture(row, smp, n, g, cut, t, len); return true; }
  const dur = len || (mel ? smp.cut || stepDur() * 2 : smp.cut);
  if (held) { // o sample toca até o fim da nota (o portão do sequenciador corta)
    n.start(t, smp.off);
    n.stop(t + A.hold + 0.1);
  } else if (smp.end) { // só o final do sample, terminando junto com a nota
    n.start(t, Math.max(smp.off, smp.buf.duration - dur * rate));
    g.gain.setTargetAtTime(0, t + dur, 0.004);
    n.stop(t + dur + 0.05);
  } else {
    n.start(t, smp.off);
    if (dur) { // encurta a cauda sem estalo
      g.gain.setTargetAtTime(0, t + dur * 0.6, dur * 0.12);
      n.stop(t + dur * 1.4);
    }
  }
  if (row === 'oh') openHat = cut;
  if (row === 'kick') { // um bumbo corta a cauda do anterior: no roll, as batidas não embolam
    lastKick?.gain.setTargetAtTime(0, t, 0.006);
    lastKick = cut;
  }
  return true;
}

// Esquece os sons carregados de um kit (pacote importado que mudou ou saiu): o próximo uso carrega de novo.
export function forgetBank(id) {
  delete loaded[id];
  delete pending[id];
}

// Nome do kit cujo sample este instrumento está tocando ('' se toca o sintetizado).
export const sampleKit = row => (loaded[bankOf(row).id]?.[row] ? bankOf(row).nome : '');

// status: 'loading' | 'ready' | 'partial' | 'error'. `rows` = linhas que já tocam sample.
// Carrega o kit geral e também os kits escolhidos para um instrumento só no Mixer.
function refresh() {
  const ids = new Set([bank().id, ...Object.values(song().kit || {})]);
  ids.forEach(id => { const b = BANKS.find(x => x.id === id); if (b) load(b); });
}
function load(b) {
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
}

on('bank', refresh);
on('style', refresh); // no automático, o estilo troca o kit
on('kit', refresh);
