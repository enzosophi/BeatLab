// Mixer, em duas vistas dentro da mesma caixa:
//   a lista de canais: um por instrumento da mesa, mais o Master, cada um com nome, medidor, volume, pan, solo (S),
//   mudo (M) e as etiquetas dos efeitos ligados;
//   o canal aberto (clique no nome ou em "Efeitos"): ocupa a caixa inteira, com a capa do instrumento, o kit, o
//   volume e o pan, o EQ com a curva desenhada e um cartão por efeito (compressor, sidechain, saturação, bitcrusher,
//   delay e convolução), cada um com o seu interruptor e botões giratórios. O X (ou Esc) volta para a lista.
//   O primeiro cartão é o Som: Low-pass com ressonância e Decay, Sustain e Release de cada nota. Nos instrumentos de
//   synth (House bass, Meu synth 1 e 2) ele mexe no próprio synth, sem interruptor, e tem também a onda (os mesmos
//   ajustes do painel de knob na mesa); nos outros, liga um filtro e um envelope por cima do som do instrumento.
// Trocar o kit de um instrumento só deixa misturar kits (o bumbo do Jump 2000 com as palmas do Hardstyle, por exemplo).
import { TIMBRES } from '../data/timbres.js';
import { iconOf, iconSVG } from './icons.js';
import { song, bank, on, volOf, setVol, isMuted, setMute, kitOf, setKit, timbreOf, setTimbre, VOL_MAX, isSolo, setSolo, isSilenced, panOf, setPan, eqOf, setEq, hasEq, EQ_HP, EQ_LP, compOf, setComp, scOf, setSc, COMP_LIM, SC_LIM, satOf, setSat, SAT_LIM, SAT_KINDS, crushOf, setCrush, CRUSH_LIM, CRUSH_PRESETS, dlyOf, setDly, DLY_LIM, DLY_NOTES, convOf, setConv, CONV_LIM, rvbOf, setRvb, RVB_LIM, CONV_KINDS, CONV_FILTERS, synOf, setSyn, toneOf, setTone, TONE_LIM, usesSyn } from '../state.js';
import { WAVES, SYN_LIMITS, presetOf } from '../data/synths.js';
import { rowOf, HAND_KEYS } from '../data/rows.js';
import { BANKS } from '../data/banks.js';
import { nameOf } from '../data/names.js';
import { audition, isPlaying } from '../audio/sequencer.js';
import { meterOn, meterOff, meterPeak, compReduction } from '../audio/channels.js';
import { crusherSupported } from '../audio/crusher.js';
import { packOf } from '../audio/packs.js';
import { screenNow } from './screens.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const box = document.getElementById('mixer');
const status = {}; // id do kit -> 'loading' | 'ready' | 'partial' | 'error'
const SYN_ROWS = ['kick', 'snare', 'clap', 'ch', 'oh']; // os kits sem samples só mudam o timbre da bateria sintetizada
let focus = null; // canal aberto (um instrumento ou 'master'); null = a lista

// Kits que têm este instrumento: o Sintetizado sempre; os outros, se trazem o sample (ou o timbre) dele.
const kitsFor = k => BANKS.filter(b => b.id === 'synth' || b.f?.[k] || (b.syn && !b.f && SYN_ROWS.includes(k)));
const pct = v => Math.round(v * 100) + '%';
const panText = v => (!v ? 'C' : (v < 0 ? 'E ' : 'D ') + Math.round(Math.abs(v) * 100));
// ---- EQ: os controles andam em escala logarítmica (cada oitava ocupa o mesmo espaço), como o ouvido ouve.
const EQ = { hp: EQ_HP, lp: EQ_LP };
const toPos = (key, f) => Math.round((Math.log(f / EQ[key][0]) / Math.log(EQ[key][1] / EQ[key][0])) * 1000);
const toHz = (key, p) => EQ[key][0] * (EQ[key][1] / EQ[key][0]) ** (p / 1000);
const isOff = (key, f) => (key === 'hp' ? f <= EQ_HP[0] : f >= EQ_LP[1]);
const hzText = f => (f >= 1000 ? (f / 1000).toFixed(f >= 10000 ? 0 : 1).replace('.', ',') + ' kHz' : Math.round(f) + ' Hz');
const eqText = (key, f) => (isOff(key, f) ? 'desl.' : hzText(f));
const eqSay = (key, f) => (isOff(key, f) ? 'desligado' : `${key === 'hp' ? 'corta abaixo de' : 'corta acima de'} ${hzText(f)}`);
// Curva da resposta (de 20 Hz a 20 kHz, de +3 a −30 dB), calculada pelos próprios filtros do navegador num contexto
// de áudio parado (não toca nada, só faz a conta).
const N = 48, FREQS = Float32Array.from({ length: N }, (_, i) => 20 * 1000 ** (i / (N - 1)));
let probe = null;
function curvePath(k) {
  const e = eqOf(k), mag = new Float32Array(N).fill(1);
  if (hasEq(k)) {
    probe ||= new OfflineAudioContext(1, 1, 44100);
    const tmp = new Float32Array(N), ph = new Float32Array(N);
    [['highpass', e.hp, !isOff('hp', e.hp)], ['lowpass', e.lp, !isOff('lp', e.lp)]].forEach(([type, f, on]) => {
      if (!on) return;
      const b = probe.createBiquadFilter();
      b.type = type; b.frequency.value = f; b.Q.value = Math.SQRT1_2;
      b.getFrequencyResponse(FREQS, tmp, ph);
      tmp.forEach((m, i) => (mag[i] *= m));
    });
  }
  const y = m => Math.max(0, Math.min(22, ((3 - 20 * Math.log10(m || 1e-6)) / 33) * 22));
  return 'M' + Array.from(mag, (m, i) => `${((i / (N - 1)) * 160).toFixed(1)} ${y(m).toFixed(1)}`).join('L');
}

// ---- botão giratório: o <input type=range> continua lá (teclado e leitor de tela), invisível por cima do desenho.
// Arrastar para cima ou para a direita aumenta (veja initMixer); as setas do teclado também.
const frac = i => (i.value - i.min) / (i.max - i.min || 1);
function paintKnobs(root = box) {
  root.querySelectorAll('.rk input').forEach(i => i.closest('.rk').style.setProperty('--p', frac(i).toFixed(3)));
}
const knob = (name, tip, input, out) =>
  `<label class="dk rk" title="${esc(tip)}"><span class="rkd" aria-hidden="true"><i></i></span><span class="rkn">${name}</span>${out}${input}</label>`;
const eqKnob = (k, key) => {
  const f = eqOf(k)[key];
  return knob(key.toUpperCase(),
    key === 'hp' ? 'Passa-altas: tira o grave abaixo desta frequência (limpa embolação). Duplo clique desliga.' : 'Passa-baixas: tira o agudo acima desta frequência (abafa, joga para trás). Duplo clique desliga.',
    `<input type="range" min="0" max="1000" step="1" value="${toPos(key, f)}" data-eq="${key}" data-k="${k}" aria-label="${key === 'hp' ? 'Passa-altas' : 'Passa-baixas'} de ${nameOf(k)}" aria-valuetext="${eqSay(key, f)}">`,
    `<output data-eqo="${key}">${eqText(key, f)}</output>`);
};

// ---- os efeitos de cada canal: os ajustes de cada um, com nome, limites, formato e dica.
const ms = s => (s < 1 ? Math.round(s * 1000) + ' ms' : s.toFixed(2).replace('.', ',') + ' s');
const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toString().replace('.', ',');
const DYN = {
  cp: {
    th: { n: 'Threshold', lim: COMP_LIM.th, step: 1, fmt: v => sgn(v) + ' dB', tip: 'A partir de que volume o compressor começa a abaixar. Mais baixo = comprime mais.' },
    ratio: { n: 'Ratio', lim: COMP_LIM.ratio, step: 0.5, fmt: v => String(v).replace('.', ',') + ':1', tip: 'Quanto abaixa o que passa do threshold. 4:1 = cada 4 dB acima viram 1. 20:1 é quase um limitador.' },
    att: { n: 'Ataque', lim: COMP_LIM.att, log: true, fmt: ms, tip: 'Quanto tempo leva para começar a abaixar. Curto amacia o ataque; longo deixa a batida passar.' },
    rel: { n: 'Soltura', lim: COMP_LIM.rel, log: true, fmt: ms, tip: 'Quanto tempo leva para soltar depois que o som baixa.' },
    gain: { n: 'Ganho', lim: COMP_LIM.gain, step: 0.5, fmt: v => sgn(v) + ' dB', tip: 'Compensa o volume que o compressor tirou.' },
  },
  sc: {
    depth: { n: 'Quanto abaixa', lim: SC_LIM.depth, step: 0.01, fmt: v => Math.round(v * 100) + '%', tip: 'Quanto o canal abaixa a cada batida do gatilho.' },
    rel: { n: 'Volta', lim: SC_LIM.rel, log: true, fmt: ms, tip: 'Quanto tempo leva para o volume voltar depois da batida: o “bombear”.' },
  },
  sat: {
    drive: { n: 'Drive', lim: SAT_LIM.drive, step: 0.5, fmt: v => sgn(v) + ' dB', tip: 'Quanto o som é empurrado para dentro da saturação. Mais = mais quente e mais sujo.' },
    mix: { n: 'Mix', lim: SAT_LIM.mix, step: 0.01, fmt: v => Math.round(v * 100) + '%', tip: 'Quanto do som saturado entra; o resto é o som limpo (saturação paralela).' },
    out: { n: 'Saída', lim: SAT_LIM.out, step: 0.5, fmt: v => sgn(v) + ' dB', tip: 'Volume depois da saturação.' },
    wow: { n: 'Wow', lim: SAT_LIM.wow, step: 0.01, fmt: v => Math.round(v * 100) + '%', tip: 'Só na Fita: a afinação balança de leve, como num toca-fitas velho.' },
  },
  dly: {
    fb: { n: 'Repetições', lim: DLY_LIM.fb, step: 0.01, fmt: v => Math.round(v * 100) + '%', tip: 'Quanto cada eco volta. Mais = mais repetições até sumir.' },
    mix: { n: 'Mix', lim: DLY_LIM.mix, step: 0.01, fmt: v => Math.round(v * 100) + '%', tip: 'Volume dos ecos junto do som.' },
  },
  conv: {
    mix: { n: 'Mix', lim: CONV_LIM.mix, step: 0.01, fmt: v => Math.round(v * 100) + '%', tip: 'Nos filtros, quanto do som sai pelo aparelho (100% = só ele). Nos espaços, quanto do ambiente soma ao som.' },
  },
  rvb: {
    size: { n: 'Tamanho', lim: RVB_LIM.size, log: true, fmt: v => v.toFixed(1).replace('.', ',') + ' s', tip: 'Quanto tempo a cauda leva para sumir. Curto = sala; longo = salão, catedral.' },
    pre: { n: 'Pré-delay', lim: RVB_LIM.pre, step: 0.005, fmt: v => Math.round(v * 1000) + ' ms', tip: 'Silêncio antes da cauda. Um pouco deixa o ataque limpo na frente do reverb.' },
    bright: { n: 'Brilho', lim: RVB_LIM.bright, step: 0.05, fmt: v => Math.round(v * 100) + '%', tip: 'Quanto agudo a cauda tem. Baixo = escuro e macio; alto = claro, como uma placa.' },
    low: { n: 'Corte grave', lim: RVB_LIM.low, log: true, fmt: v => hzText(v), tip: 'Tira o grave só da cauda, abaixo desta frequência, para não embolar.' },
    mix: { n: 'Mix', lim: RVB_LIM.mix, step: 0.01, fmt: v => Math.round(v * 100) + '%', tip: 'Quanto da cauda entra junto do som.' },
  },
  syn: {
    cut: { n: 'Low-pass', lim: SYN_LIMITS.cut, log: true, fmt: v => hzText(v), tip: 'Filtro passa-baixas: acima desta frequência o som é abafado. Mais baixo = mais escuro e redondo.' },
    res: { n: 'Ressonância', lim: SYN_LIMITS.res, step: 0.1, fmt: v => v.toFixed(1).replace('.', ','), tip: 'Reforça o som bem no corte do filtro. Alto = o “uiu” do acid.' },
    d: { n: 'Decay', lim: [0.005, SYN_LIMITS.d[1]], log: true, fmt: ms, tip: 'Quanto tempo a nota leva para cair do pico até o Sustain. Curto = estalado.' },
    s: { n: 'Sustain', lim: SYN_LIMITS.s, step: 0.01, fmt: v => Math.round(v * 100) + '%', tip: 'O volume que fica enquanto a nota dura. 0 = a nota some sozinha (pluck).' },
    r: { n: 'Release', lim: [0.01, SYN_LIMITS.r[1]], log: true, fmt: ms, tip: 'Quanto tempo o som leva para sumir depois que a nota acaba.' },
    drive: { n: 'Drive', lim: SYN_LIMITS.drive, step: 1, fmt: v => (v ? '+' + Math.round(v) + ' dB' : 'sem'), tip: 'Quanto o som é empurrado na distorção, depois do filtro. 0 = sem distorção.' },
    dmix: { n: 'Mix', lim: SYN_LIMITS.dmix, step: 0.01, fmt: v => Math.round(v * 100) + '%', tip: 'Quanto do som distorcido entra. O resto passa limpo e segura o subgrave.' },
  },
  tone: {
    cut: { n: 'Low-pass', lim: TONE_LIM.cut, log: true, fmt: v => (v >= TONE_LIM.cut[1] ? 'aberto' : hzText(v)), tip: 'Filtro passa-baixas: acima desta frequência o som é abafado. No máximo, fica aberto (sem filtro).' },
    res: { n: 'Ressonância', lim: TONE_LIM.res, step: 0.1, fmt: v => v.toFixed(1).replace('.', ','), tip: 'Reforça o som bem no corte do filtro. Alto = o “uiu” do acid.' },
    d: { n: 'Decay', lim: TONE_LIM.d, log: true, fmt: ms, tip: 'Quanto tempo cada nota leva para cair até o Sustain. Curto = estalado.' },
    s: { n: 'Sustain', lim: TONE_LIM.s, step: 0.01, fmt: v => Math.round(v * 100) + '%', tip: 'O volume que fica enquanto a nota dura. 100% = como o som original; 0 = a nota some sozinha.' },
    r: { n: 'Release', lim: TONE_LIM.r, log: true, fmt: ms, tip: 'Quanto tempo o som leva para sumir depois que a nota acaba (no fim do passo, ou da duração puxada).' },
  },
  crush: {
    bits: { n: 'Bits', lim: CRUSH_LIM.bits, step: 1, fmt: v => v + ' bits', tip: 'Quantos degraus de volume sobram. 16 = limpo; 12 = sampler antigo; 8 = lo-fi; 4 = videogame.' },
    rate: { n: 'Taxa', lim: CRUSH_LIM.rate, log: true, fmt: v => hzText(v), tip: 'Quantas vezes por segundo o som é amostrado. Mais baixo = mais abafado e metálico.' },
    mix: { n: 'Mix', lim: CRUSH_LIM.mix, step: 0.01, fmt: v => Math.round(v * 100) + '%', tip: 'Quanto do som esmagado entra; o resto é o som limpo.' },
  },
};
const SET = { tone: setTone, cp: setComp, sc: setSc, sat: setSat, crush: setCrush, dly: setDly, conv: setConv, rvb: setRvb };
const WHO = { syn: 'do som', tone: 'do som', cp: 'do compressor', sc: 'do sidechain', sat: 'da saturação', crush: 'do bitcrusher', dly: 'do delay', conv: 'da convolução', rvb: 'do reverb' };
const dPos = (d, v) => (d.log ? Math.round((Math.log(v / d.lim[0]) / Math.log(d.lim[1] / d.lim[0])) * 1000) : v);
const dVal = (d, p) => (d.log ? Math.round(d.lim[0] * (d.lim[1] / d.lim[0]) ** (p / 1000) * 1000) / 1000 : +p);
const dynOf = (kind, k) => ({ syn: synOf, tone: toneOf, cp: compOf, sc: scOf, sat: satOf, crush: crushOf, dly: dlyOf, conv: convOf, rvb: rvbOf })[kind](k);
const masterName = k => (k === 'master' ? 'Master' : nameOf(k));
function dynKnob(kind, key, k) {
  const d = DYN[kind][key], v = dynOf(kind, k)[key];
  return knob(d.n, d.tip,
    `<input type="range" data-dkind="${kind}" data-dkey="${key}" data-k="${k}" min="${d.log ? 0 : d.lim[0]}" max="${d.log ? 1000 : d.lim[1]}" step="${d.log ? 1 : d.step}"
        value="${dPos(d, v)}" aria-label="${d.n} ${WHO[kind]} de ${masterName(k)}" aria-valuetext="${d.fmt(v)}">`,
    `<output data-dko="${kind}.${key}">${d.fmt(v)}</output>`);
}
const knobsOf = (kind, k, on) => `<div class="dknobs fxk${on ? '' : ' off'}" data-dknobs="${kind}">${Object.keys(DYN[kind]).map(key => dynKnob(kind, key, k)).join('')}</div>`;

const SAT_NAME = { tape: 'Fita', clip: 'Soft clip', dist: 'Distorção' };
const SAT_TIP = {
  tape: 'Fita: arredonda os picos e esquenta o grave. O Wow faz a fita oscilar.',
  clip: 'Soft clip: limpo até perto do teto e só arredonda os picos. Mais Drive = mais alto, sem estourar.',
  dist: 'Distorção: corta os picos de vez. Agressivo, cheio de harmônicos.',
};
const CRUSH_NAME = { mpc: 'MPC', lofi: 'Lo-fi', chip: 'Chiptune' };
const CRUSH_TIP = { mpc: 'Sampler clássico: 12 bits a 40 kHz. Só um grão a mais.', lofi: 'Lo-fi: 8 bits a 12 kHz. Abafado e granulado.', chip: 'Chiptune: 4 bits a 8 kHz. Videogame antigo.' };
const presetIs = (b, id) => b.bits === CRUSH_PRESETS[id].bits && b.rate === CRUSH_PRESETS[id].rate;
const CAN_CRUSH = crusherSupported();
const NOTE_NAME = { 4: '1/4', 8: '1/8', '8d': '1/8 pont.', 16: '1/16' };
const NOTE_TIP = { 4: 'Um eco por tempo (semínima).', 8: 'Dois ecos por tempo (colcheia).', '8d': 'Três quartos de tempo: o eco “galopado” que cruza a batida.', 16: 'Quatro ecos por tempo (semicolcheia): quase um dobrado.' };
const CONV_NAME = { phone: 'Telefone', radio: 'Rádio', cab: 'Caixa de guitarra', room: 'Sala', plate: 'Placa', spring: 'Mola', hall: 'Catedral' };
const CONV_TIP = {
  phone: 'O som sai de um telefone: só os médios, fino e apertado.',
  radio: 'Rádio de pilha: sem grave nem agudo, com a cor de caixinha.',
  cab: 'Caixa de guitarra: corta o agudo áspero e põe a ressonância do falante. Boa depois da distorção.',
  room: 'Sala pequena: o som ganha paredes perto, sem cauda longa.',
  plate: 'Placa: o reverb metálico e brilhante dos estúdios antigos, ótimo em caixa e voz.',
  spring: 'Mola: o reverb tremido de amplificador de guitarra e de dub.',
  hall: 'Catedral: cauda enorme e escura, para pads e efeitos.',
};

// ---- etiquetas dos efeitos ligados (na lista de canais)
function tagsOf(k) {
  const t = [], m = k === 'master', s = satOf(k);
  if (!m && !usesSyn(k) && toneOf(k).on) t.push('Som');
  if (!m && hasEq(k)) t.push('EQ');
  if (!m && compOf(k).on) t.push('Comp');
  if (!m && scOf(k).on) t.push(scOf(k).src === 'lfo' ? 'Sidechain LFO' : 'Sidechain');
  if (s.on) t.push(SAT_NAME[s.mode]);
  if (CAN_CRUSH && crushOf(k).on) t.push('Bitcrusher');
  if (!m && dlyOf(k).on) t.push('Delay ' + NOTE_NAME[dlyOf(k).note]);
  if (!m && convOf(k).on) t.push(CONV_NAME[convOf(k).kind]);
  if (!m && rvbOf(k).on) t.push('Reverb');
  return t;
}
const tagsHTML = k => { const t = tagsOf(k); return t.length ? t.map(x => `<span>${x}</span>`).join('') : '<em>sem efeitos</em>'; };
const showTags = k => { const el = box.querySelector(`[data-tags="${k}"]`); if (el) el.innerHTML = tagsHTML(k); };

// ---- desenhinho de cada efeito (só enfeite): na cor do neon, apagado com o efeito desligado.
const P = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i)).map((p, i) => (i ? 'L' : 'M') + p.map(v => v.toFixed(1)).join(' ')).join('');
const svg = d => `<svg class="fxart" viewBox="0 0 200 44" preserveAspectRatio="none" aria-hidden="true">${d}</svg>`;
const ART = {
  cp: svg(`<path d="${P(100, i => [i * 2, 22 - Math.max(-9, Math.min(9, 18 * Math.sin(i / 3.2) * (0.4 + 0.6 * Math.abs(Math.sin(i / 23)))))])}"/><path class="dim" d="M0 13H200M0 31H200"/>`),
  sc: svg(`<path d="${Array.from({ length: 5 }, (_, b) => `M${b * 40} 6L${b * 40 + 2} 36C${b * 40 + 14} 36 ${b * 40 + 22} 6 ${b * 40 + 40} 6`).join('')}"/>`),
  sat: svg(Array.from({ length: 14 }, (_, j) => `<path d="${P(11, i => [8 + j * 14 + 3.2 * Math.sin(i * 1.4 + j), 4 + i * 3.3])}"/>`).join('')),
  crush: svg(`<path d="${P(40, i => [i * 5, 22 - Math.round(Math.sin(i / 3.2) * 3) * 5.5])}" style="stroke-linejoin:miter"/>`),
  dly: svg(Array.from({ length: 7 }, (_, i) => `<path d="M${4 + i * 28} 40Q${18 + i * 28} ${40 - 70 * 0.72 ** i} ${32 + i * 28} 40"/>`).join('')),
  rvb: svg(`<path d="M4 40L4 6"/><path d="${P(96, i => [8 + i * 2, 40 - 30 * Math.exp(-i / 24) * Math.abs(Math.sin(i * 1.7))])}"/>`),
  conv: svg(Array.from({ length: 5 }, (_, r) => `<ellipse cx="100" cy="22" rx="${18 + r * 18}" ry="${5 + r * 4}"/>`).join('') + '<circle cx="100" cy="22" r="3" class="fill"/>'),
};
// Desenho da onda escolhida no cartão Som.
const WAVE_ART = {
  sine: P(100, i => [i * 2, 22 - 15 * Math.sin(i / 100 * Math.PI * 6)]),
  square: Array.from({ length: 6 }, (_, i) => `${i ? 'L' : 'M'}${i * 33.3} ${i % 2 ? 37 : 7}L${(i + 1) * 33.3} ${i % 2 ? 37 : 7}`).join(''),
  sawtooth: Array.from({ length: 3 }, (_, i) => `${i ? 'L' : 'M'}${i * 66.7} 37L${(i + 1) * 66.7} 7L${(i + 1) * 66.7} 37`).join(''),
  triangle: Array.from({ length: 7 }, (_, i) => `${i ? 'L' : 'M'}${i * 33.3} ${i % 2 ? 7 : 37}`).join(''),
};
const waveArt = w => svg(`<path data-wart d="${WAVE_ART[w] || WAVE_ART.sine}"/>`);
const presetText = o => (o.preset === 'custom' ? `Feito à mão${presetOf(o.from) ? `, a partir de ${presetOf(o.from).n}` : ''}` : presetOf(o.preset)?.n || '');
function synCard(k) {
  const o = synOf(k);
  return card('syn', k, 'Som', true, '',
    `<small class="mnote" data-synp="${k}">${presetText(o)}</small>`
    + chips(`Formato de onda de ${nameOf(k)}`, `<span class="smlab">Onda</span>` + Object.entries(WAVES).map(([w, n]) => `<button class="chip smode" data-synwave="${w}" data-k="${k}" aria-pressed="${w === o.w1}" title="Formato de onda: ${n}">${n}</button>`).join(''))
    + knobsOf('syn', k, true), waveArt(o.w1));
}

// Os outros instrumentos: filtro e envelope por cima do som (a onda deles é fixa).
const ENV_ART = svg('<path d="M4 40L14 4C40 20 60 22 90 22L150 22C165 30 178 38 196 40"/><path class="dim" d="M0 41H200"/>');
const toneCard = k => card('tone', k, 'Som', toneOf(k).on, 'Liga o filtro e o envelope do som deste instrumento',
  knobsOf('tone', k, toneOf(k).on) + `<small class="mnote">${HAND_KEYS.includes(k) ? 'Para escolher a onda, monte o som à mão: botão de knob na linha do instrumento, na mesa.' : 'Formato de onda: só nos instrumentos de synth (House bass, Meu synth). Este som tem a onda fixa.'}</small>`, ENV_ART);

// Um cartão de efeito: título, interruptor, desenho e os ajustes.
const card = (kind, k, title, onNow, tip, body, art = '') => `<section class="fxcard${onNow ? ' on' : ''}" data-card="${kind}">
    <header><h4>${title}</h4>${SET[kind] ? `<button class="sw dtog" data-dtog="${kind}" data-k="${k}" aria-pressed="${onNow}" aria-label="${title}: ligar ou desligar" title="${esc(tip)}"><i></i></button>` : ''}</header>
    ${art}${body}
  </section>`;
const chips = (group, list) => `<div class="smodes" role="group" aria-label="${group}">${list}</div>`;
function cardsHTML(k) {
  const sat = satOf(k), b = crushOf(k), who = masterName(k);
  const satC = card('sat', k, 'Saturação', sat.on, `Liga a saturação ${k === 'master' ? 'da música inteira' : 'deste instrumento'}`,
    chips(`Tipo de saturação de ${who}`, SAT_KINDS.map(m => `<button class="chip smode" data-satmode="${m}" data-k="${k}" aria-pressed="${m === sat.mode}" title="${esc(SAT_TIP[m])}">${SAT_NAME[m]}</button>`).join('')) + knobsOf('sat', k, sat.on), ART.sat);
  const crushC = CAN_CRUSH
    ? card('crush', k, 'Bitcrusher', b.on, 'Bitcrusher: menos bits e menos amostras por segundo, para a textura de sampler antigo, lo-fi ou videogame',
      chips(`Ajustes rápidos do bitcrusher de ${who}`, Object.keys(CRUSH_PRESETS).map(id => `<button class="chip smode" data-crushp="${id}" data-k="${k}" aria-pressed="${presetIs(b, id)}" title="${esc(CRUSH_TIP[id])}">${CRUSH_NAME[id]}</button>`).join('')) + knobsOf('crush', k, b.on), ART.crush)
    : card('crushna', k, 'Bitcrusher', false, '', '<small class="mnote">Indisponível: o navegador só libera em página segura (https).</small>', ART.crush);
  if (k === 'master') return satC + crushC;
  const synC = usesSyn(k) ? synCard(k) : toneCard(k);
  const c = compOf(k), s = scOf(k), d = dlyOf(k), cv = convOf(k), srcs = song().mesa.filter(x => x !== k && x !== 'sidechain');
  if (s.src !== 'lfo' && !srcs.includes(s.src)) srcs.unshift(s.src);
  const kinds = (label, list) => `<span class="smlab">${label}</span>${list.map(x => `<button class="chip smode" data-convkind="${x}" data-k="${k}" aria-pressed="${x === cv.kind}" title="${esc(CONV_TIP[x])}">${CONV_NAME[x]}</button>`).join('')}`;
  return synC + card('eq', k, 'EQ', hasEq(k), '', `<div class="fxk">${eqKnob(k, 'hp')}${eqKnob(k, 'lp')}</div>`,
    `<svg class="eqc fxart" viewBox="0 0 160 22" preserveAspectRatio="none" aria-hidden="true"><path d="${curvePath(k)}"/></svg>`)
    + card('cp', k, 'Compressor', c.on, 'Compressor: deixa o volume mais parelho, abaixando o que passa do threshold',
      `<div class="grrow"><span class="gr" title="Quanto o compressor está abaixando agora (enquanto toca)"><i data-gr="${k}"></i></span><output data-gro="${k}">${c.on ? '0 dB' : ''}</output></div>` + knobsOf('cp', k, c.on), ART.cp)
    + card('sc', k, 'Sidechain', s.on, 'Sidechain: este canal abaixa a cada batida do gatilho (o “bombear” do house e do trap)',
      `<label class="dsrc">Gatilho <select data-scsrc="${k}" aria-label="Gatilho do sidechain de ${nameOf(k)}">${srcs.map(x => `<option value="${x}"${x === s.src ? ' selected' : ''}>${nameOf(x)}</option>`).join('')}<option value="lfo"${s.src === 'lfo' ? ' selected' : ''} title="Sem gatilho: abaixa em cada tempo da música (passos 1, 5, 9 e 13), seguindo o BPM">No tempo (LFO)</option></select></label>` + knobsOf('sc', k, s.on), ART.sc)
    + satC + crushC
    + card('dly', k, 'Delay', d.on, 'Delay: ecos no tempo da música (seguem o BPM)',
      chips(`Tempo do delay de ${who}`, DLY_NOTES.map(n => `<button class="chip smode" data-dlynote="${n}" data-k="${k}" aria-pressed="${n === d.note}" title="${esc(NOTE_TIP[n])}">${NOTE_NAME[n]}</button>`).join('')
        + `<button class="chip smode" data-dlyping data-k="${k}" aria-pressed="${d.ping}" title="Ping-pong: os ecos alternam entre a esquerda e a direita">Ping-pong</button>`) + knobsOf('dly', k, d.on), ART.dly)
    + card('conv', k, 'Convolução', cv.on, 'Convolução: o som passa pela resposta de um aparelho ou de um lugar',
      chips(`Tipo de convolução de ${who}`, kinds('Filtros', CONV_FILTERS) + kinds('Espaços', CONV_KINDS.filter(x => !CONV_FILTERS.includes(x)))) + knobsOf('conv', k, cv.on), ART.conv)
    + card('rvb', k, 'Reverb', rvbOf(k).on, 'Reverb só deste instrumento, com tamanho, pré-delay e brilho próprios',
      knobsOf('rvb', k, rvbOf(k).on), ART.rvb);
}

// ---- atualizar o canal aberto quando algo muda (pela pessoa ou por fora: outro estilo, projeto aberto)
const opened = k => (focus === k ? box.querySelector(`.strip.focus[data-k="${k}"]`) : null);
function syncCard(s, kind, onNow) {
  s.querySelector(`[data-card="${kind}"]`)?.classList.toggle('on', onNow);
  s.querySelector(`[data-dtog="${kind}"]`)?.setAttribute('aria-pressed', onNow);
  s.querySelector(`[data-dknobs="${kind}"]`)?.classList.toggle('off', !onNow);
}
function syncKnobs(s, kind, k) {
  const o = dynOf(kind, k);
  Object.keys(DYN[kind]).forEach(key => {
    const d = DYN[kind][key], v = o[key], i = s.querySelector(`[data-dkind="${kind}"][data-dkey="${key}"]`);
    if (!i) return;
    s.querySelector(`[data-dko="${kind}.${key}"]`).textContent = d.fmt(v);
    i.setAttribute('aria-valuetext', d.fmt(v));
    if (document.activeElement !== i) i.value = dPos(d, v);
  });
}
function showDyn(k) {
  showTags(k);
  const s = opened(k);
  if (!s || !s.querySelector('[data-card="cp"]')) return;
  const c = compOf(k);
  syncCard(s, 'cp', c.on);
  syncCard(s, 'sc', scOf(k).on);
  if (!c.on) { s.querySelector(`[data-gro="${k}"]`).textContent = ''; s.querySelector(`[data-gr="${k}"]`).style.width = '0'; }
  ['cp', 'sc'].forEach(kind => syncKnobs(s, kind, k));
  paintKnobs(s);
}
function showSat(k) {
  showTags(k);
  const s = opened(k);
  if (!s) return;
  const st = satOf(k), bc = crushOf(k);
  s.querySelectorAll('[data-satmode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.satmode === st.mode));
  s.querySelector('[data-dkind="sat"][data-dkey="wow"]')?.closest('label').classList.toggle('na', st.mode !== 'tape');
  s.querySelectorAll('[data-crushp]').forEach(b => b.setAttribute('aria-pressed', presetIs(bc, b.dataset.crushp)));
  syncCard(s, 'sat', st.on);
  syncKnobs(s, 'sat', k);
  if (CAN_CRUSH) { syncCard(s, 'crush', bc.on); syncKnobs(s, 'crush', k); }
  paintKnobs(s);
}
function showSpace(k) {
  showTags(k);
  const s = opened(k);
  if (!s || !s.querySelector('[data-card="dly"]')) return;
  const d = dlyOf(k), c = convOf(k);
  s.querySelector('[data-dlyping]').setAttribute('aria-pressed', d.ping);
  s.querySelectorAll('[data-dlynote]').forEach(b => b.setAttribute('aria-pressed', b.dataset.dlynote === d.note));
  s.querySelectorAll('[data-convkind]').forEach(b => b.setAttribute('aria-pressed', b.dataset.convkind === c.kind));
  syncCard(s, 'dly', d.on);
  syncCard(s, 'conv', c.on);
  syncCard(s, 'rvb', rvbOf(k).on);
  ['dly', 'conv', 'rvb'].forEach(kind => syncKnobs(s, kind, k));
  paintKnobs(s);
}
function showTone(k) {
  showTags(k);
  const s = opened(k);
  if (!s || !s.querySelector('[data-card="tone"]')) return;
  syncCard(s, 'tone', toneOf(k).on);
  syncKnobs(s, 'tone', k);
  paintKnobs(s);
}
function showSyn(k) {
  const s = opened(k);
  if (!s || !s.querySelector('[data-card="syn"]')) return;
  const o = synOf(k);
  s.querySelectorAll('[data-synwave]').forEach(b => b.setAttribute('aria-pressed', b.dataset.synwave === o.w1));
  s.querySelector('[data-wart]').setAttribute('d', WAVE_ART[o.w1] || WAVE_ART.sine);
  s.querySelector(`[data-synp="${k}"]`).textContent = presetText(o);
  syncKnobs(s, 'syn', k);
  paintKnobs(s);
}
function showEq(k) {
  showTags(k);
  box.querySelector(`.strip[data-k="${k}"]`)?.classList.toggle('eqon', hasEq(k));
  const s = opened(k);
  if (!s || !s.querySelector('.eqc')) return;
  const e = eqOf(k);
  syncCard(s, 'eq', hasEq(k));
  s.querySelector('.eqc path').setAttribute('d', curvePath(k));
  ['hp', 'lp'].forEach(key => {
    const i = s.querySelector(`[data-eq="${key}"]`);
    s.querySelector(`[data-eqo="${key}"]`).textContent = eqText(key, e[key]);
    i.setAttribute('aria-valuetext', eqSay(key, e[key]));
    if (document.activeElement !== i) i.value = toPos(key, e[key]);
  });
  paintKnobs(s);
}

// ---- a lista de canais e o canal aberto
const panSay = v => (!v ? 'no meio' : `${Math.round(Math.abs(v) * 100)}% para a ${v < 0 ? 'esquerda' : 'direita'}`);
function note(k) {
  const id = kitOf(k);
  if (!id) return '';
  if (!BANKS.some(b => b.id === id)) return 'pacote que não está neste navegador: toca o kit geral'; // projeto de outro navegador
  return { loading: 'carregando…', error: 'não carregou: toca o sintetizado', partial: 'não carregou: toca o sintetizado' }[status[id]] || '';
}
const smBtns = k => `<button class="mini mute solo" data-solo="${k}" aria-pressed="${isSolo(k)}" aria-label="Solo: ${nameOf(k)}" title="Solo: com algum instrumento em solo, só os que estão em solo tocam">S</button>
      <button class="mini mute" data-mute="${k}" aria-pressed="${isMuted(k)}" aria-label="Mudo: ${nameOf(k)}" title="Mudo (silencia sem apagar os passos)">M</button>`;
const vuHTML = k => `<div class="vu" data-vu="${k}" aria-hidden="true"><i></i><b></b></div>`;
function faders(k) {
  const v = volOf(k), p = panOf(k);
  return `<div class="fader">
      <span class="flab" aria-hidden="true">Vol</span>
      <input type="range" min="0" max="${VOL_MAX * 100}" step="1" value="${Math.round(v * 100)}" data-vol="${k}" aria-label="Volume de ${nameOf(k)}" aria-valuetext="${pct(v)}" title="Volume (duplo clique volta a 100%)">
      <output data-volo="${k}">${pct(v)}</output>
    </div>
    <div class="fader panf">
      <span class="flab" aria-hidden="true">Pan</span>
      <input type="range" min="-100" max="100" step="5" value="${Math.round(p * 100)}" data-pan="${k}" aria-label="Pan de ${nameOf(k)}" aria-valuetext="${panSay(p)}" title="Pan: esquerda ou direita (duplo clique volta ao meio)">
      <output data-pano="${k}">${panText(p)}</output>
    </div>`;
}
// Timbre: o mesmo instrumento com outro som (js/data/timbres.js). Vale por cima do kit.
const timbreHTML = k => (TIMBRES[k] ? `<select class="kitsel tmbsel${timbreOf(k) ? ' on' : ''}" data-timbre="${k}" aria-label="Timbre de ${nameOf(k)}" title="Timbre: o mesmo instrumento com outro som">
    <option value="">Timbre original</option>${TIMBRES[k].map(o => `<option value="${o.id}"${o.id === timbreOf(k) ? ' selected' : ''}>${o.n}</option>`).join('')}</select>` : '');
function kitHTML(k) {
  const r = rowOf(k), kit = kitOf(k), kits = kitsFor(k);
  return `${timbreHTML(k)}${kits.length > 1
    ? `<select class="kitsel" data-kit="${k}" aria-label="Kit de ${nameOf(k)}" title="De qual kit vem o som deste instrumento">
          <option value="">Kit geral (${bank().nome})</option>${kits.map(b => `<option value="${b.id}"${b.id === kit ? ' selected' : ''}>${b.nome}</option>`).join('')}</select>`
    : r.mine ? `<span class="kitsel only" title="Arquivo seu, em sons/meus/">Seu arquivo</span>`
    : r.pack ? `<span class="kitsel only" title="${esc(r.path)}">Pacote: ${esc(packOf(r.pack)?.nome || '')}</span>`
    : `<span class="kitsel only" title="Este instrumento só existe sintetizado">Sintetizado</span>`}
    <small class="knote" data-knote="${k}">${note(k)}</small>`;
}
const stateCls = k => (k === 'master' ? ' mstrip' : `${isSilenced(k) ? ' muted' : ''}${isSolo(k) ? ' soloed' : ''}${kitOf(k) ? ' kitown' : ''}${hasEq(k) ? ' eqon' : ''}`);
const openBtn = (k, cls, label) => `<button class="${cls}" data-open="${k}" aria-label="${label}" title="${label}">`;

function stripHTML(k) {
  return `<div class="strip${stateCls(k)}" data-k="${k}">
    <div class="shead">
      ${openBtn(k, 'lab', `Abrir ${nameOf(k)}: EQ, compressor e efeitos`)}${iconOf(k)}<span>${nameOf(k)}</span></button>
      ${smBtns(k)}
    </div>
    ${vuHTML(k)}
    ${faders(k)}
    <div class="ftags" data-tags="${k}">${tagsHTML(k)}</div>
    ${openBtn(k, 'chip sopen', `Abrir os efeitos de ${nameOf(k)}`)}Efeitos <span aria-hidden="true">›</span></button>
  </div>`;
}
const masterHTML = () => `<div class="strip mstrip" data-k="master">
    <div class="shead">${openBtn('master', 'lab', 'Abrir o Master: saturação e bitcrusher da música inteira')}<span>Master</span></button></div>
    ${vuHTML('master')}
    <small class="mnote">A música inteira, antes do limitador final.</small>
    <div class="ftags" data-tags="master">${tagsHTML('master')}</div>
    ${openBtn('master', 'chip sopen', 'Abrir os efeitos do Master')}Efeitos <span aria-hidden="true">›</span></button>
  </div>`;
function focusHTML(k) {
  const m = k === 'master', name = masterName(k);
  return `<div class="strip focus${stateCls(k)}" data-k="${k}" role="region" aria-label="Canal ${name}">
    <div class="ftop">
      <div class="fcover" aria-hidden="true">${m ? iconSVG('knob') : iconOf(k)}<b>${name}</b></div>
      <div class="fmain">
        <div class="fname"><h3><span class="fico" aria-hidden="true">${m ? iconSVG('knob') : iconOf(k)}</span>${name}</h3>${m ? '' : `<button class="chip" data-mix-a="${k}" title="Ouvir ${name}">Ouvir</button>${smBtns(k)}`}</div>
        ${m ? '<small class="mnote">A música inteira, antes do limitador final. O volume geral fica no MASTER, lá em cima.</small>' : `<div class="fkit">${kitHTML(k)}</div>`}
        ${vuHTML(k)}
        ${m ? '' : faders(k)}
      </div>
      <button class="fx-x" data-close aria-label="Fechar ${name} e voltar aos canais" title="Voltar aos canais (Esc)">×</button>
    </div>
    <p class="fxhead">Efeitos</p>
    <div class="fxgrid">${cardsHTML(k)}</div>
  </div>`;
}

function render() {
  const f = document.activeElement, keep = box.contains(f) && [...f.attributes].find(a => /^data-(vol|mute|solo|pan|eq|dtog|dkey|scsrc|satmode|crushp|dlynote|dlyping|convkind|kit|mix-a)$/.test(a.name));
  const keepK = f?.dataset?.k, mesa = song().mesa;
  if (focus && (!mesa.length || (focus !== 'master' && !mesa.includes(focus)))) focus = null; // o instrumento saiu da mesa
  box.classList.toggle('open1', !!focus);
  box.innerHTML = !mesa.length ? '<p class="empty">Ponha instrumentos na mesa para mixar.</p>' : focus ? focusHTML(focus) : mesa.map(stripHTML).join('') + masterHTML();
  const byK = ['data-eq', 'data-dtog', 'data-dkey', 'data-satmode', 'data-crushp', 'data-dlynote', 'data-dlyping', 'data-convkind'].includes(keep?.name), kindSel = keep?.name === 'data-dkey' ? `[data-dkind="${f.dataset.dkind}"]` : '';
  if (keep) box.querySelector(`[${keep.name}="${keep.value}"]${byK ? `[data-k="${keepK}"]` : ''}${kindSel}`)?.focus({ preventScroll: true });
  paintKnobs();
  if (running) attachAll();
}

// Abre um canal ocupando a caixa (o foco vai para o X) ou volta para a lista (o foco volta ao nome do canal).
export function openChannel(k) {
  focus = k;
  render();
  box.querySelector('[data-close]')?.focus({ preventScroll: true });
  if (box.getBoundingClientRect().top < 90) box.closest('.mixer').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
export function closeChannel() {
  const k = focus;
  focus = null;
  render();
  box.querySelector(`.lab[data-open="${k}"]`)?.focus({ preventScroll: true });
}
export const channelOpen = () => focus;

let hearT = 0;
const hearSoon = k => { if (isPlaying() || k === 'master') return; clearTimeout(hearT); hearT = setTimeout(() => audition(k), 150); };

function showPan(k) {
  const v = panOf(k), o = box.querySelector(`[data-pano="${k}"]`), i = box.querySelector(`[data-pan="${k}"]`);
  if (o) o.textContent = panText(v);
  if (i) { i.value = Math.round(v * 100); i.setAttribute('aria-valuetext', panSay(v)); }
}

// ---- medidores: só leem o áudio com a música tocando e a aba visível; ~30 vezes por segundo. Fora da tela Mixer,
// só o master (o medidor do módulo MASTER, lá em cima); nela, os canais da lista (ou o canal aberto) também.
// A barra vai de −54 dB a 0 dB (o topo); o tracinho guarda o pico recente e a barra fica vermelha se estourar.
const details = box.closest('details');
let running = false, lastT = 0;
const shown = {}, held = {}, clipUntil = {};
const level = p => Math.max(0, Math.min(1, (20 * Math.log10(p || 1e-6) + 54) / 54));
const meterKeys = () => (details.open && screenNow() === 'mixer' ? [...new Set(focus ? [focus, 'master'] : [...song().mesa, 'master'])] : ['master']);
function attachAll() {
  const want = new Set(meterKeys());
  meterKeys().forEach(meterOn);
  Object.keys(shown).forEach(k => { if (!want.has(k)) { meterOff(k); delete shown[k]; delete held[k]; } });
}
function tick(ts) {
  if (!running) return;
  requestAnimationFrame(tick);
  if (ts - lastT < 33) return;
  const dt = Math.min(0.25, (ts - lastT) / 1000); // a barra desce pelo relógio, não pelo número de quadros
  lastT = ts;
  const read = {}; // o master tem duas barras (no título e na faixa dele): lê uma vez só
  document.querySelectorAll('[data-vu]').forEach(el => {
    const k = el.dataset.vu;
    if (!(k in read)) {
      const p = (read[k] = meterPeak(k));
      if (p === null) return;
      const l = level(p);
      shown[k] = Math.max(l, (shown[k] || 0) - dt * 1.2); // sobe na hora, desce em menos de 1 s
      held[k] = l >= (held[k] || 0) ? l : Math.max(0, held[k] - dt * 0.2);
      if (p >= 0.99) clipUntil[k] = ts + 1200;
    }
    if (read[k] === null) return;
    el.style.setProperty('--l', shown[k].toFixed(3));
    el.style.setProperty('--h', held[k].toFixed(3));
    el.classList.toggle('clip', (clipUntil[k] || 0) > ts);
  });
  // Redução do compressor do canal aberto (barra de 0 a −24 dB).
  const bar = focus && box.querySelector(`[data-gr="${focus}"]`), r = bar ? compReduction(focus) : null;
  if (bar && r !== null) {
    bar.style.width = Math.min(100, (-r / 24) * 100) + '%';
    box.querySelector(`[data-gro="${focus}"]`).textContent = (r < -0.05 ? '−' + (-r).toFixed(1).replace('.', ',') : '0') + ' dB';
  }
}
function meters() {
  const want = isPlaying() && !document.hidden;
  if (want && running) return attachAll(); // o Mixer abriu ou fechou no meio: liga ou solta os canais
  if (want === running) return;
  running = want;
  if (want) { attachAll(); requestAnimationFrame(tick); return; }
  meterKeys().concat(Object.keys(shown)).forEach(meterOff);
  Object.keys(shown).forEach(k => { delete shown[k]; delete held[k]; });
  document.querySelectorAll('[data-vu]').forEach(el => { el.style.setProperty('--l', 0); el.style.setProperty('--h', 0); el.classList.remove('clip'); });
}

function showVol(k) {
  const v = volOf(k), o = box.querySelector(`[data-volo="${k}"]`), i = box.querySelector(`[data-vol="${k}"]`);
  if (o) o.textContent = pct(v);
  if (i) { i.value = Math.round(v * 100); i.setAttribute('aria-valuetext', pct(v)); }
}

// Girar um botão: arrastar para cima ou para a direita aumenta (150 px vão do mínimo ao máximo). O valor passa pelo
// <input> escondido, que avisa 'input' como se a pessoa tivesse mexido nele.
function turn(e) {
  const rk = e.target.closest('.rk');
  if (!rk || e.button) return;
  const i = rk.querySelector('input'), min = +i.min, max = +i.max, v0 = +i.value, x0 = e.clientX, y0 = e.clientY;
  e.preventDefault();
  i.focus({ preventScroll: true });
  rk.setPointerCapture?.(e.pointerId);
  rk.classList.add('turning');
  const move = ev => {
    const v = Math.max(min, Math.min(max, v0 + ((ev.clientX - x0 - (ev.clientY - y0)) / 150) * (max - min)));
    const before = i.value;
    i.value = v;
    if (i.value !== before) i.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const up = () => {
    rk.classList.remove('turning');
    rk.removeEventListener('pointermove', move);
    rk.removeEventListener('pointerup', up);
    rk.removeEventListener('pointercancel', up);
    i.dispatchEvent(new Event('change', { bubbles: true }));
  };
  rk.addEventListener('pointermove', move);
  rk.addEventListener('pointerup', up);
  rk.addEventListener('pointercancel', up);
}

export function initMixer() {
  box.addEventListener('input', e => { const k = e.target.dataset.vol; if (k) { setVol(k, e.target.value / 100); showVol(k); } });
  box.addEventListener('input', e => { const k = e.target.dataset.pan; if (k) { setPan(k, e.target.value / 100); showPan(k); } });
  box.addEventListener('input', e => {
    const { dkind: kind, dkey: key, k } = e.target.dataset;
    if (!kind) return;
    const v = dVal(DYN[kind][key], e.target.value);
    if (kind === 'syn') { setSyn(k, { [key]: v }); return hearSoon(k); } // o painel e o cartão se acertam pelo evento 'syn'
    SET[kind](k, { [key]: v });
    if (kind === 'tone') return hearSoon(k); // o cartão se acerta pelo evento 'tone'
    if (kind === 'sat' || kind === 'crush') { showSat(k); hearSoon(k); } else if (kind === 'dly' || kind === 'conv' || kind === 'rvb') { showSpace(k); hearSoon(k); } else showDyn(k);
  });
  box.addEventListener('change', e => {
    const k = e.target.dataset.scsrc;
    if (k) { setSc(k, { src: e.target.value, on: true }); showDyn(k); }
  });
  box.addEventListener('input', e => {
    const { eq: key, k } = e.target.dataset;
    if (!key) return;
    const p = +e.target.value, f = p <= 0 ? EQ[key][0] : p >= 1000 ? EQ[key][1] : toHz(key, p);
    setEq(k, { [key]: f });
    showEq(k);
    hearSoon(k);
  });
  box.addEventListener('input', e => { const rk = e.target.closest('.rk'); if (rk) rk.style.setProperty('--p', frac(e.target).toFixed(3)); });
  box.addEventListener('pointerdown', turn);
  box.addEventListener('dblclick', e => {
    const d = (e.target.closest('.rk')?.querySelector('input') || e.target).dataset;
    if (d.vol) { setVol(d.vol, 1); showVol(d.vol); }
    if (d.pan) { setPan(d.pan, 0); showPan(d.pan); }
    if (d.eq) { setEq(d.k, { [d.eq]: d.eq === 'hp' ? EQ_HP[0] : EQ_LP[1] }); showEq(d.k); }
  });
  box.addEventListener('change', e => {
    const tk = e.target.dataset.timbre;
    if (tk !== undefined) { setTimbre(tk, e.target.value); render(); return audition(tk); }
    const k = e.target.dataset.kit;
    if (k === undefined) return;
    setKit(k, e.target.value);
    render();
    audition(k);
  });
  box.addEventListener('keydown', e => {
    if (e.key === 'Escape' && focus && !e.target.closest('select')) { e.preventDefault(); closeChannel(); }
  });
  box.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.open) return openChannel(b.dataset.open);
    if ('close' in b.dataset) return closeChannel();
    if (b.dataset.mixA) return audition(b.dataset.mixA);
    if (b.dataset.solo) { setSolo(b.dataset.solo, !isSolo(b.dataset.solo)); return render(); }
    if (b.dataset.synwave) { setSyn(b.dataset.k, { w1: b.dataset.synwave }); return hearSoon(b.dataset.k); }
    if (b.dataset.satmode) {
      const k = b.dataset.k;
      setSat(k, { mode: b.dataset.satmode, on: true }); // escolher um tipo já liga
      showSat(k);
      return hearSoon(k);
    }
    if (b.dataset.crushp) {
      const k = b.dataset.k;
      setCrush(k, { ...CRUSH_PRESETS[b.dataset.crushp], on: true });
      showSat(k);
      return hearSoon(k);
    }
    if (b.dataset.dlynote) { setDly(b.dataset.k, { note: b.dataset.dlynote, on: true }); showSpace(b.dataset.k); return hearSoon(b.dataset.k); }
    if ('dlyping' in b.dataset) { const k = b.dataset.k; setDly(k, { ping: !dlyOf(k).ping, on: true }); showSpace(k); return hearSoon(k); }
    if (b.dataset.convkind) {
      const k = b.dataset.k, kind = b.dataset.convkind, was = convOf(k), filt = x => CONV_FILTERS.includes(x);
      // Trocar entre filtro e espaço volta o Mix para o ponto de partida de cada um (filtro cheio, espaço por baixo).
      setConv(k, { kind, on: true, ...(filt(kind) !== filt(was.kind) || !was.on ? { mix: filt(kind) ? 1 : 0.35 } : {}) });
      showSpace(k);
      return hearSoon(k);
    }
    if (b.dataset.dtog) {
      const { dtog: kind, k } = b.dataset;
      SET[kind](k, { on: !dynOf(kind, k).on });
      if (kind === 'tone') return hearSoon(k);
      if (kind === 'sat' || kind === 'crush') { showSat(k); return hearSoon(k); }
      if (kind === 'dly' || kind === 'conv' || kind === 'rvb') { showSpace(k); return hearSoon(k); }
      showDyn(k);
      return hearSoon(kind === 'sc' && scOf(k).src !== 'lfo' ? scOf(k).src : k);
    }
    const k = b.dataset.mute;
    if (k) { setMute(k, !isMuted(k)); render(); }
  });
  on('dyn', showDyn); // ajustes mudados por fora (outro estilo, projeto aberto)
  on('sat', showSat);
  on('space', showSpace);
  on('syn', showSyn);
  on('hand', render); // trocou entre o som original e o feito à mão: o cartão Som muda de tipo
  on('tone', showTone); // mexeu aqui, no painel de knob da mesa ou abriu um projeto
  on('bankstatus', ({ id, status: s }) => {
    status[id] = s;
    song().mesa.filter(k => kitOf(k) === id).forEach(k => { const n = box.querySelector(`[data-knote="${k}"]`); if (n) n.textContent = note(k); });
  });
  ['style', 'pattern', 'bank'].forEach(evt => on(evt, render));
  on('play', meters);
  details.addEventListener('toggle', meters);
  on('screen', meters);
  document.addEventListener('visibilitychange', meters);
  render();
}
