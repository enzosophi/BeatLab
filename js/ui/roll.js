// Piano roll dos instrumentos de nota: uma linha por nota (duas oitavas à vista), uma coluna por passo, alinhadas
// com a mesa. Clique num lugar vazio põe a nota (e, arrastando para a direita, já escolhe a duração); clique numa
// nota apaga; arrastar a nota muda a altura e o passo; puxar a borda direita muda a duração. Embaixo, a força
// (velocity) de cada nota. As linhas da escala da música ficam destacadas. O painel em si fica em lane.js.
// Nos instrumentos de acorde, cada linha é uma tônica (dó a si) e cada bloco um acorde do tipo escolhido (o mesmo
// do Teclado): o passo guarda a posição do acorde na lista da música, então mudar a linha troca a tônica.
import { steps, pattern, style, song, isOn, emit, autoOf, setCut, lengthFrom, lenAt, setLen, velAt, setVel,
  forgetNote, artAt, setArt, scaleChoice, setScale, VEL_MIN } from '../state.js';
import { rowOf, midiOf, noteName, noteMax, noteMin } from '../data/rows.js';
import { SCALES, PT_NOTES, detectScale, scaleName, inScale, snapTo } from '../data/scales.js';
import { audition, isPlaying } from '../audio/sequencer.js';
import { chordsOf, chordIndex, rqOf, ROOTS, QUALITIES, QUALITY_NAMES, MAX_CHORDS } from '../data/chords.js';
import { chordType, setChordType } from './notepad.js';

const seq = document.getElementById('seq');
const SPAN = 24;        // duas oitavas à vista (25 linhas)
const BLACK = [1, 3, 6, 8, 10];
const view = {};        // nota mais grave à vista (em semitons) de cada instrumento
const lastLen = {};     // última duração escolhida: as notas novas já nascem com ela
let snap = false;       // prender as notas novas na escala
let drag = null;

export const scaleNow = () => scaleChoice() || detectScale(style(), song());
const notesOf = k => Array.from({ length: steps() }, (_, s) => s).filter(s => isOn(k, pattern()[k][s]));
const sized = k => !!rowOf(k).hold && autoOf(k) !== 'hold'; // a duração só vale para sons que seguram a nota
// Acordes: a linha (y) é a tônica, de 0 (dó) a 11 (si); nas notas, y são os próprios semitons do passo.
const isChord = k => rowOf(k).mel === 'acorde';
const spanOf = k => (isChord(k) ? 11 : SPAN);
const chordAt = v => { const cs = chordsOf(style()); return cs[v % cs.length]; };
const yOf = (k, v) => (isChord(k) ? rqOf(chordAt(v)).r : v);
const midiAt = (k, y) => (isChord(k) ? 60 + y : midiOf(k, style(), y));
const nameOf = (k, v) => (isChord(k) ? chordAt(v).n : noteName(midiOf(k, style(), v)));
// Valor do passo para a linha y: a nota, ou o acorde dessa tônica (tipo q; o escolhido, se não vier). null = lista cheia.
const valueAt = (k, y, q) => (isChord(k) ? chordIndex(y, q ?? chordType(k)) : y);

function loOf(k) {
  if (isChord(k)) return 0;
  if (view[k] == null) { const vs = notesOf(k).map(s => pattern()[k][s]); view[k] = vs.length ? Math.min(...vs) - 2 : -5; }
  return (view[k] = Math.max(noteMin(k, style()), Math.min(noteMax(k, style()) - SPAN, view[k])));
}

// Quantos passos a nota ocupa na tela: a duração dela, até a próxima nota (que corta a anterior).
function widthOf(k, s) {
  if (autoOf(k) === 'hold') return lengthFrom(k, s);
  if (!sized(k)) return 1;
  const p = pattern()[k], next = p.findIndex((v, x) => x > s && x < steps() && v !== null);
  return Math.min(lenAt(k, s) || 1, next > s ? next - s : Infinity);
}

function gridHTML(k) {
  const lo = loOf(k), sc = scaleNow(), n = steps(), p = pattern()[k], SP = spanOf(k), ch = isChord(k);
  let h = '';
  for (let i = 0; i <= SP; i++) {
    const v = lo + SP - i, m = midiAt(k, v), pc = m % 12, inn = inScale(sc, m) ? ' in' : '', root = pc === sc.r ? ' root' : '';
    h += `<div class="rkey${BLACK.includes(pc) ? ' black' : ''}${inn}${root}" style="grid-row:${i + 1}" data-rk="${v}" aria-hidden="true">${ch ? ROOTS[v] : noteName(m)}</div>`;
    h += `<div class="rrow${inn}${root}${pc === 0 ? ' oct' : ''}" style="grid-row:${i + 1}" aria-hidden="true"></div>`;
  }
  for (let s = 0; s < n; s++) h += `<div class="rcol g${(s >> 2) % 2 + 1}" style="grid-column:${s + 2}" data-rc="${s}" data-s="${s}" aria-hidden="true"></div>`;
  for (const s of notesOf(k)) {
    const v = yOf(k, p[s]);
    if (v < lo || v > lo + SP) continue;
    const m = midiAt(k, v), L = widthOf(k, s), w = Math.max(1, Math.min(L, n - s)), vel = velAt(k, s), nm = nameOf(k, p[s]);
    h += `<button class="rnote g${(s >> 2) % 2 + 1}${inScale(sc, m) ? '' : ' out'}${sized(k) ? ' rs' : ''}" data-rs="${s}"
      style="grid-row:${lo + SP - v + 1};grid-column:${s + 2} / span ${w};--vel:${vel}"
      aria-label="${nm}, passo ${s + 1}${L > 1 ? `, ${L} passos` : ''}, força ${Math.round(vel * 100)}%${inScale(sc, m) ? '' : ', fora da escala'}"
      title="${ch ? `Clique apaga; arraste muda a tônica e o passo${sized(k) ? '; puxe a borda direita para a duração' : ''}. Setas: tônica${sized(k) ? '; Shift+◀▶ duração' : ''}; Delete apaga`
        : `Clique apaga; arraste muda a nota e o passo${sized(k) ? '; puxe a borda direita para a duração' : ''}. Setas: altura (Shift: oitava)${sized(k) ? '; Shift+◀▶ duração' : ''}; Delete apaga`}">${nm}</button>`;
  }
  return h;
}

function velHTML(k) {
  const p = pattern()[k];
  return `<div class="lanehead"><label>Força <small>arraste as barras</small></label></div>` +
    Array.from({ length: steps() }, (_, s) => isOn(k, p[s])
      ? `<div class="vbar g${(s >> 2) % 2 + 1}" data-vs="${s}" tabindex="0" role="slider" aria-orientation="vertical" aria-valuemin="5" aria-valuemax="100"
          aria-valuenow="${Math.round(velAt(k, s) * 100)}" aria-label="Força do passo ${s + 1}" title="Passo ${s + 1}: ${Math.round(velAt(k, s) * 100)}%" style="--v:${velAt(k, s)}"></div>`
      : '<div class="vbar off" aria-hidden="true"></div>').join('');
}

function headHTML(k) {
  const sc = scaleNow(), mine = scaleChoice(), lo = loOf(k), vs = notesOf(k).map(s => pattern()[k][s]), q = isChord(k) && chordType(k);
  const above = vs.filter(v => v > lo + SPAN).length, below = vs.filter(v => v < lo).length;
  const how = autoOf(k) === 'hold' ? 'No Contínuo cada nota segura até a próxima (troque para Normal para escolher a duração).'
    : sized(k) ? 'Duração: puxe a borda direita da nota (ou Shift + setas).' : 'Este som tem duração natural, como uma corda.';
  return `<div class="rhead">
    <div class="rset" role="group" aria-label="Escala">
      <b>Escala</b>
      <select data-rroot aria-label="Tônica da escala">${PT_NOTES.map((n, r) => `<option value="${r}"${r === sc.r ? ' selected' : ''}>${n}</option>`).join('')}</select>
      <select data-rtype aria-label="Tipo de escala">${Object.entries(SCALES).map(([t, x]) => `<option value="${t}"${t === sc.t ? ' selected' : ''}>${x.n}</option>`).join('')}</select>
      ${mine ? '<button class="mini lz" data-rauto title="Volta a detectar a escala pelos acordes e notas da música">Detectar</button>' : '<small>detectada</small>'}
      <label class="kwalk"><input type="checkbox" data-rsnap${snap ? ' checked' : ''}> Só notas da escala</label>
    </div>
    ${isChord(k) ? `<div class="rset" role="group" aria-label="Tipo de acorde">
      <b>Tipo</b>
      <select data-rq aria-label="Tipo dos acordes novos">${Object.keys(QUALITIES).map(x => `<option value="${x}"${x === q ? ' selected' : ''}>${QUALITY_NAMES[x] || x}</option>`).join('')}</select>
      <small>dos acordes novos</small>
      <span class="rsay" data-o="rsay" aria-live="polite"></span>
    </div>` : `<div class="rset" role="group" aria-label="Oitavas">
      <b>Ver</b>
      <button class="mini lz" data-rview="12"${lo >= noteMax(k, style()) - SPAN ? ' disabled' : ''} aria-label="Ver uma oitava acima">▲${above ? ` ${above}` : ''}</button>
      <button class="mini lz" data-rview="-12"${lo <= noteMin(k, style()) ? ' disabled' : ''} aria-label="Ver uma oitava abaixo">▼${below ? ` ${below}` : ''}</button>
      <b>Mover tudo</b>
      <button class="mini lz" data-rtrans="-12" title="Todas as notas uma oitava abaixo">−8ª</button>
      <button class="mini lz" data-rtrans="12" title="Todas as notas uma oitava acima">+8ª</button>
      <span class="rsay" data-o="rsay" aria-live="polite"></span>
    </div>`}
    <small class="rhow">${how}</small>
  </div>`;
}

export const rollBody = (k, own) => `<div class="roll${own}" data-roll="${k}">
    ${headHTML(k)}
    <div class="rgrid" data-rgrid="${k}"${isChord(k) ? ' style="--rows:12;row-gap:3px"' : ''} role="group" aria-label="Notas de ${scaleName(scaleNow())}">${gridHTML(k)}</div>
    <div class="rvel" data-rvel="${k}">${velHTML(k)}</div>
  </div>`;

// Redesenha só a grade e a força (o resto do painel fica, então o arraste não se perde).
function paint(k) {
  const g = seq.querySelector(`[data-rgrid="${k}"]`), v = seq.querySelector(`[data-rvel="${k}"]`);
  if (g) g.innerHTML = gridHTML(k);
  if (v) v.innerHTML = velHTML(k);
}
// A mesa e o resto da tela acompanham depois do gesto (fora do clique, para o clique não cair num botão que sumiu).
const commit = () => setTimeout(() => { emit('pattern'); emit('edit'); }, 0);
const say = (k, text) => { const o = seq.querySelector(`[data-roll="${k}"] [data-o="rsay"]`); if (o) o.textContent = text; };

// ---- onde está o ponteiro: passo pelas colunas, nota pelas linhas
function cellAt(k, e) {
  const g = seq.querySelector(`[data-rgrid="${k}"]`), cols = [...g.querySelectorAll('.rcol')], keys = [...g.querySelectorAll('.rkey')];
  let s = cols.findIndex(c => e.clientX < c.getBoundingClientRect().right + 2);
  if (s < 0) s = cols.length - 1;
  let i = keys.findIndex(r => e.clientY < r.getBoundingClientRect().bottom + 1);
  if (i < 0) i = keys.length - 1;
  return { s, v: +keys[i].dataset.rk };
}
const fit = (k, v) => {
  if (!snap) return v;
  if (isChord(k)) return ((snapTo(scaleNow(), 60 + v) - 60) % 12 + 12) % 12;
  const st = style(), base = midiOf(k, st, 0);
  return Math.max(noteMin(k, st), Math.min(noteMax(k, st), snapTo(scaleNow(), base + v) - base));
};

function erase(k, s) {
  pattern()[k][s] = null;
  const mode = autoOf(k);
  setCut(k, s, !!mode && (mode === 'hold' || s % mode === 0));
  forgetNote(k, s);
}
function place(k, s, y) {
  const v = valueAt(k, y);
  if (v === null) return false;
  pattern()[k][s] = v;
  setCut(k, s, false);
  if (sized(k)) setLen(k, s, lastLen[k] || 0);
  if (!isPlaying()) audition(k, v, s);
  return true;
}
const full = k => say(k, `A lista já tem ${MAX_CHORDS} acordes. Tire algum na tela do piano para pôr outro.`);
// Leva a nota (com duração, força e efeito) para outro passo.
function relocate(k, from, to) {
  const p = pattern()[k], v = p[from], L = lenAt(k, from), vel = velAt(k, from), art = artAt(k, from);
  forgetNote(k, from);
  p[from] = null;
  p[to] = v;
  setCut(k, to, false);
  setLen(k, to, L);
  setVel(k, to, vel);
  if (rowOf(k).art) setArt(k, to, art);
}

seq.addEventListener('pointerdown', e => {
  const g = e.target.closest('.rgrid');
  if (!g || e.button) return;
  e.preventDefault();
  const k = g.dataset.rgrid, note = e.target.closest('.rnote');
  if (note) {
    const s = +note.dataset.rs, r = note.getBoundingClientRect();
    note.focus({ preventScroll: true });
    drag = sized(k) && e.clientX > r.right - 12 ? { mode: 'len', k, s } : { mode: 'move', k, s, at: cellAt(k, e), moved: false };
    return;
  }
  const { s, v } = cellAt(k, e), w = fit(k, v);
  if (!place(k, s, w)) return full(k);
  paint(k);
  say(k, `${nameOf(k, pattern()[k][s])} no passo ${s + 1}`);
  drag = sized(k) ? { mode: 'len', k, s, fresh: true } : { mode: 'none', k };
});
addEventListener('pointermove', e => {
  if (!drag || drag.mode === 'none') return;
  const { k } = drag, at = cellAt(k, e);
  if (drag.mode === 'len') {
    const L = Math.max(1, at.s - drag.s + 1);
    if (L === (lenAt(k, drag.s) || 1) && !(drag.fresh && L === 1 && lenAt(k, drag.s))) return;
    setLen(k, drag.s, L);
    lastLen[k] = L;
    paint(k);
    say(k, `${L} ${L === 1 ? 'passo' : 'passos'}`);
    return;
  }
  // mover: muda a altura e o passo conforme a célula debaixo do ponteiro
  if (at.s === drag.at.s && at.v === drag.at.v) return;
  const p = pattern()[k], y = fit(k, at.v), v = isChord(k) ? valueAt(k, y, rqOf(chordAt(p[drag.s])).q) : y;
  if (v === null) return full(k);
  if (at.s !== drag.s) { relocate(k, drag.s, at.s); drag.s = at.s; }
  if (p[drag.s] !== v) { p[drag.s] = v; if (!isPlaying()) audition(k, v, drag.s); }
  drag.at = at;
  drag.moved = true;
  paint(k);
  seq.querySelector(`[data-rgrid="${k}"] [data-rs="${drag.s}"]`)?.focus({ preventScroll: true });
});
const end = () => {
  if (!drag) return;
  const { k, mode, s, moved } = drag;
  drag = null;
  if (mode === 'move' && !moved) { erase(k, s); say(k, `Nota do passo ${s + 1} apagada`); }
  commit();
};
addEventListener('pointerup', end);
addEventListener('pointercancel', end);

// ---- teclado numa nota: setas mudam a altura (Shift: oitava); Shift + ◀ ▶ a duração; Delete apaga
seq.addEventListener('keydown', e => {
  const note = e.target.closest?.('.rnote');
  if (!note) return;
  const k = note.closest('.rgrid').dataset.rgrid, s = +note.dataset.rs, p = pattern()[k];
  const up = { ArrowUp: 1, ArrowDown: -1 }[e.key], side = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (up && isChord(k)) {
    const c = rqOf(chordAt(p[s])), v = valueAt(k, (c.r + up + 12) % 12, c.q);
    if (v === null) return full(k);
    p[s] = v;
  } else if (up) p[s] = Math.max(noteMin(k, style()), Math.min(noteMax(k, style()), p[s] + up * (e.shiftKey ? 12 : 1)));
  else if (side && e.shiftKey && sized(k)) setLen(k, s, Math.max(1, (lenAt(k, s) || 1) + side));
  else if (e.key === 'Delete' || e.key === 'Backspace') erase(k, s);
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return audition(k, p[s], s); }
  else return;
  e.preventDefault();
  if (up) { const lo = loOf(k); if (!isChord(k) && (p[s] < lo || p[s] > lo + SPAN)) view[k] = p[s] - (up > 0 ? SPAN - 2 : 2); if (!isPlaying()) audition(k, p[s], s); }
  emit('pattern');
  emit('edit');
  seq.querySelector(`[data-rgrid="${k}"] [data-rs="${s}"]`)?.focus({ preventScroll: true });
});

// ---- força: arrastar por cima das barras (pinta várias), setas de 5 em 5
let vdrag = null;
function velFrom(bar, e) {
  const r = bar.getBoundingClientRect();
  return Math.max(VEL_MIN, Math.min(1, (r.bottom - e.clientY) / r.height));
}
function setBar(k, s, v) {
  setVel(k, s, v);
  const b = seq.querySelector(`[data-rvel="${k}"] [data-vs="${s}"]`), x = velAt(k, s);
  if (b) { b.style.setProperty('--v', x); b.setAttribute('aria-valuenow', Math.round(x * 100)); b.title = `Passo ${s + 1}: ${Math.round(x * 100)}%`; }
  const n = seq.querySelector(`[data-rgrid="${k}"] [data-rs="${s}"]`);
  if (n) n.style.setProperty('--vel', x);
  say(k, `Força do passo ${s + 1}: ${Math.round(x * 100)}%`);
}
seq.addEventListener('pointerdown', e => {
  const b = e.target.closest('.vbar[data-vs]');
  if (!b || e.button) return;
  e.preventDefault();
  const k = b.closest('[data-rvel]').dataset.rvel;
  vdrag = { k };
  setBar(k, +b.dataset.vs, velFrom(b, e));
});
addEventListener('pointermove', e => {
  if (!vdrag) return;
  const lane = seq.querySelector(`[data-rvel="${vdrag.k}"]`);
  const b = [...(lane?.querySelectorAll('.vbar[data-vs]') || [])].find(x => { const r = x.getBoundingClientRect(); return e.clientX >= r.left - 2 && e.clientX <= r.right + 2; });
  if (b) setBar(vdrag.k, +b.dataset.vs, velFrom(b, e));
});
const vend = () => {
  if (!vdrag) return;
  const { k } = vdrag;
  vdrag = null;
  const s = notesOf(k)[0];
  if (!isPlaying() && s !== undefined) audition(k, pattern()[k][s], s);
  commit();
};
addEventListener('pointerup', vend);
addEventListener('pointercancel', vend);
seq.addEventListener('keydown', e => {
  const b = e.target.closest?.('.vbar[data-vs]');
  const d = b && { ArrowUp: 0.05, ArrowDown: -0.05, Home: 1 }[e.key];
  if (!d) return;
  e.preventDefault();
  const k = b.closest('[data-rvel]').dataset.rvel, s = +b.dataset.vs;
  setBar(k, s, e.key === 'Home' ? 1 : velAt(k, s) + d);
});
seq.addEventListener('dblclick', e => {
  const b = e.target.closest('.vbar[data-vs]');
  if (b) { const k = b.closest('[data-rvel]').dataset.rvel; setBar(k, +b.dataset.vs, 1); commit(); }
});

// ---- cabeçalho: escala, ver e mover oitavas
seq.addEventListener('change', e => {
  const roll = e.target.closest('[data-roll]');
  if (!roll) return;
  const d = e.target.dataset, sc = scaleNow();
  if ('rsnap' in d) { snap = e.target.checked; return; }
  if ('rq' in d) { setChordType(roll.dataset.roll, e.target.value); return; }
  if ('rroot' in d) setScale({ r: +e.target.value, t: sc.t });
  if ('rtype' in d) setScale({ r: sc.r, t: e.target.value });
  roll.parentElement && seq.querySelector(`[data-roll="${roll.dataset.roll}"] [data-${'rroot' in d ? 'rroot' : 'rtype'}]`)?.focus();
});
seq.addEventListener('click', e => {
  const roll = e.target.closest('[data-roll]');
  if (!roll) return;
  const k = roll.dataset.roll, b = e.target.closest('button');
  if (!b) return;
  if ('rauto' in b.dataset) { setScale(null); return; }
  if (b.dataset.rview) { view[k] = loOf(k) + +b.dataset.rview; emit('panel'); return seq.querySelector(`[data-roll="${k}"] [data-rview="${b.dataset.rview}"]`)?.focus(); }
  if (b.dataset.rtrans) {
    const d = +b.dataset.rtrans, p = pattern()[k], on = notesOf(k);
    if (on.some(s => p[s] + d < noteMin(k, style()) || p[s] + d > noteMax(k, style()))) return say(k, `Não dá: alguma nota passaria do limite de ${d > 0 ? 'cima' : 'baixo'}`);
    on.forEach(s => (p[s] += d));
    view[k] = loOf(k) + d;
    emit('pattern');
    emit('edit');
    if (!isPlaying() && on.length) audition(k, p[on[0]], on[0]);
    seq.querySelector(`[data-roll="${k}"] [data-rtrans="${d}"]`)?.focus();
  }
});
