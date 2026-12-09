// Estado global + um mini "event bus" para os módulos conversarem sem se importar entre si.
import { hasTimbre } from './data/timbres.js';
import { STYLES } from './data/styles/index.js';
import { ROWS, PACK_ROWS, isMel, rowOf, HAND_KEYS } from './data/rows.js';
import { BANKS } from './data/banks.js';
import { SYN_PRESETS, SYN_DEFAULT, SYN_LIMITS, WAVES, presetOf } from './data/synths.js';

export const state = { si: 0, a4: 440, bpm: 120, swing: 0, vol: 0.8, bank: 'auto', songs: {}, fx: { reverb: false, speed: '', delay: false, hall: false, rvMix: 0.5, rvPre: 'short', dlNote: '8d', dlFb: 0.4, dlMix: 0.35, dlPing: true }, dj: { on: false, filter: 0, rep: '16', pads: [] }, smp: {}, syn: {}, hand: {} };

const listeners = {};
export const on = (evt, fn) => (listeners[evt] ||= []).push(fn);
export const emit = (evt, data) => (listeners[evt] || []).forEach(fn => fn(data));

// Tom da música: cada estilo guarda quantos semitons a pessoa subiu ou desceu (song().key, de −6 a +6). O estilo é
// visto já transposto: a nota raiz (que afina baixos e melodias) e o bumbo afinado andam junto. Os acordes
// (Piano el., Órgão, Cordas, Synth pad) andam pela afinação, na hora de tocar (sequencer.js).
export const KEY_LIM = [-6, 6];
let keyed = null;
export const style = () => {
  const b = STYLES[state.si], n = state.songs[b.id]?.key || 0;
  if (!n) return b;
  if (keyed?.b !== b || keyed.n !== n) keyed = { b, n, s: { ...b, root: (b.root || 29) + n, kp: b.kp && b.kp * 2 ** (n / 12) } };
  return keyed.s;
};
export const keyShift = () => state.songs[STYLES[state.si].id]?.key || 0;
export function setKey(n) {
  const so = song(), x = Math.round(Math.max(KEY_LIM[0], Math.min(KEY_LIM[1], +n || 0)));
  if (x) so.key = x; else delete so.key;
  emit('key');
}
// 'auto' segue o kit indicado pelo estilo; escolher um kit à mão vale para todos os estilos.
export const bank = () => BANKS.find(b => b.id === (state.bank === 'auto' ? style().bank || 'synth' : state.bank)) || BANKS[0]; // um pacote apagado volta ao Sintetizado
// Kit de um instrumento só (mistura de kits, no Mixer): sem escolha, segue o kit geral.
export const kitOf = (k, so = song()) => so.kit?.[k] || '';
// Timbre do instrumento (js/data/timbres.js), escolhido no Mixer; '' = o som original.
export const timbreOf = (k, so = song()) => (hasTimbre(k, so.timbre?.[k]) ? so.timbre[k] : '');
export function setTimbre(k, id) {
  const so = song();
  if (hasTimbre(k, id)) (so.timbre ||= {})[k] = id; else if (so.timbre) delete so.timbre[k];
  emit('timbre', k);
}
export const bankOf = k => BANKS.find(b => b.id === kitOf(k)) || bank();
export function setKit(k, id) {
  const m = (song().kit ||= {});
  if (id) m[k] = id; else delete m[k];
  emit('kit', k);
}
// Um kit deixou de existir (pacote importado apagado): sai da escolha de cada instrumento, em todas as músicas.
// Esses instrumentos voltam a seguir o kit geral, e o projeto salvo depois disso não aponta mais para ele.
export function dropKit(id) {
  for (const so of Object.values(state.songs)) for (const k in so.kit || {}) if (so.kit[k] === id) { delete so.kit[k]; emit('kit', k); }
}
// ---- efeitos gerais: reverb (liga e desliga) e um modo de velocidade, como girar o disco mais rápido ou mais
// devagar: a batida inteira acelera (ou desacelera) e a afinação sobe (ou desce) junto, na mesma proporção.
export const SPEEDS = { nightcore: 1.3, speedup: 1.15, slowed: 0.82 };
export const speedRate = () => SPEEDS[state.fx.speed] || 1;
export const speedCents = () => 1200 * Math.log2(speedRate());
// Afinação master: a frequência do Lá central (A4), 440 Hz por padrão. Mudar sobe ou desce todos os instrumentos
// juntos (453 Hz = uns 50 cents acima). Vale para a música toda, em qualquer estilo.
export const A4_LIM = [415, 466];
export const pitchCents = () => speedCents() + 1200 * Math.log2((state.a4 || 440) / 440);
export function setA4(hz) {
  state.a4 = Math.round(Math.max(A4_LIM[0], Math.min(A4_LIM[1], +hz || 440)));
  emit('a4');
}
export function setFx(k, on) {
  if (k !== 'delay' && state.fx.hall) { state.fx.hall = false; macroBefore = null; } // mexer à mão desfaz o macro
  if (k === 'reverb' || k === 'delay') state.fx[k] = on;
  else if (on) state.fx.speed = k;
  else if (state.fx.speed === k) state.fx.speed = '';
  emit('fx');
}

// Ajustes do reverb e do delay. Tempos em notas, que seguem o andamento (e o modo de velocidade):
// 4 = semínima (1 tempo), 8 = colcheia, 8d = colcheia pontuada (3/4 de tempo, o eco "galopado"), 16 = semicolcheia.
// rvMix/dlMix: dry/wet (0 = só o som seco, 0,5 = os dois cheios, 1 = só o efeito); dlFb: quanto cada eco volta.
export const NOTE_BEATS = { 4: 1, 8: 0.5, '8d': 0.75, 16: 0.25 };
export const PRE_BEATS = { short: 0, 32: 0.125, 16: 0.25, 8: 0.5 }; // pré-delay do reverb ('short' = 22 ms fixos)
export const FX_LIM = { rvMix: [0, 1], dlFb: [0, 0.9], dlMix: [0, 1] };
export const beatSec = () => 60 / (state.bpm * speedRate());
export function setFxParam(key, v) {
  if (FX_LIM[key]) v = Math.max(FX_LIM[key][0], Math.min(FX_LIM[key][1], +v));
  else if (key === 'dlNote' && !(v in NOTE_BEATS)) return;
  else if (key === 'rvPre' && !(v in PRE_BEATS)) return;
  state.fx[key] = v;
  emit('fxp', key);
}

// Modo DJ: filter = filtro de DJ (−1 passa-baixas todo, 0 desligado, +1 passa-altas todo); rep = tamanho do beat
// repeat (4, 8, 16, 32 = 1/4 a 1/32); pads = [{ k: instrumento ou null (o do mesmo lugar na mesa), key: tecla }].
export const PAD_KEYS = ['q', 'w', 'e', 'r', 'a', 's', 'd', 'f'];
export function setDj(key, v) {
  if (key === 'filter') v = Math.max(-1, Math.min(1, +v));
  if (key === 'rep' && !['4', '8', '16', '32'].includes(String(v))) return;
  state.dj[key] = key === 'rep' ? String(v) : v;
  emit('dj', key);
}

// Macro Slowed + Reverb: num clique, o disco mais lento (andamento e tom descem juntos, como no Slowed) e o reverb
// trocado por um salão de cauda longa, bem presente e com o pré-delay de uma semicolcheia. Desligar volta tudo ao
// que estava antes. Mexer à mão no Reverb ou num modo de velocidade sai do macro (fica o que você escolheu).
const MACRO = { speed: 'slowed', reverb: true, hall: true, rvMix: 0.72, rvPre: '16' };
let macroBefore = null;
export const macroOn = () => state.fx.hall && state.fx.reverb && state.fx.speed === 'slowed'; // o dry/wet pode mudar
export function setMacro(on) {
  const f = state.fx;
  if (on) {
    if (!macroOn()) macroBefore = Object.fromEntries(Object.keys(MACRO).map(k => [k, f[k]]));
    Object.assign(f, MACRO);
  } else {
    Object.assign(f, macroBefore || { speed: '', reverb: false, hall: false });
    f.hall = false;
    macroBefore = null;
  }
  emit('fx');
  emit('fxp', 'macro');
}

export const stepDur = () => 60 / (state.bpm * speedRate()) / 4; // duração de uma semicolcheia em segundos
export const isOn = (row, v) => (isMel(row) ? v !== null : v > 0);

export const SOFT = 0.4;      // volume da nota-fantasma
// Tamanho guardado de cada linha; `steps` diz quantos tocam. 512 semicolcheias = 32 compassos de 4/4, como um pattern
// longo do FL Studio. A lista é só o atalho do seletor: em "Outro…" a pessoa digita qualquer número de 1 a 512.
export const MAX_STEPS = 512;
export const STEP_OPTIONS = [8, 12, 16, 20, 24, 25, 28, 32, 48, 64, 96, 128, 192, 256, 384, 512];

// Projeto salvo antes (linhas de 128) ou guardado curto (sem o fim apagado): completa cada linha até MAX_STEPS.
export function fitSteps(so) {
  [so, ...(Array.isArray(so.parts) ? so.parts : [])].forEach(x => {
    if (!x || typeof x !== 'object') return;
    Object.entries(x.p && typeof x.p === 'object' ? x.p : {}).forEach(([k, a]) => {
      if (!Array.isArray(a)) return;
      const off = rowOf(k)?.mel ? null : 0; // rowOf: o instrumento pode ser de um pacote que não está aqui
      for (let i = 0; i < MAX_STEPS; i++) if (a[i] === undefined) a[i] = off;
      a.length = MAX_STEPS;
    });
    ['low', 'ptune'].forEach(m => Object.values(x[m] && typeof x[m] === 'object' ? x[m] : {}).forEach(a => {
      if (!Array.isArray(a)) return;
      for (let i = 0; i < MAX_STEPS; i++) if (a[i] === undefined || a[i] === null) a[i] = 0;
      a.length = MAX_STEPS;
    }));
    if ('steps' in x) x.steps = Math.max(1, Math.min(MAX_STEPS, Math.round(+x.steps) || 16));
  });
  return so;
}

// Converte 'x..x' em array de MAX_STEPS valores; padrões mais curtos se repetem até encher.
// Linhas normais: 0 = desligado, 1 = toca, SOFT = fraco, 2-4 = roll.
// Linhas melódicas: null = desligado, número = semitons (notas) ou qual acorde. a=0, b=1...; x=0.
export function parse(str, row) {
  return Array.from({ length: MAX_STEPS }, (_, i) => {
    const c = str?.[i % str.length] || '.';
    if (c === '.' || c === '-') return isMel(row) ? null : 0; // '-' = continuação da nota de antes (veja tiesOf)
    if (isMel(row)) return c === 'x' ? 0 : c.charCodeAt(0) - 97;
    return c === 'x' ? 1 : c === 'o' ? SOFT : +c;
  });
}

// Duração das notas escritas com '-' no padrão do estilo ('x-' = a nota dura dois passos), repetida como o padrão.
function tiesOf(str) {
  const out = [];
  for (let i = 0; i < MAX_STEPS; i++) {
    const c = str[i % str.length];
    if (c === '.' || c === '-') continue;
    let n = 1;
    while (n < str.length && str[(i + n) % str.length] === '-') n++;
    if (n > 1) out[i] = n;
  }
  return out;
}

// A música de um estilo: p = passos de cada instrumento, mesa = instrumentos em uso (na ordem da tela),
// low = grave por passo (dB), steps = quantos passos tocam, auto/cut = som contínuo (veja adiante).
// Tirar da mesa não apaga os passos.
function fresh(i) {
  const s = STYLES[i];
  return {
    p: Object.fromEntries(ROWS.map(r => [r.k, parse(s.p[r.k], r.k)])),
    mesa: ROWS.filter(r => (s.mesa ? s.mesa.includes(r.k) : /[^.]/.test(s.p[r.k] || ''))).map(r => r.k),
    low: {}, auto: { ...s.auto }, cut: {}, tune: {}, ptune: {}, art: {}, rate: {},
    vol: {}, mute: {}, kit: {}, pan: {}, solo: {}, eq: {}, intro: 0,
    len: Object.fromEntries(ROWS.filter(r => s.p[r.k]?.includes('-')).map(r => [r.k, tiesOf(s.p[r.k])])),
    sc: structuredClone(s.sc || {}),
    steps: s.steps || 24,
  };
}
const songOf = i => (state.songs[STYLES[i].id] ||= fresh(i));
export const song = () => songOf(state.si);
export const pattern = () => song().p;
export const steps = () => song().steps;
export const onMesa = k => song().mesa.includes(k);

// Padrão para as capas: 16 passos, só com o que está na mesa (o que vem depois do 16 soma por cima).
export function coverPattern(i) {
  const so = songOf(i), { mesa, steps: n } = so;
  return Object.fromEntries(ROWS.map(r => [r.k, Array.from({ length: 16 }, (_, s) => {
    const off = r.mel ? null : 0;
    if (!mesa.includes(r.k)) return off;
    const vals = [s, s + 16].filter(x => x < n).map(x => played(r.k, x, so));
    return vals.find(v => isOn(r.k, v)) ?? off;
  })]));
}

export function selectStyle(i) {
  state.si = i;
  state.bpm = style().bpm;
  state.swing = style().swing;
  emit('style');
}

export function selectBank(id) {
  state.bank = id;
  emit('bank');
}

// ---- mesa: pôr, tirar e trocar a ordem dos instrumentos
// Instrumento de pacote: a música (e cada parte dela) só ganha os passos dele quando ele vai para a mesa.
export function ensureTrack(k, so = song()) {
  if (!rowOf(k)) return false;
  const off = () => new Array(MAX_STEPS).fill(isMel(k) ? null : 0);
  so.p[k] ||= off();
  so.parts?.forEach(x => { x.p[k] ||= (x.p === so.p ? so.p[k] : off()); });
  return true;
}
export function placeTrack(k, at = song().mesa.length) {
  if (!ensureTrack(k)) return;
  const m = song().mesa, from = m.indexOf(k);
  if (from >= 0) { m.splice(from, 1); if (from < at) at--; }
  m.splice(at, 0, k);
  emit('pattern');
}

export function removeTrack(k) {
  song().mesa = song().mesa.filter(x => x !== k);
  emit('pattern');
}

// Instrumentos que deixaram de existir (pacote apagado): saem da mesa, do solo e dos pads de todas as músicas.
// Os passos ficam guardados na música, sem uso (importar o mesmo pacote de novo traz de volta: o id vem do conteúdo).
export function dropTracks(keys) {
  const out = new Set(keys);
  for (const so of Object.values(state.songs)) {
    so.mesa = so.mesa.filter(k => !out.has(k));
    keys.forEach(k => { if (so.solo) delete so.solo[k]; });
  }
  state.dj.pads = state.dj.pads.map(p => (p?.k && out.has(p.k) ? {} : p));
}

// ---- intro: os primeiros `intro` passos tocam uma vez só, quando a música começa; depois o loop volta para o
// passo seguinte à intro, até o próximo Play. 0 = sem intro (o loop é a mesa inteira).
export const INTRO_OPTIONS = [4, 8, 12, 16, 24, 32, 48, 64, 96];
// No modo arranjo não há intro: a intro vira uma parte da linha do tempo.
export const introOf = (so = song()) => (so.intro > 0 && so.intro < so.steps && !songMode(so) ? so.intro : 0);
export function setIntro(n) {
  song().intro = Math.max(0, n | 0);
  emit('pattern');
}

// ---- mixer: volume de cada instrumento (1 = normal, até 1,5), mudo, solo e pan.
// Com algum instrumento da mesa em solo, só os que estão em solo tocam (o mudo continua valendo).
export const VOL_MAX = 1.5;
export const volOf = (k, so = song()) => so.vol?.[k] ?? 1;
export const isMuted = (k, so = song()) => !!so.mute?.[k];
export const isSolo = (k, so = song()) => !!so.solo?.[k];
export const anySolo = (so = song()) => so.mesa.some(k => so.solo?.[k]);
export const isSilenced = (k, so = song()) => isMuted(k, so) || (anySolo(so) && !isSolo(k, so));
export const gainOf = k => (isSilenced(k) ? 0 : volOf(k));
export function setSolo(k, on) {
  if (on) (song().solo ||= {})[k] = true; else delete (song().solo ||= {})[k];
  emit('mix'); // muda o volume de todos
}
// Pan: −1 = todo à esquerda, 0 = no meio, 1 = todo à direita.
export const panOf = (k, so = song()) => so.pan?.[k] || 0;
// EQ: passa-altas (hp: tira o grave abaixo dele) e passa-baixas (lp: tira o agudo acima dele), em Hz.
// hp no mínimo e lp no máximo = desligado (o canal fica sem filtro nenhum).
export const EQ_HP = [20, 8000], EQ_LP = [200, 20000];
export const eqOf = (k, so = song()) => ({ hp: so.eq?.[k]?.hp || EQ_HP[0], lp: so.eq?.[k]?.lp || EQ_LP[1] });
export const hasEq = (k, so = song()) => { const e = eqOf(k, so); return e.hp > EQ_HP[0] || e.lp < EQ_LP[1]; };
export function setEq(k, patch) {
  const e = { ...eqOf(k), ...patch }, m = (song().eq ||= {});
  e.hp = Math.round(Math.max(EQ_HP[0], Math.min(EQ_HP[1], e.hp)));
  e.lp = Math.round(Math.max(EQ_LP[0], Math.min(EQ_LP[1], e.lp)));
  if (e.hp <= EQ_HP[0] && e.lp >= EQ_LP[1]) delete m[k]; else m[k] = e;
  emit('eq', k);
}
// ---- dinâmica de cada canal. Compressor: abaixa o que passa do threshold (dB) na proporção ratio, com ataque e
// soltura (s) e ganho de compensação (dB). Sidechain: o canal abaixa a cada batida do gatilho (src, outro
// instrumento da mesa; o bumbo por padrão, ou 'lfo' para pulsar em cada tempo sem gatilho) e volta em rel
// segundos; depth = quanto abaixa (0 a 1).
// Desligar guarda os ajustes (on: false), para religar como estava.
export const COMP_LIM = { th: [-60, 0], ratio: [1, 20], att: [0.001, 0.2], rel: [0.02, 1], gain: [0, 18] };
export const SC_LIM = { depth: [0, 1], rel: [0.03, 0.8] };
const COMP_DEF = { on: false, th: -24, ratio: 4, att: 0.01, rel: 0.25, gain: 0 };
const SC_DEF = { on: false, src: 'kick', depth: 0.6, rel: 0.2 };
export const compOf = (k, so = song()) => ({ ...COMP_DEF, ...so.comp?.[k] });
export const scOf = (k, so = song()) => ({ ...SC_DEF, ...so.sc?.[k] });
const tidy = (o, lim) => { Object.entries(lim).forEach(([key, [a, b]]) => (o[key] = Math.max(a, Math.min(b, +o[key])))); return o; };
export function setComp(k, patch) {
  (song().comp ||= {})[k] = tidy({ ...compOf(k), ...patch }, COMP_LIM);
  emit('dyn', k);
}
export function setSc(k, patch) {
  (song().sc ||= {})[k] = tidy({ ...scOf(k), ...patch }, SC_LIM);
  emit('dyn', k);
}
// Saturação (no canal ou no master, k = 'master'): mode = tape (fita), clip (soft clip) ou dist (distorção);
// drive = quanto empurra (dB); mix = quanto do som saturado entra (o resto é o limpo); out = volume de saída (dB).
export const SAT_KINDS = ['tape', 'clip', 'dist'];
// wow = oscilação de velocidade da fita (wow lento e flutter rápido, 0 a 1); só vale no modo fita.
export const SAT_LIM = { drive: [0, 36], mix: [0, 1], out: [-18, 6], wow: [0, 1] };
const SAT_DEF = { on: false, mode: 'tape', drive: 12, mix: 1, out: 0, wow: 0 };
export const satOf = (k, so = song()) => ({ ...SAT_DEF, ...so.sat?.[k] });
export function setSat(k, patch) {
  const o = tidy({ ...satOf(k), ...patch }, SAT_LIM);
  if (!SAT_KINDS.includes(o.mode)) o.mode = SAT_DEF.mode;
  (song().sat ||= {})[k] = o;
  emit('sat', k);
}
// Bitcrusher (no canal ou no master): bits = degraus de volume (16 = limpo, 12 = sampler antigo, 4 = videogame);
// rate = quantas vezes por segundo o som é amostrado (Hz); mix = quanto do som esmagado entra.
// Os ajustes rápidos (CRUSH_PRESETS) levam a um som conhecido; mexer depois continua valendo.
export const CRUSH_LIM = { bits: [2, 16], rate: [1000, 44100], mix: [0, 1] };
export const CRUSH_PRESETS = { mpc: { bits: 12, rate: 40000 }, lofi: { bits: 8, rate: 12000 }, chip: { bits: 4, rate: 8000 } };
const CRUSH_DEF = { on: false, bits: 12, rate: 26000, mix: 1 };
export const crushOf = (k, so = song()) => ({ ...CRUSH_DEF, ...so.crush?.[k] });
export function setCrush(k, patch) {
  const o = tidy({ ...crushOf(k), ...patch }, CRUSH_LIM);
  o.bits = Math.round(o.bits);
  o.rate = Math.round(o.rate);
  (song().crush ||= {})[k] = o;
  emit('sat', k); // mesma seção (Textura) e mesmo religamento da saturação
}
// ---- som de cada instrumento (cartão Som do Mixer, nos que não são synth): um passa-baixas com ressonância no canal
// (cut em Hz, res de 0 a 20) e um envelope em cada nota: depois do ataque o volume cai até o Sustain (s, 0 a 1) em
// cerca de d segundos e, quando a nota acaba, some em cerca de r segundos. Desligado (on: false), o som é o original.
// Nos instrumentos de synth (House bass, Meu synth, e os que a pessoa montou à mão) o cartão mexe no próprio synth
// (synOf), não aqui.
export const TONE_LIM = { cut: [60, 20000], res: [0, 20], d: [0.005, 4], s: [0, 1], r: [0.01, 4] };
const TONE_DEF = { on: false, cut: 20000, res: 0, d: 0.5, s: 1, r: 0.5 };
export const toneOf = (k, so = song()) => ({ ...TONE_DEF, ...so.tone?.[k] });
export function setTone(k, patch) {
  const o = tidy({ ...toneOf(k), ...patch }, TONE_LIM);
  if (o.cut > TONE_LIM.cut[1] * 0.97) o.cut = TONE_LIM.cut[1]; // no fim do botão: aberto de vez (sem filtro)
  (song().tone ||= {})[k] = o;
  emit('tone', k);
}
// ---- espaço de cada canal: delay (eco) e convolução. Desligar guarda os ajustes, para religar como estava.
// Delay: note = tempo do eco em notas, que segue o andamento (4, 8, 8d, 16, como o delay geral); fb = quanto cada
// eco volta (repetições); mix = quanto do eco entra junto do som; ping = os ecos alternam esquerda e direita.
export const DLY_NOTES = ['4', '8', '8d', '16'];
export const DLY_LIM = { fb: [0, 0.9], mix: [0, 1] };
const DLY_DEF = { on: false, note: '8d', fb: 0.35, mix: 0.3, ping: false };
export const dlyOf = (k, so = song()) => ({ ...DLY_DEF, ...so.dly?.[k] });
export function setDly(k, patch) {
  const o = tidy({ ...dlyOf(k), ...patch }, DLY_LIM);
  if (!DLY_NOTES.includes(String(o.note))) o.note = DLY_DEF.note;
  o.note = String(o.note);
  o.ping = !!o.ping;
  (song().dly ||= {})[k] = o;
  emit('space', k);
}
// Convolução: o som passa por uma resposta de impulso (audio/space.js). Os filtros (telefone, rádio, caixa) mudam
// o timbre como se o som saísse daquele aparelho; os espaços (sala, placa, mola, catedral) põem o som num lugar.
// mix = quanto do som convolvido entra (nos filtros, 100% troca o som inteiro).
export const CONV_KINDS = ['phone', 'radio', 'cab', 'room', 'plate', 'spring', 'hall'];
export const CONV_FILTERS = ['phone', 'radio', 'cab'];
export const CONV_LIM = { mix: [0, 1] };
const CONV_DEF = { on: false, kind: 'room', mix: 0.35 };
export const convOf = (k, so = song()) => ({ ...CONV_DEF, ...so.conv?.[k] });
export function setConv(k, patch) {
  const o = tidy({ ...convOf(k), ...patch }, CONV_LIM);
  if (!CONV_KINDS.includes(o.kind)) o.kind = CONV_DEF.kind;
  (song().conv ||= {})[k] = o;
  emit('space', k);
}
// Reverb do canal: um reverb só deste instrumento, por cima do reverb geral (o do FX). size = tamanho (quanto
// tempo a cauda leva para sumir, em s); pre = pré-delay (o silêncio antes da cauda); bright = brilho da cauda;
// low = corta o grave da cauda abaixo disto (Hz), para não embolar; mix = quanto da cauda entra junto do som.
export const RVB_LIM = { size: [0.2, 8], pre: [0, 0.25], bright: [0, 1], low: [20, 1000], mix: [0, 1] };
const RVB_DEF = { on: false, size: 1.6, pre: 0.02, bright: 0.6, low: 150, mix: 0.3 };
export const rvbOf = (k, so = song()) => ({ ...RVB_DEF, ...so.rvb?.[k] });
export function setRvb(k, patch) {
  (song().rvb ||= {})[k] = tidy({ ...rvbOf(k), ...patch }, RVB_LIM);
  emit('space', k);
}
export function setPan(k, v) {
  const x = Math.round(Math.max(-1, Math.min(1, v)) * 100) / 100;
  if (x) (song().pan ||= {})[k] = x; else delete (song().pan ||= {})[k];
  emit('pan', k);
}
export function setVol(k, v) {
  const x = Math.round(Math.max(0, Math.min(VOL_MAX, v)) * 100) / 100;
  if (x === 1) delete (song().vol ||= {})[k]; else (song().vol ||= {})[k] = x;
  emit('mix', k);
}
export function setMute(k, on) {
  if (on) (song().mute ||= {})[k] = true; else delete (song().mute ||= {})[k];
  emit('mix', k);
}

export function setSteps(n) {
  song().steps = Math.max(1, Math.min(MAX_STEPS, n));
  emit('pattern');
}

// ---- som contínuo: para não ter que acender todos os passos.
// auto[k] = 'hold' segura cada nota até o próximo passo aceso; número = repete sozinho a cada tantos passos.
// cut[k][s] = silêncio marcado: interrompe a nota segurada ou pula uma repetição.
export const REPEATS = [1, 2, 3, 4, 6, 8];
export const autoOf = (k, so = song()) => so.auto[k] || 0;
export const isCut = (k, s, so = song()) => !!so.cut[k]?.[s];
export function setCut(k, s, v) { (song().cut[k] ||= [])[s] = v; }

// Passo aceso que está soando no passo s (voltando, e dando a volta no fim); null se não há ou se foi cortado.
export function sourceOf(k, s, so = song(), stopAtCut = true) {
  const n = so.steps;
  for (let i = 0; i < n; i++) {
    const x = (s - i + n) % n;
    if (isOn(k, so.p[k][x])) return x;
    if (stopAtCut && isCut(k, x, so)) return null;
  }
  return null;
}

// De quantos passos é a nota que começa em s: até o próximo aceso ou corte.
export function lengthFrom(k, s) {
  const n = steps();
  for (let i = 1; i < n; i++) { const x = (s + i) % n; if (isOn(k, pattern()[k][x]) || isCut(k, x)) return i; }
  return n;
}

// O que toca de fato no passo s, já contando as repetições automáticas.
export function played(k, s, so = song()) {
  const v = so.p[k][s], every = so.auto[k];
  // Normal (0, sem valor) ou Contínuo ('hold'): toca só o que está aceso. Cuidado: s % 0 dá NaN, que não é falso.
  if (isOn(k, v) || !(every > 0) || s % every || isCut(k, s, so)) return v;
  if (!isMel(k)) return 1;
  const src = sourceOf(k, s, so, false);
  return src === null ? 0 : so.p[k][src];
}

// Contínuo numa linha vazia já acende o primeiro passo, para dar som.
export function setAuto(k, mode) {
  const so = song();
  if (mode) so.auto[k] = mode; else delete so.auto[k]; // Normal: some de vez, sem sobrar 0 guardado
  if (mode === 'hold' && sourceOf(k, 0, so, false) === null) { so.p[k][0] = isMel(k) ? 0 : 1; setCut(k, 0, false); }
  emit('pattern');
}
export const canHold = k => !!rowOf(k).hold;

// ---- afinação de cada instrumento, em cents (100 = um semitom), e andamento próprio (vezes o BPM geral).
// Com andamento próprio, o instrumento anda nos passos dele no seu ritmo e dá a volta sozinho.
export const TUNE_MAX = 2400, RATE_MIN = 0.125, RATE_MAX = 4;
export const tuneOf = (k, so = song()) => so.tune[k] || 0;
export function setTune(k, cents) {
  const c = Math.round(Math.max(-TUNE_MAX, Math.min(TUNE_MAX, cents)));
  if (c) song().tune[k] = c; else delete song().tune[k];
  emit('tune', k);
}
// Afinação de cada passo (cents), somada à do instrumento: dá para mudar o Hz de uma nota só.
export const STEP_TUNE_MAX = 1200;
export const stepTuneAt = (k, s, so = song()) => (s >= 0 && so.ptune?.[k]?.[s]) || 0;
export const hasStepTune = k => !!song().ptune?.[k]?.some((v, s) => v && s < steps());
export function setStepTune(k, cents, from = 0, to = MAX_STEPS - 1) {
  const a = ((song().ptune ||= {})[k] ||= new Array(MAX_STEPS).fill(0));
  a.fill(Math.round(Math.max(-STEP_TUNE_MAX, Math.min(STEP_TUNE_MAX, cents))), from, to + 1);
  emit('tune', k);
}
// Efeito de mão esquerda de cada passo, nos instrumentos que aceitam (art: true em rows.js):
// '' nenhum, 'b1' bend de meio tom, 'b2' bend de um tom, 'sl' slide da nota anterior, 'vb' vibrato.
export const ARTS = { '': 'Normal', b1: 'Bend ½ tom', b2: 'Bend 1 tom', sl: 'Slide', vb: 'Vibrato' };
export const ART_MARK = { '': '', b1: '↑', b2: '⇑', sl: '/', vb: '~' };
export const artAt = (k, s, so = song()) => (s >= 0 && so.art?.[k]?.[s]) || '';
export function setArt(k, s, v) {
  const a = ((song().art ||= {})[k] ||= []);
  if (v) a[s] = v; else delete a[s];
}
// ---- piano roll: duração de cada nota (em passos; 0 = a duração natural do som) e força (velocity, de 0,05 a 1;
// 1 = normal). Só nas linhas de nota.
export const lenAt = (k, s, so = song()) => (s >= 0 && so.len?.[k]?.[s]) || 0;
export function setLen(k, s, n) {
  const a = ((song().len ||= {})[k] ||= []);
  if (n > 0) a[s] = Math.min(MAX_STEPS, Math.round(n)); else delete a[s];
}
// Duração nos sons de batida (bumbo, caixa, prato...): como uma nota longa do piano roll, puxando a borda do passo
// na mesa. O som estica a cauda até o fim da nota, ou é cortado nela. O Sidechain não toca som, então não tem.
export const sizable = k => !isMel(k) && k !== 'sidechain';
// Quantos passos a nota do passo s dura de fato: a duração escolhida, até o próximo passo aceso (que corta).
export const heldLen = (k, s) => Math.min(lenAt(k, s), lengthFrom(k, s));
export const VEL_MIN = 0.05;
export const velAt = (k, s, so = song()) => (s >= 0 && so.vel?.[k]?.[s]) || 1;
export function setVel(k, s, v) {
  const a = ((song().vel ||= {})[k] ||= []), x = Math.round(Math.max(VEL_MIN, Math.min(1, v)) * 100) / 100;
  if (x < 1) a[s] = x; else delete a[s];
}
// Apagar uma nota leva junto o que era só dela: duração, força e efeito.
export function forgetNote(k, s) {
  const so = song();
  [so.len, so.vel, so.art].forEach(m => { if (m?.[k]) delete m[k][s]; });
}
// Escala da música para destacar no piano roll: { r: 0–11, t: tipo } escolhida, ou null (detectada).
export const scaleChoice = () => song().scale || null;
export function setScale(sc) {
  song().scale = sc;
  emit('panel');
}
export const rateOf = (k, so = song()) => so.rate[k] || 1;
export function setRate(k, r) {
  r = Math.max(RATE_MIN, Math.min(RATE_MAX, r));
  if (Math.abs(r - 1) < 0.002) delete song().rate[k]; else song().rate[k] = r;
  emit('pattern');
}

// ---- grave: um valor por passo, em dB. Sem `from`, vale para a faixa inteira.
export const LOW_MAX = 12;
export const lowAt = (row, s) => song().low[row]?.[s] || 0;
export const hasLow = row => !!song().low[row]?.some((v, s) => v && s < steps());
export function setLow(row, db, from = 0, to = MAX_STEPS - 1) {
  const a = (song().low[row] ||= new Array(MAX_STEPS).fill(0));
  a.fill(Math.round(Math.max(-LOW_MAX, Math.min(LOW_MAX, db))), from, to + 1);
  emit('low', row);
}

// ---- trecho: copiar os passos a..b de uma linha para mais adiante (Duplicar, Repetir até o fim), levando tudo o que
// o passo tem: o valor, o silêncio marcado, o grave, o Hz, o efeito, a duração e a força. O destino é sobrescrito.
const SPAN_FULL = ['low', 'ptune'], SPAN_SPARSE = ['cut', 'art', 'len', 'vel'];
export function copySpan(k, a, b, from, to) {
  const so = song(), L = b - a + 1, p = so.p[k];
  for (let d = from; d <= to; d++) {
    const s = a + ((d - from) % L);
    p[d] = p[s];
    SPAN_FULL.forEach(m => { const x = so[m]?.[k]; if (x) x[d] = x[s] || 0; }); // a linha sem nada mudado não tem a lista
    SPAN_SPARSE.forEach(m => { const x = so[m]?.[k]; if (x?.[s]) x[d] = x[s]; else if (x) delete x[d]; });
  }
}
// Retrato das linhas antes de copiar, para o Desfazer (só vale na mesma música e na mesma parte).
export function spanSnap(keys) {
  const so = song(), m = [...SPAN_FULL, ...SPAN_SPARSE];
  return { so, part: so.cur, steps: so.steps, rows: Object.fromEntries(keys.map(k => [k, {
    p: so.p[k].slice(), ...Object.fromEntries(m.map(x => [x, so[x]?.[k] ? so[x][k].slice() : undefined])) }])) };
}
export function spanRestore(snap) {
  const so = song();
  if (snap.so !== so || snap.part !== so.cur) return false;
  Object.entries(snap.rows).forEach(([k, r]) => {
    r.p.forEach((v, i) => { so.p[k][i] = v; }); // na mesma lista: quem guardou a linha vê a volta
    [...SPAN_FULL, ...SPAN_SPARSE].forEach(x => { if (r[x]) (so[x] ||= {})[k] = r[x]; else if (so[x]) delete so[x][k]; });
  });
  so.steps = snap.steps;
  return true;
}

// ---- partes e arranjo (Playlist). Cada estilo pode ter até 8 partes (A–H): Principal, Drop, Build-up... Cada parte
// guarda os seus passos, grave, Hz por passo, efeitos, duração/força das notas e quantos passos tem. O resto (mesa,
// kit, volume, afinação, BPM próprio, som contínuo) vale para a música toda. A parte aberta fica "espelhada" na
// música (song().p é o p dela), então o resto do código nem sabe que existem partes.
// O arranjo é a linha do tempo: blocos { part, times } tocados em ordem; com o modo arranjo ligado, o Play toca a
// sequência inteira (e recomeça no fim). Desligado, o Play repete só a parte aberta, como sempre.
export const PART_KEYS = ['p', 'cut', 'low', 'ptune', 'art', 'len', 'vel', 'steps'];
export const MAX_PARTS = 8, MAX_BLOCKS = 32, MAX_TIMES = 16;
export const PART_NAMES = ['Principal', 'Variação', 'Drop', 'Build-up', 'Intro', 'Ponte', 'Final', 'Quebra'];
export const partLetter = i => 'ABCDEFGH'[i];
const pick = so => Object.fromEntries(PART_KEYS.map(k => [k, so[k]]));
export function partsOf(so = song()) {
  if (!so.parts) {
    so.parts = [{ name: PART_NAMES[0], ...pick(so) }];
    so.cur = 0;
    so.arr = [{ part: 0, times: 1 }];
    so.songMode = false;
  }
  return so.parts;
}
const savePart = so => Object.assign(partsOf(so)[so.cur], pick(so));
const loadPart = (so, i) => { PART_KEYS.forEach(k => (so[k] = so.parts[i][k])); so.cur = i; };
export const curPart = (so = song()) => (partsOf(so), so.cur);
export const arrOf = (so = song()) => (partsOf(so), so.arr);
export const songMode = (so = song()) => !!(so.parts && so.songMode && so.arr.length);
// Duração de cada bloco do arranjo, em passos (a parte tem o seu tamanho).
// A parte aberta guarda o tamanho na música (pode ter mudado agora); as outras, nelas mesmas.
export const blockSteps = (b, so = song()) => ((b.part === curPart(so) ? so.steps : so.parts[b.part]?.steps) || 0) * b.times;

// Troca a parte aberta. `quiet` não avisa a tela (o sequenciador avisa na hora em que a parte soa de verdade).
export function selectPart(i, quiet = false) {
  const so = song(), ps = partsOf(so);
  if (i < 0 || i >= ps.length) return;
  if (i !== so.cur) { savePart(so); loadPart(so, i); }
  if (!quiet) { emit('pattern'); emit('part'); }
}

// Nova parte: cópia da aberta (para fazer uma variação) ou vazia, com o mesmo tamanho. Abre a nova.
export function newPart(copy) {
  const so = song(), ps = partsOf(so);
  if (ps.length >= MAX_PARTS) return -1;
  savePart(so);
  const used = new Set(ps.map(x => x.name));
  const name = copy ? `${ps[so.cur].name} 2` : PART_NAMES.find(n => !used.has(n)) || `Parte ${partLetter(ps.length)}`;
  const part = copy
    ? structuredClone({ ...ps[so.cur], name })
    : { name, p: Object.fromEntries([...ROWS, ...PACK_ROWS.filter(r => so.mesa.includes(r.k))].map(r => [r.k, new Array(MAX_STEPS).fill(isMel(r.k) ? null : 0)])),
        cut: {}, low: {}, ptune: {}, art: {}, len: {}, vel: {}, steps: so.steps };
  ps.push(part);
  selectPart(ps.length - 1);
  return ps.length - 1;
}

export function renamePart(i, name) {
  const p = partsOf()[i];
  if (!p) return;
  p.name = String(name).trim().slice(0, 20) || PART_NAMES[i] || `Parte ${partLetter(i)}`;
  emit('part');
}

// Apagar uma parte tira os blocos dela do arranjo. Sempre sobra pelo menos uma parte (e um bloco).
export function deletePart(i) {
  const so = song(), ps = partsOf(so);
  if (ps.length < 2 || i < 0 || i >= ps.length) return;
  savePart(so);
  const was = so.cur;
  ps.splice(i, 1);
  so.arr = so.arr.filter(b => b.part !== i).map(b => ({ ...b, part: b.part > i ? b.part - 1 : b.part }));
  if (!so.arr.length) so.arr = [{ part: 0, times: 1 }];
  const next = was === i ? Math.min(i, ps.length - 1) : was > i ? was - 1 : was;
  loadPart(so, next);
  emit('pattern'); emit('part'); emit('arr');
}

// ---- blocos da linha do tempo
export function addBlock(part, at = arrOf().length) {
  const a = arrOf();
  if (a.length >= MAX_BLOCKS || !partsOf()[part]) return;
  a.splice(at, 0, { part, times: 1 });
  emit('arr');
}
export function removeBlock(j) {
  const a = arrOf();
  if (a.length < 2) return;
  a.splice(j, 1);
  emit('arr');
}
export function moveBlock(j, d) {
  const a = arrOf(), k = j + d;
  if (k < 0 || k >= a.length) return;
  [a[j], a[k]] = [a[k], a[j]];
  emit('arr');
}
export function setTimes(j, n) {
  const b = arrOf()[j];
  if (!b) return;
  b.times = Math.max(1, Math.min(MAX_TIMES, n | 0));
  emit('arr');
}
export function setSongMode(on) {
  partsOf();
  song().songMode = !!on;
  emit('arr');
}

// ---- sampler: ajustes de cada espaço (o áudio carregado fica em audio/sampler.js). Valem para todos os estilos,
// como o arquivo. start/end = trecho (0 a 1 do som), rev = ao contrário, loop = repete o trecho enquanto a nota
// durar (senão One-shot: toca o trecho uma vez), root = nota original do sample (0 = dó … 11 = si; null = não sei).
export const SMP_MIN_GAP = 0.002;
// a d s r = envelope ADSR do volume (segundos; s de 0 a 1). O padrão deixa o sample como foi gravado.
export const SMP_ENV = { a: [0, 2], d: [0, 2], s: [0, 1], r: [0, 3] };
export const smpOf = k => (state.smp[k] ||= { start: 0, end: 1, rev: false, loop: false, root: null, a: 0, d: 0.2, s: 1, r: 0.01 });
export function setSmp(k, patch) {
  const o = Object.assign(smpOf(k), patch);
  o.start = Math.max(0, Math.min(1 - SMP_MIN_GAP, o.start));
  o.end = Math.max(o.start + SMP_MIN_GAP, Math.min(1, o.end));
  Object.entries(SMP_ENV).forEach(([key, [lo, hi]]) => { o[key] = Math.max(lo, Math.min(hi, +o[key] || 0)); });
  emit('smp', k);
}

// ---- Meu synth: ajustes de cada um (valem para todos os estilos). `preset` = de qual preset veio; mexer num
// ajuste o marca como 'custom' (feito à mão); `from` lembra de qual preset ele partiu.
// Ajustes que vieram depois (desafinação do oscilador 2 e distorção): quem não tem, fica sem (0).
const SYN_ZERO = { det2: 0, drive: 0, dmix: 0 };
// Preset com que cada instrumento começa: os de synth têm o seu; os outros, um que combina com o papel deles.
const synStart = k => SYN_DEFAULT[k] || (rowOf(k)?.role === 'baixo' ? (k === 'bass' ? 'sub' : 'gbass') : rowOf(k)?.mel === 'acorde' ? 'wide' : 'lead');
export const synOf = k => {
  const o = (state.syn[k] ||= { preset: synStart(k), ...SYN_ZERO, ...presetOf(synStart(k)).p });
  for (const key in SYN_ZERO) if (!Number.isFinite(o[key])) o[key] = 0;
  return o;
};
export function setSyn(k, patch, keepPreset = false) {
  const o = synOf(k);
  for (const [key, v] of Object.entries(patch)) {
    if (key === 'w1' || key === 'w2') { if (WAVES[v] || (key === 'w2' && v === 'off')) o[key] = v; continue; }
    const lim = SYN_LIMITS[key];
    if (lim && Number.isFinite(+v)) o[key] = Math.max(lim[0], Math.min(lim[1], +v));
  }
  if (!keepPreset && o.preset !== 'custom') { o.from = o.preset; o.preset = 'custom'; }
  emit('syn', k);
}
export function setSynPreset(k, id) {
  const p = presetOf(id);
  if (!p) return;
  setSyn(k, { ...SYN_ZERO, ...p.p }, true); // um preset sem distorção tira a do preset anterior
  synOf(k).preset = synOf(k).from = id;
  emit('syn', k);
}

// Montar o som à mão nos outros instrumentos de nota (state.hand[k] = true): o som original sai e entra o synth do
// painel. Vale para todos os estilos, como os ajustes do synth; desligar volta ao som original e guarda os ajustes.
export const canSyn = k => !!rowOf(k)?.syn || HAND_KEYS.includes(k);
export const usesSyn = k => !!rowOf(k)?.syn || (!!state.hand[k] && HAND_KEYS.includes(k));
export function setHand(k, v) {
  if (!HAND_KEYS.includes(k) || !!state.hand[k] === !!v) return;
  if (v) state.hand[k] = true; else delete state.hand[k];
  emit('hand', k);
  emit('syn', k);
}

export function resetPattern() {
  delete state.songs[style().id];
  state.bpm = style().bpm;
  state.swing = style().swing;
  emit('style');
}

// Apaga os passos de um instrumento (notas, força, duração, rolls e o modo Contínuo); afinação e BPM ficam.
function wipe(so, k) {
  so.p[k].fill(isMel(k) ? null : 0);
  delete so.auto[k]; delete so.cut[k];
  [so.len, so.vel, so.art].forEach(m => { if (m) delete m[k]; });
}
export function clearPattern() {
  const so = song();
  so.mesa.forEach(k => wipe(so, k));
  emit('pattern');
}
export function clearTrack(k) {
  const so = song();
  if (!so.p[k]) return;
  wipe(so, k);
  emit('pattern');
}
