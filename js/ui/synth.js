// Painel "Montar o som" das linhas de synth (Meu synth, House bass...) e dos outros instrumentos de nota: preset, os
// dois osciladores, unison, glide e filtro. Mexer num controle muda o som na hora (inclusive tocando) e marca o preset
// como "feito à mão". Nos que têm som próprio (Piano, 808...), o painel começa desligado: ligar (ou mexer em qualquer
// controle) troca o som original pelo synth; desligar volta ao original e guarda os ajustes.
import { on, synOf, setSyn, setSynPreset, usesSyn, setHand } from '../state.js';
import { rowOf } from '../data/rows.js';
import { WAVES, SYN_PRESETS, SYN_LIMITS, presetOf } from '../data/synths.js';
import { nameOf } from '../data/names.js';
import { adsrHTML } from './adsr.js';
import { audition, isPlaying } from '../audio/sequencer.js';

const seq = document.getElementById('seq');

// Como cada número aparece e o passo do controle.
const FMT = {
  o1: v => (v ? (v > 0 ? '+' : '−') + Math.abs(v) + ' 8ª' : 'normal'), o2: v => (v ? (v > 0 ? '+' : '−') + Math.abs(v) + ' 8ª' : 'normal'),
  semi2: v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + ' st', mix2: v => Math.round(v * 100) + '%',
  uni: v => (v === 1 ? '1 voz' : v + ' vozes'), det: v => Math.round(v) + ' cents', wide: v => Math.round(v * 100) + '%',
  glide: v => (v ? Math.round(v * 1000) + ' ms' : 'sem'), cut: v => (v >= 1000 ? (v / 1000).toFixed(1).replace('.', ',') + ' kHz' : Math.round(v) + ' Hz'),
  res: v => v.toFixed(1).replace('.', ','), fenv: v => Math.round(v * 100) + '%',
  det2: v => Math.round(v) + ' cents', drive: v => (v ? '+' + Math.round(v) + ' dB' : 'sem'), dmix: v => Math.round(v * 100) + '%',
};
const STEP = { det2: 1, drive: 1, dmix: 0.01, o1: 1, o2: 1, semi2: 1, mix2: 0.01, uni: 1, det: 1, wide: 0.01, glide: 0.005, res: 0.1, fenv: 0.01 };
const LABEL = { det2: 'Desafinação', drive: 'Drive', dmix: 'Mix', o1: 'Oitava', o2: 'Oitava', semi2: 'Semitons', mix2: 'Volume', uni: 'Vozes', det: 'Desafinação', wide: 'Abertura', glide: 'Glide', cut: 'Corte', res: 'Ressonância', fenv: 'Envelope no filtro' };
const TIP = {
  det2: 'Desafina o oscilador 2 em duas cópias, uma acima e outra abaixo da nota: o som fica mais grosso e “rasgado”.',
  drive: 'Quanto o som é empurrado na distorção, depois do filtro. 0 = sem distorção.',
  dmix: 'Quanto do som distorcido entra. O resto passa limpo e segura o subgrave.',
  uni: 'Quantas cópias da nota tocam juntas. Com mais vozes o som fica largo e cheio.',
  det: 'Quanto as vozes do unison se afastam da nota (em cents). Pouco = chorus suave; muito = supersaw.',
  wide: 'Quanto as vozes se abrem para a esquerda e a direita.',
  glide: 'Tempo para a nota escorregar da anterior até ela (portamento). 0 = cada nota começa na altura certa.',
  cut: 'Acima desta frequência o som é abafado. Mais baixo = mais escuro.',
  res: 'Reforça o som bem no corte do filtro: alto dá o “uiu” do acid.',
  fenv: 'Quanto o envelope ADSR abre o filtro a cada nota: com ataque curto e sustentação baixa, dá o “tchiu” do pluck e do acid.',
};

// O corte anda em escala logarítmica (de 60 Hz a 18 kHz em 0–1000), como o ouvido ouve.
const [CMIN, CMAX] = SYN_LIMITS.cut;
const cutToPos = v => Math.round((Math.log(v / CMIN) / Math.log(CMAX / CMIN)) * 1000);
const posToCut = p => Math.round(CMIN * (CMAX / CMIN) ** (p / 1000));

function knob(k, key) {
  const o = synOf(k), v = o[key], [a, b] = SYN_LIMITS[key], cut = key === 'cut';
  return `<label class="sk"${TIP[key] ? ` title="${TIP[key]}"` : ''}>${LABEL[key]} <output data-yo="${key}">${FMT[key](v)}</output>
    <input type="range" data-ys="${key}" min="${cut ? 0 : a}" max="${cut ? 1000 : b}" step="${cut ? 1 : STEP[key]}" value="${cut ? cutToPos(v) : v}"
      aria-label="${LABEL[key]}${key.endsWith('2') ? ' do oscilador 2' : key === 'o1' ? ' do oscilador 1' : ''} de ${nameOf(k)}" aria-valuetext="${FMT[key](v)}"></label>`;
}
function waves(k, key) {
  const v = synOf(k)[key], list = key === 'w2' ? { off: 'Desligado', ...WAVES } : WAVES;
  return `<div class="swaves" role="group" aria-label="Onda do oscilador ${key === 'w1' ? 1 : 2}">${Object.entries(list).map(([id, n]) =>
    `<button class="chip wv" data-yw="${key}" data-v="${id}" aria-pressed="${v === id}" title="${n}">${ICON[id] || ''}<span>${n}</span></button>`).join('')}</div>`;
}
const ICON = {
  sine: '<svg viewBox="0 0 24 12" width="22" height="11" aria-hidden="true"><path d="M1 6C4 -1 8 -1 12 6S20 13 23 6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  square: '<svg viewBox="0 0 24 12" width="22" height="11" aria-hidden="true"><path d="M1 10V2h11v8h11V2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  sawtooth: '<svg viewBox="0 0 24 12" width="22" height="11" aria-hidden="true"><path d="M1 10L12 2v8L23 2v8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  triangle: '<svg viewBox="0 0 24 12" width="22" height="11" aria-hidden="true"><path d="M1 10L6.5 2 12 10 17.5 2 23 10" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
};

// Botão da linha (mesa): pintado quando o som é feito à mão; o título diz qual som está tocando.
const synName = k => presetOf(synOf(k).preset)?.n || 'feito à mão';
export const synEdited = k => (rowOf(k).syn ? synOf(k).preset === 'custom' : usesSyn(k));
export const synTitle = k => (usesSyn(k) ? `Montar o som: ${synName(k)}` : 'Montar o som à mão (agora toca o som original)');
const handNote = k => (usesSyn(k)
  ? `Ligado: ${nameOf(k)} toca este synth no lugar do som original. Clique de novo para voltar ao original (os ajustes ficam guardados).`
  : `Desligado: ${nameOf(k)} toca o som original. Ligue, escolha um preset ou mexa em qualquer controle para trocar por um som feito à mão.`);

export function synBody(k) {
  const o = synOf(k), p = presetOf(o.preset), hand = !rowOf(k).syn, live = usesSyn(k);
  return `<div class="synbox" data-syn="${k}">
    ${hand ? `<div class="srow"><button class="chip yon" data-yon aria-pressed="${live}" title="Troca o som original de ${nameOf(k)} pelo synth deste painel">Usar o som feito à mão</button>
      <small class="ydesc" data-yhnote>${handNote(k)}</small></div>` : ''}
    <div class="srow">
      <label class="sk">Preset
        <select data-ypreset aria-label="Preset de ${nameOf(k)}">
          ${o.preset === 'custom' ? '<option value="custom" selected>Feito à mão</option>' : ''}
          ${SYN_PRESETS.map(x => `<option value="${x.id}"${x.id === o.preset ? ' selected' : ''}>${x.n}</option>`).join('')}
        </select></label>
      <small class="ydesc" data-ydesc>${p ? p.d : 'Seu próprio som. Escolha um preset para voltar a um som pronto.'}</small>
      <button class="chip" data-yhear>▶ Ouvir</button>
    </div>
    <div class="ygrid${hand && !live ? ' off' : ''}" data-ygrid>
      <fieldset><legend>Oscilador 1</legend>${waves(k, 'w1')}<div class="srow">${knob(k, 'o1')}</div></fieldset>
      <fieldset class="${o.w2 === 'off' ? 'off' : ''}" data-yosc2><legend>Oscilador 2</legend>${waves(k, 'w2')}<div class="srow">${knob(k, 'o2')}${knob(k, 'semi2')}${knob(k, 'mix2')}${knob(k, 'det2')}</div></fieldset>
      <fieldset><legend>Unison</legend><div class="srow">${knob(k, 'uni')}${knob(k, 'det')}${knob(k, 'wide')}</div></fieldset>
      <fieldset><legend>Glide e filtro</legend><div class="srow">${knob(k, 'glide')}${knob(k, 'cut')}${knob(k, 'res')}${knob(k, 'fenv')}</div></fieldset>
      <fieldset><legend>Distorção</legend><div class="srow">${knob(k, 'drive')}${knob(k, 'dmix')}</div></fieldset>
      ${adsrHTML('syn', k)}
    </div>
  </div>`;
}

// Atualiza o painel sem redesenhar (o arraste dos controles não se perde).
function sync(k) {
  const btn = seq.querySelector(`[data-syn-btn="${k}"]`);
  if (btn) { btn.classList.toggle('edited', synEdited(k)); btn.title = synTitle(k); }
  const box = seq.querySelector(`[data-syn="${k}"]`);
  if (!box) return;
  const o = synOf(k), p = presetOf(o.preset), sel = box.querySelector('[data-ypreset]');
  Object.keys(SYN_LIMITS).forEach(key => {
    const r = box.querySelector(`[data-ys="${key}"]`), out = box.querySelector(`[data-yo="${key}"]`);
    if (!r) return;
    out.textContent = FMT[key](o[key]);
    r.setAttribute('aria-valuetext', FMT[key](o[key]));
    if (document.activeElement !== r) r.value = key === 'cut' ? cutToPos(o[key]) : o[key];
  });
  box.querySelectorAll('[data-yw]').forEach(b => b.setAttribute('aria-pressed', String(o[b.dataset.yw] === b.dataset.v)));
  box.querySelector('[data-yosc2]').classList.toggle('off', o.w2 === 'off');
  if (o.preset === 'custom' && !sel.querySelector('[value="custom"]')) sel.insertAdjacentHTML('afterbegin', '<option value="custom">Feito à mão</option>');
  if (o.preset !== 'custom') sel.querySelector('[value="custom"]')?.remove();
  sel.value = o.preset;
  box.querySelector('[data-ydesc]').textContent = p ? p.d : 'Seu próprio som. Escolha um preset para voltar a um som pronto.';
  if (rowOf(k).syn) return;
  box.querySelector('[data-yon]').setAttribute('aria-pressed', String(usesSyn(k)));
  box.querySelector('[data-yhnote]').textContent = handNote(k);
  box.querySelector('[data-ygrid]').classList.toggle('off', !usesSyn(k));
}
// Mexeu no synth de um instrumento que ainda toca o som original: passa a tocar o synth.
const wake = k => { if (!usesSyn(k)) setHand(k, true); };

// Parado, toca uma nota curta para ouvir a mudança (um pouco depois de parar de arrastar).
let hearT = 0;
const hearSoon = k => { if (isPlaying()) return; clearTimeout(hearT); hearT = setTimeout(() => audition(k, 0), 140); };

export function initSynth() {
  seq.addEventListener('input', e => {
    const box = e.target.closest('[data-syn]'), key = e.target.dataset.ys;
    if (!box || !key) return;
    wake(box.dataset.syn);
    setSyn(box.dataset.syn, { [key]: key === 'cut' ? posToCut(+e.target.value) : +e.target.value });
    hearSoon(box.dataset.syn);
  });
  seq.addEventListener('change', e => {
    const box = e.target.closest('[data-syn]');
    if (!box || e.target.dataset.ypreset === undefined || e.target.value === 'custom') return;
    wake(box.dataset.syn);
    setSynPreset(box.dataset.syn, e.target.value);
    hearSoon(box.dataset.syn);
  });
  seq.addEventListener('click', e => {
    const b = e.target.closest('button'), box = b?.closest('[data-syn]');
    if (!box) return;
    const k = box.dataset.syn;
    if (b.dataset.yon !== undefined) { setHand(k, !usesSyn(k)); hearSoon(k); }
    else if (b.dataset.yw) { wake(k); setSyn(k, { [b.dataset.yw]: b.dataset.v }); hearSoon(k); }
    else if (b.dataset.yhear !== undefined) audition(k, 0);
  });
  seq.addEventListener('dblclick', e => { // duplo clique volta o controle ao valor do preset de origem (ou do primeiro)
    const box = e.target.closest('[data-syn]'), key = e.target.dataset?.ys;
    if (!box || !key) return;
    const k = box.dataset.syn, p = presetOf(synOf(k).preset) || presetOf(synOf(k).from) || SYN_PRESETS[0];
    wake(k);
    setSyn(k, { [key]: p.p[key] ?? 0 }); // os presets sem desafinação nem distorção: 0
  });
  on('syn', sync);
}
