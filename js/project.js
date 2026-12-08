// Projeto em .json: tudo o que você montou, para salvar no computador e abrir de novo depois.
// Vai junto: as músicas de cada estilo (passos, partes, arranjo, mesa e Mixer inteiro), andamento, swing, volume,
// kit, efeitos (reverb, delay, macro), modo DJ (filtro, repeat, pads), Meu synth, Sampler e os próprios samples
// (como WAV de 16 bits dentro do arquivo: um sample de 60 s estéreo deixa o projeto com ~14 MB).
// Não vão: o loop gravado e o que estava tocando no microfone.
import { state, selectStyle, selectBank, emit, ensureTrack, fitSteps, MAX_STEPS } from './state.js';
import { rowOf, ROWS, HAND_KEYS } from './data/rows.js';
import { STYLES } from './data/styles/index.js';
import { SMP_KEYS, sampleOf, setBuffer, clearSample } from './audio/sampler.js';
import { encodeWav, decodeWav } from './audio/wav.js';
import { initAudio } from './audio/context.js';

const APP = 'beatlab', VERSION = 1;

const toB64 = ab => new Promise(res => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(new Blob([ab])); });
function fromB64(s) {
  const bin = atob(s), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u.buffer;
}

export async function projectBlob() {
  const { a4, bpm, swing, vol, bank, songs, fx, dj, smp, syn, hand } = state;
  const data = {
    app: APP, version: VERSION, saved: new Date().toISOString(), style: STYLES[state.si].id,
    state: { a4, bpm, swing, vol, bank, songs, fx, dj: { filter: dj.filter, rep: dj.rep, pads: dj.pads }, smp, syn, hand },
    samples: {},
  };
  for (const k of SMP_KEYS) {
    const s = sampleOf(k);
    if (s) data.samples[k] = { name: s.name, wav: await toB64(encodeWav(s.buf, 16)) };
  }
  // Cada linha tem MAX_STEPS casas, quase sempre apagadas no fim: o arquivo guarda só até a última acesa
  // (openProject completa de volta).
  const short = (k, v) => {
    if (!Array.isArray(v) || v.length !== MAX_STEPS) return v;
    let n = v.length;
    while (n && (v[n - 1] === null || v[n - 1] === 0)) n--;
    return v.slice(0, n);
  };
  return new Blob([JSON.stringify(data, short)], { type: 'application/json' });
}

// O arquivo vem de fora: só entram os campos conhecidos, com o tipo certo; o resto fica como estava.
const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const num = (v, a, b, def) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.max(a, Math.min(b, +v)) : def);

export async function openProject(text) {
  let d;
  try { d = JSON.parse(text); } catch { throw new Error('O arquivo não é um projeto do Beat Lab (o JSON está quebrado).'); }
  if (!isObj(d) || d.app !== APP || !isObj(d.state)) throw new Error('Este arquivo não é um projeto do Beat Lab.');
  if (d.version > VERSION) throw new Error('Este projeto foi salvo numa versão mais nova do Beat Lab.');
  const s = d.state, ids = new Set(STYLES.map(x => x.id)), songs = {};
  Object.entries(isObj(s.songs) ? s.songs : {}).forEach(([id, so]) => { if (ids.has(id) && isObj(so) && isObj(so.p) && Array.isArray(so.mesa)) songs[id] = so; });
  // Instrumento de pacote que não está neste navegador (outro computador, pacote apagado): sai da mesa.
  let lost = 0;
  Object.values(songs).forEach(so => {
    const n = so.mesa.length;
    so.mesa = so.mesa.filter(k => typeof k === 'string' && rowOf(k));
    lost += n - so.mesa.length;
    fitSteps(so);
    so.mesa.forEach(k => ensureTrack(k, so));
  });
  // Os samples primeiro: se algum estiver estragado, nada muda.
  const bufs = {};
  for (const k of SMP_KEYS) {
    const x = d.samples?.[k];
    if (!x?.wav) continue;
    try { bufs[k] = { name: String(x.name || 'sample').slice(0, 40), buf: decodeWav(fromB64(String(x.wav))) }; }
    catch { throw new Error(`O sample do espaço ${k.slice(3)} está estragado no arquivo.`); }
  }
  initAudio();
  state.songs = songs;
  state.syn = isObj(s.syn) ? s.syn : {};
  state.hand = Object.fromEntries(HAND_KEYS.filter(k => isObj(s.hand) && s.hand[k] === true).map(k => [k, true])); // projeto de antes: nenhum
  const smp = isObj(s.smp) ? s.smp : {};
  if (isObj(s.fx)) Object.keys(state.fx).forEach(k => { if (typeof s.fx[k] === typeof state.fx[k]) state.fx[k] = s.fx[k]; });
  if (isObj(s.dj)) {
    state.dj.filter = num(s.dj.filter, -1, 1, 0);
    if (['4', '8', '16', '32'].includes(String(s.dj.rep))) state.dj.rep = String(s.dj.rep);
    state.dj.pads = Array.isArray(s.dj.pads) ? s.dj.pads.slice(0, 8).map(p => (isObj(p) && typeof p.k === 'string' && rowOf(p.k) ? { k: p.k } : {})) : [];
  }
  state.smp = {};
  SMP_KEYS.forEach(k => (bufs[k] ? setBuffer(k, bufs[k].buf, bufs[k].name) : clearSample(k)));
  state.smp = smp; // setBuffer volta o trecho ao som inteiro: os ajustes salvos entram depois
  const i = STYLES.findIndex(x => x.id === d.style);
  selectBank(typeof s.bank === 'string' ? s.bank : 'auto');
  selectStyle(i >= 0 ? i : 0);
  state.bpm = Math.round(num(s.bpm, 60, 180, state.bpm));
  state.swing = Math.round(num(s.swing, 0, 75, state.swing));
  state.vol = num(s.vol, 0, 1, state.vol);
  state.a4 = Math.round(num(s.a4, 415, 466, 440)); // projeto de antes da afinação master: 440
  ['tempo', 'volume', 'fx', 'a4'].forEach(e => emit(e));
  emit('fxp', 'load');
  ['filter', 'rep', 'pads'].forEach(k => emit('dj', k));
  SMP_KEYS.forEach(k => emit('smp', k));
  HAND_KEYS.forEach(k => emit('hand', k));
  ROWS.filter(r => r.syn).map(r => r.k).concat(HAND_KEYS).forEach(k => emit('syn', k));
  ['pattern', 'part', 'arr', 'panel'].forEach(e => emit(e));
  const n = Object.keys(bufs).length;
  const miss = lost ? ` ${lost === 1 ? '1 instrumento de pacote ficou de fora' : `${lost} instrumentos de pacote ficaram de fora`}: o pacote não está neste navegador.` : '';
  return `Projeto aberto: ${STYLES[i >= 0 ? i : 0].nome}, ${state.bpm} BPM${n ? `, ${n} sample${n > 1 ? 's' : ''}` : ''}.${miss}`;
}
