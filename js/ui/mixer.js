// Mixer: uma faixa por instrumento da mesa, com volume, mudo e o kit daquele instrumento. Trocar o kit de um
// instrumento só deixa misturar kits (o bumbo do Jump 2000 com as palmas do Hardstyle, por exemplo).
// Cada faixa também tem solo (S), pan (esquerda/direita), EQ (passa-altas e passa-baixas, com a curva desenhada) e
// um medidor de volume que anda enquanto a música toca. No fim, a faixa do Master, com a saturação de tudo junto.
import { iconOf } from './icons.js';
import { song, bank, on, volOf, setVol, isMuted, setMute, kitOf, setKit, VOL_MAX, isSolo, setSolo, anySolo, isSilenced, panOf, setPan, eqOf, setEq, hasEq, EQ_HP, EQ_LP, compOf, setComp, scOf, setSc, COMP_LIM, SC_LIM, satOf, setSat, SAT_LIM, SAT_KINDS, crushOf, setCrush, CRUSH_LIM, CRUSH_PRESETS, dlyOf, setDly, DLY_LIM, DLY_NOTES, convOf, setConv, CONV_LIM, CONV_KINDS, CONV_FILTERS } from '../state.js';
import { rowOf } from '../data/rows.js';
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
const eqRow = (k, key) => {
  const f = eqOf(k)[key];
  return `<div class="fader eqf"><span class="flab" aria-hidden="true">${key.toUpperCase()}</span>
      <input type="range" min="0" max="1000" step="1" value="${toPos(key, f)}" data-eq="${key}" data-k="${k}"
        aria-label="${key === 'hp' ? 'Passa-altas' : 'Passa-baixas'} de ${nameOf(k)}" aria-valuetext="${eqSay(key, f)}"
        title="${key === 'hp' ? 'Passa-altas: tira o grave abaixo desta frequência (limpa embolação). Duplo clique desliga.' : 'Passa-baixas: tira o agudo acima desta frequência (abafa, joga para trás). Duplo clique desliga.'}">
      <output data-eqo="${key}">${eqText(key, f)}</output></div>`;
};
// ---- dinâmica: compressor e sidechain, numa seção que abre e fecha em cada faixa.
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
    rel: { n: 'Volta', lim: SC_LIM.rel, log: true, fmt: ms, tip: 'Quanto tempo leva para o volume voltar depois da batida: o "bombear".' },
  },
  sat: {
    drive: { n: 'Drive', lim: SAT_LIM.drive, step: 0.5, fmt: v => sgn(v) + ' dB', tip: 'Quanto o som é empurrado para dentro da saturação. Mais = mais quente e mais sujo.' },
    mix: { n: 'Mix', lim: SAT_LIM.mix, step: 0.01, fmt: v => Math.round(v * 100) + '%', tip: 'Quanto do som saturado entra; o resto é o som limpo (saturação paralela).' },
    out: { n: 'Saída', lim: SAT_LIM.out, step: 0.5, fmt: v => sgn(v) + ' dB', tip: 'Volume depois da saturação.' },
    wow: { n: 'Wow', lim: SAT_LIM.wow, step: 0.01, fmt: v => Math.round(v * 100) + '%', tip: 'Só na Fita: a velocidade da fita oscila (wow lento e flutter rápido) e a afinação balança de leve, como num toca-fitas velho.' },
  },
  dly: {
    fb: { n: 'Repetições', lim: DLY_LIM.fb, step: 0.01, fmt: v => Math.round(v * 100) + '%', tip: 'Quanto cada eco volta. Mais = mais repetições até sumir.' },
    mix: { n: 'Mix', lim: DLY_LIM.mix, step: 0.01, fmt: v => Math.round(v * 100) + '%', tip: 'Volume dos ecos junto do som.' },
  },
  conv: {
    mix: { n: 'Mix', lim: CONV_LIM.mix, step: 0.01, fmt: v => Math.round(v * 100) + '%', tip: 'Nos filtros, quanto do som sai pelo aparelho (100% = só ele). Nos espaços, quanto do ambiente soma ao som.' },
  },
  crush: {
    bits: { n: 'Bits', lim: CRUSH_LIM.bits, step: 1, fmt: v => v + ' bits', tip: 'Quantos degraus de volume sobram. 16 = limpo; 12 = sampler antigo; 8 = lo-fi; 4 = videogame.' },
    rate: { n: 'Taxa', lim: CRUSH_LIM.rate, log: true, fmt: v => hzText(v), tip: 'Quantas vezes por segundo o som é amostrado. Mais baixo = mais abafado e metálico.' },
    mix: { n: 'Mix', lim: CRUSH_LIM.mix, step: 0.01, fmt: v => Math.round(v * 100) + '%', tip: 'Quanto do som esmagado entra; o resto é o som limpo.' },
  },
};
const SET = { cp: setComp, sc: setSc, sat: setSat, crush: setCrush, dly: setDly, conv: setConv };
const WHO = { cp: 'do compressor', sc: 'do sidechain', sat: 'da saturação', crush: 'do bitcrusher', dly: 'do delay', conv: 'da convolução' };
const dPos = (d, v) => (d.log ? Math.round((Math.log(v / d.lim[0]) / Math.log(d.lim[1] / d.lim[0])) * 1000) : v);
const dVal = (d, p) => (d.log ? Math.round(d.lim[0] * (d.lim[1] / d.lim[0]) ** (p / 1000) * 1000) / 1000 : +p);
const dynOf = (kind, k) => ({ cp: compOf, sc: scOf, sat: satOf, crush: crushOf, dly: dlyOf, conv: convOf })[kind](k);
const openDyn = new Set(); // seções de dinâmica abertas (a faixa é redesenhada muitas vezes)
function dynSummary(k) {
  const c = compOf(k), s = scOf(k), parts = [];
  if (c.on) parts.push(`Comp ${String(c.ratio).replace('.', ',')}:1`);
  if (s.on) parts.push(`SC ${nameOf(s.src)}`);
  return parts.join(' · ') || 'desligada';
}
function dynKnob(kind, key, k) {
  const d = DYN[kind][key], v = dynOf(kind, k)[key];
  return `<label class="dk" title="${d.tip}">${d.n} <output data-dko="${kind}.${key}">${d.fmt(v)}</output>
      <input type="range" data-dkind="${kind}" data-dkey="${key}" data-k="${k}" min="${d.log ? 0 : d.lim[0]}" max="${d.log ? 1000 : d.lim[1]}" step="${d.log ? 1 : d.step}"
        value="${dPos(d, v)}" aria-label="${d.n} ${WHO[kind]} de ${masterName(k)}" aria-valuetext="${d.fmt(v)}"></label>`;
}
function dynHTML(k) {
  const c = compOf(k), s = scOf(k), srcs = song().mesa.filter(x => x !== k && x !== 'sidechain');
  if (!srcs.includes(s.src)) srcs.unshift(s.src);
  return `<details class="dyn${c.on || s.on ? ' on' : ''}" data-dyn="${k}"${openDyn.has(k) ? ' open' : ''}>
      <summary>Dinâmica <small data-dsum>${dynSummary(k)}</small></summary>
      <div class="dynbox">
        <div class="dhd"><button class="chip dtog" data-dtog="cp" data-k="${k}" aria-pressed="${c.on}">Compressor</button>
          <span class="gr" title="Quanto o compressor está abaixando agora (enquanto toca)"><i data-gr="${k}"></i></span><output data-gro="${k}">${c.on ? '0 dB' : ''}</output></div>
        <div class="dknobs${c.on ? '' : ' off'}" data-dknobs="cp">${Object.keys(DYN.cp).map(key => dynKnob('cp', key, k)).join('')}</div>
        <div class="dhd"><button class="chip dtog" data-dtog="sc" data-k="${k}" aria-pressed="${s.on}">Sidechain</button>
          <label class="dsrc">Gatilho <select data-scsrc="${k}" aria-label="Gatilho do sidechain de ${nameOf(k)}">${srcs.map(x => `<option value="${x}"${x === s.src ? ' selected' : ''}>${nameOf(x)}</option>`).join('')}</select></label></div>
        <div class="dknobs${s.on ? '' : ' off'}" data-dknobs="sc">${Object.keys(DYN.sc).map(key => dynKnob('sc', key, k)).join('')}</div>
      </div>
    </details>`;
}
function showDyn(k) {
  const s = box.querySelector(`.strip[data-k="${k}"]`);
  if (!s) return;
  const c = compOf(k), sc = scOf(k), det = s.querySelector('[data-dyn]');
  det.classList.toggle('on', c.on || sc.on);
  det.querySelector('[data-dsum]').textContent = dynSummary(k);
  s.querySelector('[data-dtog="cp"]').setAttribute('aria-pressed', c.on);
  s.querySelector('[data-dtog="sc"]').setAttribute('aria-pressed', sc.on);
  s.querySelector('[data-dknobs="cp"]').classList.toggle('off', !c.on);
  s.querySelector('[data-dknobs="sc"]').classList.toggle('off', !sc.on);
  if (!c.on) { s.querySelector(`[data-gro="${k}"]`).textContent = ''; s.querySelector(`[data-gr="${k}"]`).style.width = '0'; }
  ['cp', 'sc'].forEach(kind => Object.keys(DYN[kind]).forEach(key => {
    const d = DYN[kind][key], v = dynOf(kind, k)[key], i = s.querySelector(`[data-dkind="${kind}"][data-dkey="${key}"]`);
    s.querySelector(`[data-dko="${kind}.${key}"]`).textContent = d.fmt(v);
    i.setAttribute('aria-valuetext', d.fmt(v));
    if (document.activeElement !== i) i.value = dPos(d, v);
  }));
}
// ---- textura: saturação (fita, soft clip ou distorção), em cada faixa e no Master.
const SAT_NAME = { tape: 'Fita', clip: 'Soft clip', dist: 'Distorção' };
const SAT_TIP = {
  tape: 'Fita (tape saturation): arredonda os picos aos poucos, abafa um pouco o agudo e reforça o grave perto de 90 Hz. Calor sem sujeira. O Wow faz a fita oscilar.',
  clip: 'Soft clip: limpo até perto do teto e só arredonda os picos. Mais Drive = mais alto, sem estourar.',
  dist: 'Distorção: corta os picos de vez. Agressivo, cheio de harmônicos.',
};
const masterName = k => (k === 'master' ? 'Master' : nameOf(k));
const openTex = new Set();
const CRUSH_NAME = { mpc: 'MPC', lofi: 'Lo-fi', chip: 'Chiptune' };
const CRUSH_TIP = { mpc: 'Sampler clássico: 12 bits a 40 kHz. Só um grão a mais.', lofi: 'Lo-fi: 8 bits a 12 kHz. Abafado e granulado.', chip: 'Chiptune: 4 bits a 8 kHz. Videogame antigo.' };
const presetIs = (b, id) => b.bits === CRUSH_PRESETS[id].bits && b.rate === CRUSH_PRESETS[id].rate;
const CAN_CRUSH = crusherSupported();
function texSummary(k) {
  const s = satOf(k), b = crushOf(k), parts = [];
  if (s.on) parts.push(`${SAT_NAME[s.mode]} ${sgn(s.drive)} dB`);
  if (b.on && CAN_CRUSH) parts.push(`${b.bits} bits`);
  return parts.join(' · ') || 'desligada';
}
function crushHTML(k) {
  if (!CAN_CRUSH) return '<small class="mnote">Bitcrusher indisponível: o navegador só libera em página segura (https).</small>';
  const b = crushOf(k);
  return `<div class="dhd"><button class="chip dtog" data-dtog="crush" data-k="${k}" aria-pressed="${b.on}" title="Bitcrusher: menos bits e menos amostras por segundo, para a textura de sampler antigo, lo-fi ou videogame">Bitcrusher</button></div>
        <div class="smodes" role="group" aria-label="Ajustes rápidos do bitcrusher de ${masterName(k)}">${Object.keys(CRUSH_PRESETS).map(id => `<button class="chip smode" data-crushp="${id}" data-k="${k}" aria-pressed="${presetIs(b, id)}" title="${CRUSH_TIP[id]}">${CRUSH_NAME[id]}</button>`).join('')}</div>
        <div class="dknobs${b.on ? '' : ' off'}" data-dknobs="crush">${Object.keys(DYN.crush).map(key => dynKnob('crush', key, k)).join('')}</div>`;
}
function satHTML(k) {
  const s = satOf(k);
  return `<details class="dyn tex${s.on || (crushOf(k).on && CAN_CRUSH) ? ' on' : ''}" data-tex="${k}"${openTex.has(k) ? ' open' : ''}>
      <summary>Textura <small data-tsum>${texSummary(k)}</small></summary>
      <div class="dynbox">
        <div class="dhd"><button class="chip dtog" data-dtog="sat" data-k="${k}" aria-pressed="${s.on}" title="Liga a saturação ${k === 'master' ? 'da música inteira' : 'deste instrumento'}">Saturação</button></div>
        <div class="smodes" role="group" aria-label="Tipo de saturação de ${masterName(k)}">${SAT_KINDS.map(m => `<button class="chip smode" data-satmode="${m}" data-k="${k}" aria-pressed="${m === s.mode}" title="${SAT_TIP[m]}">${SAT_NAME[m]}</button>`).join('')}</div>
        <div class="dknobs${s.on ? '' : ' off'}" data-dknobs="sat">${Object.keys(DYN.sat).map(key => dynKnob('sat', key, k)).join('')}</div>
        ${crushHTML(k)}
      </div>
    </details>`;
}
function showSat(k) {
  const s = box.querySelector(`.strip[data-k="${k}"]`);
  if (!s) return;
  const st = satOf(k), bc = crushOf(k), det = s.querySelector('[data-tex]');
  det.classList.toggle('on', st.on || (bc.on && CAN_CRUSH));
  det.querySelector('[data-tsum]').textContent = texSummary(k);
  s.querySelectorAll('[data-satmode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.satmode === st.mode));
  s.querySelector('[data-dkind="sat"][data-dkey="wow"]')?.closest('label').classList.toggle('na', st.mode !== 'tape');
  s.querySelectorAll('[data-crushp]').forEach(b => b.setAttribute('aria-pressed', presetIs(bc, b.dataset.crushp)));
  ['sat', 'crush'].forEach(kind => {
    const o = dynOf(kind, k), box2 = s.querySelector(`[data-dknobs="${kind}"]`);
    if (!box2) return; // bitcrusher indisponível neste navegador
    s.querySelector(`[data-dtog="${kind}"]`).setAttribute('aria-pressed', o.on);
    box2.classList.toggle('off', !o.on);
    Object.keys(DYN[kind]).forEach(key => {
      const d = DYN[kind][key], v = o[key], i = s.querySelector(`[data-dkind="${kind}"][data-dkey="${key}"]`);
      s.querySelector(`[data-dko="${kind}.${key}"]`).textContent = d.fmt(v);
      i.setAttribute('aria-valuetext', d.fmt(v));
      if (document.activeElement !== i) i.value = dPos(d, v);
    });
  });
}
// ---- espaço: delay no tempo da música e convolução (filtros de aparelho e ambientes), em cada faixa.
const NOTE_NAME = { 4: '1/4', 8: '1/8', '8d': '1/8 pont.', 16: '1/16' };
const NOTE_TIP = { 4: 'Um eco por tempo (semínima).', 8: 'Dois ecos por tempo (colcheia).', '8d': 'Três quartos de tempo: o eco "galopado" que cruza a batida.', 16: 'Quatro ecos por tempo (semicolcheia): quase um dobrado.' };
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
const openSpc = new Set();
function spaceSummary(k) {
  const d = dlyOf(k), c = convOf(k), parts = [];
  if (d.on) parts.push(`Delay ${NOTE_NAME[d.note]}${d.ping ? ' ping-pong' : ''}`);
  if (c.on) parts.push(CONV_NAME[c.kind]);
  return parts.join(' · ') || 'desligado';
}
function spaceHTML(k) {
  const d = dlyOf(k), c = convOf(k), who = nameOf(k);
  const kinds = (label, list) => `<span class="smlab">${label}</span>${list.map(x => `<button class="chip smode" data-convkind="${x}" data-k="${k}" aria-pressed="${x === c.kind}" title="${CONV_TIP[x]}">${CONV_NAME[x]}</button>`).join('')}`;
  return `<details class="dyn spc${d.on || c.on ? ' on' : ''}" data-spc="${k}"${openSpc.has(k) ? ' open' : ''}>
      <summary>Espaço <small data-ssum>${spaceSummary(k)}</small></summary>
      <div class="dynbox">
        <div class="dhd"><button class="chip dtog" data-dtog="dly" data-k="${k}" aria-pressed="${d.on}" title="Delay: ecos no tempo da música (seguem o BPM)">Delay</button>
          <button class="chip smode" data-dlyping data-k="${k}" aria-pressed="${d.ping}" title="Ping-pong: os ecos alternam entre a esquerda e a direita">Ping-pong</button></div>
        <div class="smodes" role="group" aria-label="Tempo do delay de ${who}">${DLY_NOTES.map(n => `<button class="chip smode" data-dlynote="${n}" data-k="${k}" aria-pressed="${n === d.note}" title="${NOTE_TIP[n]}">${NOTE_NAME[n]}</button>`).join('')}</div>
        <div class="dknobs${d.on ? '' : ' off'}" data-dknobs="dly">${Object.keys(DYN.dly).map(key => dynKnob('dly', key, k)).join('')}</div>
        <div class="dhd"><button class="chip dtog" data-dtog="conv" data-k="${k}" aria-pressed="${c.on}" title="Convolução: o som passa pela resposta de um aparelho ou de um lugar">Convolução</button></div>
        <div class="smodes" role="group" aria-label="Tipo de convolução de ${who}">${kinds('Filtros', CONV_FILTERS)}${kinds('Espaços', CONV_KINDS.filter(x => !CONV_FILTERS.includes(x)))}</div>
        <div class="dknobs${c.on ? '' : ' off'}" data-dknobs="conv">${Object.keys(DYN.conv).map(key => dynKnob('conv', key, k)).join('')}</div>
      </div>
    </details>`;
}
function showSpace(k) {
  const s = box.querySelector(`.strip[data-k="${k}"]`);
  if (!s || !s.querySelector('[data-spc]')) return;
  const d = dlyOf(k), c = convOf(k), det = s.querySelector('[data-spc]');
  det.classList.toggle('on', d.on || c.on);
  det.querySelector('[data-ssum]').textContent = spaceSummary(k);
  s.querySelector('[data-dlyping]').setAttribute('aria-pressed', d.ping);
  s.querySelectorAll('[data-dlynote]').forEach(b => b.setAttribute('aria-pressed', b.dataset.dlynote === d.note));
  s.querySelectorAll('[data-convkind]').forEach(b => b.setAttribute('aria-pressed', b.dataset.convkind === c.kind));
  ['dly', 'conv'].forEach(kind => {
    const o = dynOf(kind, k);
    s.querySelector(`[data-dtog="${kind}"]`).setAttribute('aria-pressed', o.on);
    s.querySelector(`[data-dknobs="${kind}"]`).classList.toggle('off', !o.on);
    Object.keys(DYN[kind]).forEach(key => {
      const dd = DYN[kind][key], v = o[key], i = s.querySelector(`[data-dkind="${kind}"][data-dkey="${key}"]`);
      s.querySelector(`[data-dko="${kind}.${key}"]`).textContent = dd.fmt(v);
      i.setAttribute('aria-valuetext', dd.fmt(v));
      if (document.activeElement !== i) i.value = dPos(dd, v);
    });
  });
}
const masterHTML = () => `<div class="strip mstrip" data-k="master">
    <div class="shead"><span class="lab">Master</span></div>
    <div class="vu" data-vu="master" aria-hidden="true"><i></i><b></b></div>
    <small class="mnote">A música inteira, antes do limitador final.</small>
    ${satHTML('master')}
  </div>`;

const panSay = v => (!v ? 'no meio' : `${Math.round(Math.abs(v) * 100)}% para a ${v < 0 ? 'esquerda' : 'direita'}`);

function note(k) {
  const id = kitOf(k);
  if (!id) return '';
  if (!BANKS.some(b => b.id === id)) return 'pacote que não está neste navegador: toca o kit geral'; // projeto de outro navegador
  return { loading: 'carregando…', error: 'não carregou: toca o sintetizado', partial: 'não carregou: toca o sintetizado' }[status[id]] || '';
}

function stripHTML(k) {
  const r = rowOf(k), v = volOf(k), m = isMuted(k), kit = kitOf(k), kits = kitsFor(k), so = isSolo(k), p = panOf(k);
  const general = `Kit geral (${bank().nome})`;
  return `<div class="strip${isSilenced(k) ? ' muted' : ''}${so ? ' soloed' : ''}${kit ? ' kitown' : ''}${hasEq(k) ? ' eqon' : ''}" data-k="${k}">
    <div class="shead">
      <button class="lab" data-mix-a="${k}" title="Ouvir ${nameOf(k)}">${k === 'master' ? '' : iconOf(k)}<span>${nameOf(k)}</span></button>
      <button class="mini mute solo" data-solo="${k}" aria-pressed="${so}" aria-label="Solo: ${nameOf(k)}" title="Solo: com algum instrumento em solo, só os que estão em solo tocam">S</button>
      <button class="mini mute" data-mute="${k}" aria-pressed="${m}" aria-label="Mudo: ${nameOf(k)}" title="Mudo (silencia sem apagar os passos)">M</button>
    </div>
    <div class="vu" data-vu="${k}" aria-hidden="true"><i></i><b></b></div>
    <div class="fader">
      <span class="flab" aria-hidden="true">Vol</span>
      <input type="range" min="0" max="${VOL_MAX * 100}" step="1" value="${Math.round(v * 100)}" data-vol="${k}" aria-label="Volume de ${nameOf(k)}" aria-valuetext="${pct(v)}" title="Volume (duplo clique volta a 100%)">
      <output data-volo="${k}">${pct(v)}</output>
    </div>
    <div class="fader panf">
      <span class="flab" aria-hidden="true">Pan</span>
      <input type="range" min="-100" max="100" step="5" value="${Math.round(p * 100)}" data-pan="${k}" aria-label="Pan de ${nameOf(k)}" aria-valuetext="${panSay(p)}" title="Pan: esquerda ou direita (duplo clique volta ao meio)">
      <output data-pano="${k}">${panText(p)}</output>
    </div>
    <svg class="eqc" viewBox="0 0 160 22" preserveAspectRatio="none" aria-hidden="true"><path d="${curvePath(k)}"/></svg>
    ${eqRow(k, 'hp')}${eqRow(k, 'lp')}
    ${dynHTML(k)}
    ${satHTML(k)}
    ${spaceHTML(k)}
    ${kits.length > 1
      ? `<select class="kitsel" data-kit="${k}" aria-label="Kit de ${nameOf(k)}" title="De qual kit vem o som deste instrumento">
          <option value="">${general}</option>${kits.map(b => `<option value="${b.id}"${b.id === kit ? ' selected' : ''}>${b.nome}</option>`).join('')}</select>`
      : r.mine ? `<span class="kitsel only" title="Arquivo seu, em sons/meus/">Seu arquivo</span>`
      : r.pack ? `<span class="kitsel only" title="${esc(r.path)}">Pacote: ${esc(packOf(r.pack)?.nome || '')}</span>`
      : `<span class="kitsel only" title="Este instrumento só existe sintetizado">Sintetizado</span>`}
    <small class="knote" data-knote="${k}">${note(k)}</small>
  </div>`;
}

function render() {
  const f = document.activeElement, keep = box.contains(f) && [...f.attributes].find(a => /^data-(vol|mute|solo|pan|eq|dtog|dkey|scsrc|satmode|crushp|dlynote|dlyping|convkind|kit|mix-a)$/.test(a.name));
  const keepK = f?.dataset?.k;
  box.innerHTML = song().mesa.length ? song().mesa.map(stripHTML).join('') + masterHTML() : '<p class="empty">Ponha instrumentos na mesa para mixar.</p>';
  const byK = ['data-eq', 'data-dtog', 'data-dkey', 'data-satmode', 'data-crushp', 'data-dlynote', 'data-dlyping', 'data-convkind'].includes(keep?.name), kindSel = keep?.name === 'data-dkey' ? `[data-dkind="${f.dataset.dkind}"]` : '';
  if (keep) box.querySelector(`[${keep.name}="${keep.value}"]${byK ? `[data-k="${keepK}"]` : ''}${kindSel}`)?.focus({ preventScroll: true });
  if (running) attachAll();
}

function showEq(k) {
  const s = box.querySelector(`.strip[data-k="${k}"]`);
  if (!s) return;
  const e = eqOf(k);
  s.classList.toggle('eqon', hasEq(k));
  s.querySelector('.eqc path').setAttribute('d', curvePath(k));
  ['hp', 'lp'].forEach(key => {
    const i = s.querySelector(`[data-eq="${key}"]`);
    s.querySelector(`[data-eqo="${key}"]`).textContent = eqText(key, e[key]);
    i.setAttribute('aria-valuetext', eqSay(key, e[key]));
    if (document.activeElement !== i) i.value = toPos(key, e[key]);
  });
}
let hearT = 0;
const hearSoon = k => { if (isPlaying() || k === 'master') return; clearTimeout(hearT); hearT = setTimeout(() => audition(k), 150); };

function showPan(k) {
  const v = panOf(k), o = box.querySelector(`[data-pano="${k}"]`), i = box.querySelector(`[data-pan="${k}"]`);
  if (o) o.textContent = panText(v);
  if (i) { i.value = Math.round(v * 100); i.setAttribute('aria-valuetext', panSay(v)); }
}

// ---- medidores: só leem o áudio com a música tocando e a aba visível; ~30 vezes por segundo. Fora da tela Mixer,
// só o master (o medidor do módulo MASTER, lá em cima); nela, todos os canais também.
// A barra vai de −54 dB a 0 dB (o topo); o tracinho guarda o pico recente e a barra fica vermelha se estourar.
const details = box.closest('details');
let running = false, lastT = 0;
const shown = {}, held = {}, clipUntil = {};
const level = p => Math.max(0, Math.min(1, (20 * Math.log10(p || 1e-6) + 54) / 54));
const meterKeys = () => (details.open && screenNow() === 'mixer' ? [...song().mesa, 'master'] : ['master']);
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
  // Redução do compressor, nas seções de dinâmica abertas (barra de 0 a −24 dB).
  openDyn.forEach(k => {
    const r = compReduction(k), bar = box.querySelector(`[data-gr="${k}"]`);
    if (r === null || !bar) return;
    bar.style.width = Math.min(100, (-r / 24) * 100) + '%';
    box.querySelector(`[data-gro="${k}"]`).textContent = (r < -0.05 ? '−' + (-r).toFixed(1).replace('.', ',') : '0') + ' dB';
  });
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

export function initMixer() {
  box.addEventListener('input', e => { const k = e.target.dataset.vol; if (k) { setVol(k, e.target.value / 100); showVol(k); } });
  box.addEventListener('input', e => { const k = e.target.dataset.pan; if (k) { setPan(k, e.target.value / 100); showPan(k); } });
  box.addEventListener('input', e => {
    const { dkind: kind, dkey: key, k } = e.target.dataset;
    if (!kind) return;
    const v = dVal(DYN[kind][key], e.target.value);
    SET[kind](k, { [key]: v });
    if (kind === 'sat' || kind === 'crush') { showSat(k); hearSoon(k); } else if (kind === 'dly' || kind === 'conv') { showSpace(k); hearSoon(k); } else showDyn(k);
  });
  box.addEventListener('change', e => {
    const k = e.target.dataset.scsrc;
    if (k) { setSc(k, { src: e.target.value, on: true }); showDyn(k); }
  });
  box.addEventListener('toggle', e => { // 'toggle' não sobe: ouvido na captura
    const { dyn, tex, spc } = e.target.dataset || {}, k = dyn || tex || spc, set = dyn ? openDyn : tex ? openTex : openSpc;
    if (k) { if (e.target.open) set.add(k); else set.delete(k); }
  }, true);
  box.addEventListener('input', e => {
    const { eq: key, k } = e.target.dataset;
    if (!key) return;
    const p = +e.target.value, f = p <= 0 ? EQ[key][0] : p >= 1000 ? EQ[key][1] : toHz(key, p);
    setEq(k, { [key]: f });
    showEq(k);
    hearSoon(k);
  });
  box.addEventListener('dblclick', e => {
    const d = e.target.dataset;
    if (d.vol) { setVol(d.vol, 1); showVol(d.vol); }
    if (d.pan) { setPan(d.pan, 0); showPan(d.pan); }
    if (d.eq) { setEq(d.k, { [d.eq]: d.eq === 'hp' ? EQ_HP[0] : EQ_LP[1] }); showEq(d.k); }
  });
  box.addEventListener('change', e => {
    const k = e.target.dataset.kit;
    if (k === undefined) return;
    setKit(k, e.target.value);
    render();
    audition(k);
  });
  box.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.mixA) return audition(b.dataset.mixA);
    if (b.dataset.solo) { setSolo(b.dataset.solo, !isSolo(b.dataset.solo)); return render(); }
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
      if (kind === 'sat' || kind === 'crush') { showSat(k); return hearSoon(k); }
      if (kind === 'dly' || kind === 'conv') { showSpace(k); return hearSoon(k); }
      showDyn(k);
      return hearSoon(kind === 'sc' ? scOf(k).src : k);
    }
    const k = b.dataset.mute;
    if (k) { setMute(k, !isMuted(k)); render(); }
  });
  on('dyn', showDyn); // ajustes mudados por fora (outro estilo, projeto aberto)
  on('sat', showSat);
  on('space', showSpace);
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
