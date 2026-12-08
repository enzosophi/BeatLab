// Painel "Teclado" dos instrumentos de nota e de acorde: em vez de arrastar ou rolar o mouse em cima do passo,
// escolhe-se o passo numa faixa e toca-se a tecla do piano (nos de acorde, a tecla da tônica, com o tipo escolhido). A nota entra no passo e a seleção
// anda para o próximo, então dá para escrever uma melodia inteira só tocando. O painel em si (título, ×, fechar
// ao clicar fora) fica em lane.js.
import { steps, pattern, style, isOn, autoOf, isCut, setCut, emit, on, artAt, setArt, ARTS, ART_MARK, forgetNote } from '../state.js';
import { rowOf, midiOf, noteName, NOTE_MIN, NOTE_MAX } from '../data/rows.js';
import { chordsOf, chordIndex, rqOf, ROOTS, QUALITY_NAMES, QUALITY_GROUPS, MAX_CHORDS } from '../data/chords.js';
import { audition } from '../audio/sequencer.js';
import { openPiano } from './piano.js';

const seq = document.getElementById('seq');
const BLACK = [1, 3, 6, 8, 10];
const ROW_LOW = 'zsxdcvgbhnjm', ROW_HIGH = 'q2w3er5t6y7ui'; // como na tela do piano, a partir do tom do estilo
const sel = {};      // passo escolhido em cada instrumento
let walk = true;     // depois de tocar, a seleção anda para o próximo passo
const brush = {};    // efeito (bend, slide, vibrato) que vai junto nas próximas notas tocadas
const ctype = {};    // tipo dos próximos acordes (maior, m7...) de cada instrumento de acorde

const firstOn = k => Math.max(0, Array.from({ length: steps() }, (_, s) => s).find(s => isOn(k, pattern()[k][s])) ?? 0);
const selOf = k => Math.min((sel[k] ??= firstOn(k)), steps() - 1);
function labelOf(k, v, s = -1) {
  const r = rowOf(k);
  if (!isOn(k, v)) return '';
  if (r.mel === 'nota') return noteName(midiOf(k, style(), v)) + (r.art ? ART_MARK[artAt(k, s)] : '');
  const cs = chordsOf(style());
  return cs[v % cs.length].n;
}

function stripHTML(k, own) {
  const s0 = selOf(k), v = pattern()[k][s0];
  return `<div class="kstrip${own}" data-kstrip="${k}">
    <div class="lanehead">
      <label class="pickl">Passo <output data-o="kpick">${s0 + 1}</output> <small data-o="knote">${labelOf(k, v, s0) || 'pausa'}</small></label>
      <div class="kmove">
        <button class="mini lz" data-kmove="-1" aria-label="Passo anterior">◀</button>
        <button class="mini lz" data-kmove="1" aria-label="Próximo passo">▶</button>
        <button class="mini lz" data-krest title="Apaga a nota do passo e passa para o próximo (Delete)">Apagar</button>
      </div>
      <label class="kwalk"><input type="checkbox" data-kwalk${walk ? ' checked' : ''}> Avançar sozinho</label>
    </div>
    ${Array.from({ length: steps() }, (_, s) => { const x = pattern()[k][s]; return `<button class="kst g${(s >> 2) % 2 + 1}${isOn(k, x) ? ' on' : ''}${s === s0 ? ' pick' : ''}" data-s="${s}" data-ks="${s}"
      aria-pressed="${s === s0}" aria-label="Escolher o passo ${s + 1}${isOn(k, x) ? ', ' + labelOf(k, x, s) : ', vazio'}">${labelOf(k, x, s)}</button>`; }).join('')}
  </div>`;
}

function keyboardHTML(k) {
  const s = style(), lo = midiOf(k, s, NOTE_MIN), hi = midiOf(k, s, NOTE_MAX), root = midiOf(k, s, 0), cur = pattern()[k][selOf(k)];
  let h = '';
  for (let m = lo; m <= hi; m++) {
    const pc = m % 12, black = BLACK.includes(pc), lit = isOn(k, cur) && midiOf(k, s, cur) === m;
    h += `<button class="pk ${black ? 'black' : 'white'}${lit ? ' lit' : ''}${m === root ? ' root' : ''}" data-km="${m - root}" aria-label="${noteName(m)}${m === root ? ', tom do estilo' : ''}">${black ? '' : `<span>${noteName(m)}</span>`}</button>`;
  }
  return `<div class="pkb kpad">${rowOf(k).art ? artsHTML(k) : ''}<div class="pkeys kkeys">${h}</div></div>`;
}

// Efeitos da Guitarra solo: valem para as próximas notas tocadas e, se o passo escolhido já tem nota, para ela.
function artsHTML(k) {
  const b = brush[k] || '';
  return `<div class="karts" role="group" aria-label="Efeito da nota">
    <b>Efeito</b>${Object.entries(ARTS).map(([v, n]) => `<button class="chip kart" data-kart="${v}" aria-pressed="${v === b}">${ART_MARK[v] ? `<i aria-hidden="true">${ART_MARK[v]}</i> ` : ''}${n}</button>`).join('')}
    <small>Escolha antes de tocar a tecla. Para mudar uma nota já escrita, escolha o passo e clique no efeito.</small>
  </div>`;
}

// Instrumentos de acorde: o tipo (vale para as próximas teclas e, se o passo já tem acorde, troca o dele) e duas
// oitavas de teclas, uma por tônica. O piano roll usa o mesmo tipo.
const chordOn = (k, v) => { const cs = chordsOf(style()); return isOn(k, v) ? rqOf(cs[v % cs.length]) : null; };
export const chordType = k => (ctype[k] ??= chordOn(k, pattern()[k][selOf(k)])?.q ?? rqOf(chordsOf(style())[0]).q);
export const setChordType = (k, q) => (ctype[k] = q);
function rootsHTML(k) {
  const on = chordOn(k, pattern()[k][selOf(k)]), q = chordType(k);
  let h = '';
  for (let i = 0; i < 24; i++) {
    const r = i % 12, black = BLACK.includes(r);
    h += `<button class="pk ${black ? 'black' : 'white'}${on?.r === r ? ' lit' : ''}" data-kr="${r}" aria-label="${ROOTS[r]}${q}">${black ? '' : `<span>${ROOTS[r]}</span>`}</button>`;
  }
  return `<div class="pkb kpad">
    <div class="ktypes" role="group" aria-label="Tipo de acorde">${QUALITY_GROUPS.map(([g, qs]) => `<div class="karts"><b>${g}</b>${qs.map(x =>
      `<button class="chip kart" data-kq="${x}" aria-pressed="${x === q}">${QUALITY_NAMES[x] || x}</button>`).join('')}</div>`).join('')}
      <small class="ksay" data-o="kfull" aria-live="polite">Escolha o tipo e toque a tecla da tônica. Para trocar o tipo de um acorde já escrito, escolha o passo e clique no tipo.</small></div>
    <div class="pkeys kkeys kroots">${h}</div></div>`;
}

function chordsHTML(k) {
  const cs = chordsOf(style()), cur = pattern()[k][selOf(k)];
  return `<div class="kchords">
    <div class="pchords">${cs.map((c, i) => `<button class="pchord${isOn(k, cur) && cur % cs.length === i ? ' on' : ''}" data-kc="${i}" aria-label="Acorde ${c.n}">
      <small>${String.fromCharCode(65 + i)}</small><b>${c.n}</b></button>`).join('')}</div>
    <button class="btn" data-kpiano title="Abre a tela do piano, onde os acordes do estilo são trocados">Mudar os acordes</button>
  </div>`;
}

export const keysBody = (k, own) => stripHTML(k, own) + (rowOf(k).mel === 'nota' ? keyboardHTML(k) : rootsHTML(k) + chordsHTML(k));

// ---- mexer no passo
const box = () => seq.querySelector('.drawer.keys');
// Atualiza a faixa, a tecla acesa e a marca na linha sem redesenhar o painel.
function sync(k) {
  const d = box();
  if (!d) return;
  const s0 = selOf(k), v = pattern()[k][s0], q = x => d.querySelector(x);
  q('[data-o="kpick"]').textContent = s0 + 1;
  q('[data-o="knote"]').textContent = labelOf(k, v, s0) || 'pausa';
  d.querySelectorAll('.kst').forEach((b, s) => { b.classList.toggle('pick', s === s0); b.setAttribute('aria-pressed', s === s0); });
  seq.querySelectorAll(`.st[data-r="${k}"]`).forEach(b => b.classList.toggle('pick', +b.dataset.s === s0));
  d.querySelectorAll('[data-km]').forEach(b => b.classList.toggle('lit', isOn(k, v) && +b.dataset.km === v));
  d.querySelectorAll('[data-kc]').forEach(b => b.classList.toggle('on', isOn(k, v) && v % chordsOf(style()).length === +b.dataset.kc));
  if (rowOf(k).mel === 'acorde') {
    const on = chordOn(k, v), q = chordType(k);
    d.querySelectorAll('[data-kr]').forEach(b => { b.classList.toggle('lit', on?.r === +b.dataset.kr); b.setAttribute('aria-label', ROOTS[+b.dataset.kr] + q); });
    d.querySelectorAll('[data-kq]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.kq === q)));
  }
  d.querySelectorAll('[data-kart]').forEach(b => b.setAttribute('aria-pressed', b.dataset.kart === (brush[k] || '')));
}
function pick(k, s) {
  sel[k] = (s + steps()) % steps();
  sync(k);
  box()?.querySelector(`[data-ks="${sel[k]}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

// Põe `v` (semitons ou acorde; null = pausa) no passo escolhido, como um clique na grade faria.
function put(k, v, advance = walk) {
  const s = selOf(k), mode = autoOf(k);
  pattern()[k][s] = v;
  if (v === null) forgetNote(k, s);
  else if (rowOf(k).art) setArt(k, s, brush[k] || '');
  if (v !== null) setCut(k, s, false);
  else if (mode && !isCut(k, s)) setCut(k, s, mode === 'hold' || s % mode === 0); // sem isso o contínuo tocaria por cima
  if (v !== null) audition(k, v, s);
  if (advance) sel[k] = (s + 1) % steps();
  emit('pattern'); // redesenha a grade (e o painel) com a nota nova
  emit('edit');    // a capa do disco acompanha
}

// Tecla (ou acorde) que já está no passo escolhido apaga a nota, sem andar; as outras escrevem.
function strike(k, v) {
  const cur = pattern()[k][selOf(k)];
  if (isOn(k, cur) && cur === v) return put(k, null, false);
  put(k, v);
}

// Acorde de tônica r com o tipo escolhido (o da lista ou um novo). Lista cheia: avisa e não escreve.
function chordOf(k, r, q = chordType(k)) {
  const i = chordIndex(r, q);
  if (i === null) { const o = box()?.querySelector('[data-o="kfull"]'); if (o) o.textContent = `A lista já tem ${MAX_CHORDS} acordes. Tire algum em Mudar os acordes para pôr outro.`; }
  return i;
}
function strikeRoot(k, r) {
  const i = chordOf(k, r);
  if (i !== null) strike(k, i);
}

// Redesenhar troca os botões: devolve o foco ao equivalente.
function refocus(sel) { box()?.querySelector(sel)?.focus({ preventScroll: true }); }

seq.addEventListener('pointerdown', e => {
  const root = e.target.closest('.kroots [data-kr]');
  if (root && !e.button) {
    e.preventDefault();
    strikeRoot(box().dataset.drawer, +root.dataset.kr);
    return refocus(`[data-kr="${root.dataset.kr}"]`);
  }
  const key = e.target.closest('.kkeys [data-km]');
  if (!key || e.button) return;
  e.preventDefault(); // toca já no aperto, sem esperar o clique
  const k = box().dataset.drawer;
  strike(k, +key.dataset.km);
  refocus(`[data-km="${key.dataset.km}"]`);
});
seq.addEventListener('click', e => {
  const dr = e.target.closest('.drawer.keys');
  if (!dr) return;
  const k = dr.dataset.drawer, t = e.target;
  const st = t.closest('[data-ks]'), kc = t.closest('[data-kc]'), mv = t.closest('[data-kmove]');
  if (st) {
    pick(k, +st.dataset.ks);
    const v = pattern()[k][sel[k]];
    if (isOn(k, v) && rowOf(k).mel === 'acorde') { ctype[k] = chordOn(k, v).q; sync(k); } // o tipo acompanha o acorde do passo
    if (isOn(k, v)) audition(k, v, sel[k]);
    return;
  }
  const kq = t.closest('[data-kq]');
  if (kq) {
    ctype[k] = kq.dataset.kq;
    const on = chordOn(k, pattern()[k][selOf(k)]), i = on && chordOf(k, on.r);
    if (on && i !== null) put(k, i, false); else sync(k);
    return refocus(`[data-kq="${kq.dataset.kq}"]`);
  }
  if (kc) { strike(k, +kc.dataset.kc); return refocus(`[data-kc="${kc.dataset.kc}"]`); }
  if (mv) { pick(k, selOf(k) + +mv.dataset.kmove); return; }
  const ka = t.closest('[data-kart]');
  if (ka) {
    brush[k] = ka.dataset.kart;
    const s = selOf(k), v = pattern()[k][s];
    if (!isOn(k, v)) return sync(k);
    setArt(k, s, brush[k]);
    audition(k, v, s);
    emit('pattern');
    return refocus(`[data-kart="${ka.dataset.kart}"]`);
  }
  if (t.closest('[data-krest]')) { put(k, null); return refocus('[data-krest]'); }
  if (t.closest('[data-kpiano]')) openPiano();
  if (t.closest('.kroots [data-kr]') && e.detail === 0) { strikeRoot(k, +t.closest('[data-kr]').dataset.kr); return refocus(`[data-kr="${t.closest('[data-kr]').dataset.kr}"]`); } // Enter/espaço
  if (t.closest('.kkeys [data-km]') && e.detail === 0) { strike(k, +t.closest('[data-km]').dataset.km); refocus(`[data-km="${t.closest('[data-km]').dataset.km}"]`); } // Enter/espaço numa tecla
});
seq.addEventListener('change', e => { if ('kwalk' in e.target.dataset) walk = e.target.checked; });

// Teclado do computador com o painel aberto: letras tocam notas, Delete faz pausa, setas trocam de passo.
addEventListener('keydown', e => {
  const dr = box();
  if (!dr || e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
  if (e.target.closest?.('input,select,textarea,[role=slider]')) return;
  const k = dr.dataset.drawer, key = e.key.toLowerCase();
  if (dr.contains(e.target) && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    e.preventDefault();
    pick(k, selOf(k) + (e.key === 'ArrowRight' ? 1 : -1));
    return dr.querySelector(`[data-ks="${sel[k]}"]`)?.focus({ preventScroll: true });
  }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return put(k, null); }
  const lo = ROW_LOW.indexOf(key), up = ROW_HIGH.indexOf(key);
  if (rowOf(k).mel !== 'nota') {
    const n = '123456789'.indexOf(key); // acordes da lista: 1 a 9; as letras tocam a tônica (Z = dó) com o tipo escolhido
    if (n >= 0 && n < chordsOf(style()).length) { e.preventDefault(); put(k, n); }
    else if (lo >= 0 || up >= 0) { e.preventDefault(); const i = chordOf(k, (lo >= 0 ? lo : up) % 12); if (i !== null) put(k, i); }
    return;
  }
  if (lo < 0 && up < 0) return;
  e.preventDefault();
  const v = lo >= 0 ? lo : 12 + up;
  if (v <= NOTE_MAX) put(k, v);
});

// Depois que a grade se redesenha, marca de novo o passo escolhido na linha do instrumento.
const remark = () => queueMicrotask(() => { const d = box(); if (d) sync(d.dataset.drawer); });
['pattern', 'panel', 'style'].forEach(evt => on(evt, remark));
