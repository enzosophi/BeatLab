// Tela do piano: escolher o timbre, tocar no teclado (mouse, dedo ou teclado do computador) e montar os acordes
// do estilo. A linha "Piano el." da mesa toca estes acordes; cada clique num passo passa para o próximo.
import { style, song, on, emit } from '../state.js';
import { chordsOf, build, parse, ROOTS, QUALITIES, QUALITY_NAMES } from '../data/chords.js';
import { PATCHES, PATCH_IDS, patchOf, playNote, keys } from '../audio/keys.js';
import { initAudio, A } from '../audio/context.js';
import { lcdText, lcdFlag } from './lcd.js';

const $ = id => document.getElementById(id);
const box = $('piano'), kb = $('pkeys'), list = $('pchords'), edit = $('pedit'), lcd = $('patchLcd');
const LOW = 36, HIGH = 72, MAX = 8, BLACK = [1, 3, 6, 8, 10];
const NAMES = ['dó', 'dó♯', 'ré', 'ré♯', 'mi', 'fá', 'fá♯', 'sol', 'sol♯', 'lá', 'lá♯', 'si'];
const ROW_LOW = 'zsxdcvgbhnjm', ROW_HIGH = 'q2w3er5t6y7ui';
let pick = 0, base = 48; // acorde selecionado; nota da tecla Z (as letras do teclado começam aqui)

// ---- teclado na tela
function drawKeys() {
  let h = '';
  for (let m = LOW; m <= HIGH; m++) {
    const pc = m % 12, black = BLACK.includes(pc), oct = Math.floor(m / 12) - 1;
    h += `<button class="pk ${black ? 'black' : 'white'}" data-m="${m}" tabindex="-1" aria-label="${NAMES[pc]} ${oct}">${pc === 0 ? `<span>C${oct}</span>` : ''}</button>`;
  }
  kb.innerHTML = h;
  markRange();
}
const keyEl = m => kb.querySelector(`[data-m="${m}"]`);
function flash(ms, cls = 'down', time = 260) {
  ms.forEach(m => keyEl(m)?.classList.add(cls));
  setTimeout(() => ms.forEach(m => keyEl(m)?.classList.remove(cls)), time);
}
// Marca as teclas que o teclado do computador alcança agora.
function markRange() {
  kb.querySelectorAll('.pk').forEach(k => k.classList.toggle('reach', +k.dataset.m >= base && +k.dataset.m <= base + 24));
  $('poct').textContent = `Teclado do computador: C${base / 12 - 1} a C${base / 12 + 1}`;
}
function hit(m) {
  playNote(style(), m);
  flash([m]);
}

// ---- timbre
function drawPatch() {
  const id = patchOf(style()), own = !song().patch || song().patch === style().piano;
  lcdText(lcd, PATCHES[id].n, 15);
  lcdFlag(lcd, 'own', own);
  $('patchSay').textContent = `Timbre: ${PATCHES[id].n}${own ? ', o do estilo' : ''}`;
}
function stepPatch(d) {
  const i = PATCH_IDS.indexOf(patchOf(style())), id = PATCH_IDS[(i + d + PATCH_IDS.length) % PATCH_IDS.length];
  if (id === (style().piano || 'rhodes')) delete song().patch; else song().patch = id;
  drawPatch();
  playChord(pick);
}

// ---- acordes
const mine = () => (song().chords ||= chordsOf(style()).map(c => ({ ...c, m: [...c.m] })));
function playChord(i) {
  initAudio();
  keys(A.ctx.currentTime + 0.02, style(), i);
  flash(chordsOf(style())[i].m, 'lit', 900);
}
function drawChords() {
  const cs = chordsOf(style());
  pick = Math.min(pick, cs.length - 1);
  list.innerHTML = cs.map((c, i) => `<button class="pchord${i === pick ? ' on' : ''}" data-i="${i}" aria-pressed="${i === pick}">
      <small>${String.fromCharCode(65 + i)}</small><b>${c.n}</b></button>`).join('') +
    (cs.length < MAX ? '<button class="pchord add" data-add aria-label="Acrescentar acorde">+</button>' : '');
  const c = cs[pick], { r, q } = c.q !== undefined ? c : parse(c.n);
  edit.innerHTML = `
    <label>Nota <select data-root>${ROOTS.map((n, i) => `<option value="${i}"${i === r ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
    <label>Tipo <select data-q>${Object.keys(QUALITIES).map(k => `<option value="${k}"${k === q ? ' selected' : ''}>${QUALITY_NAMES[k] || k}</option>`).join('')}</select></label>
    <button class="btn" data-hear>Ouvir</button>
    <button class="btn" data-del${cs.length < 2 ? ' disabled' : ''}>Tirar este acorde</button>`;
}
function changed() {
  drawChords();
  emit('pattern'); // a mesa mostra os nomes novos e a capa do disco se redesenha
}

export function openPiano() {
  drawPatch();
  drawChords();
  box.showModal();
}

export function initPiano() {
  drawKeys();
  $('openPiano').addEventListener('click', openPiano);
  $('pianoClose').addEventListener('click', () => box.close());
  $('patchPrev').addEventListener('click', () => stepPatch(-1));
  $('patchNext').addEventListener('click', () => stepPatch(1));
  lcd.addEventListener('click', () => stepPatch(1));
  $('octDown').addEventListener('click', () => { base = Math.max(LOW, base - 12); markRange(); });
  $('octUp').addEventListener('click', () => { base = Math.min(HIGH - 24, base + 12); markRange(); });

  // Teclado na tela: tocar e arrastar por cima toca as outras teclas.
  let held = false;
  kb.addEventListener('pointerdown', e => {
    const k = e.target.closest('.pk');
    if (!k) return;
    held = true;
    // No toque o navegador prende o dedo na primeira tecla; soltando, arrastar passa pelas outras.
    if (k.hasPointerCapture?.(e.pointerId)) k.releasePointerCapture(e.pointerId);
    hit(+k.dataset.m);
  });
  kb.addEventListener('pointerover', e => { const k = e.target.closest('.pk'); if (held && k) hit(+k.dataset.m); });
  addEventListener('pointerup', () => (held = false));

  // Teclado do computador, só com a tela aberta: Z S X D C… (de baixo) e Q 2 W 3 E… (uma oitava acima).
  addEventListener('keydown', e => {
    if (!box.open || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('select,input')) return;
    const k = e.key.toLowerCase(), lo = ROW_LOW.indexOf(k), up = ROW_HIGH.indexOf(k);
    if (lo < 0 && up < 0) return;
    e.preventDefault();
    hit(base + (lo >= 0 ? lo : 12 + up));
  });

  list.addEventListener('click', e => {
    const b = e.target.closest('.pchord');
    if (!b) return;
    if ('add' in b.dataset) {
      const cs = mine(), c = cs[cs.length - 1];
      cs.push({ ...c, m: [...c.m] });
      pick = cs.length - 1;
      return changed();
    }
    pick = +b.dataset.i;
    drawChords();
    playChord(pick);
  });
  edit.addEventListener('change', () => {
    const r = +edit.querySelector('[data-root]').value, q = edit.querySelector('[data-q]').value;
    mine()[pick] = build(r, q);
    changed();
    playChord(pick);
  });
  edit.addEventListener('click', e => {
    if (e.target.closest('[data-hear]')) playChord(pick);
    if (e.target.closest('[data-del]') && chordsOf(style()).length > 1) { mine().splice(pick, 1); changed(); }
  });

  on('style', () => { if (box.open) { drawPatch(); drawChords(); } });
}
