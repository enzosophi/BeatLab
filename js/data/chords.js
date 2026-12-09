// Acordes do piano. Cada estilo pode trazer os seus em `chords`; os outros usam CHORDS. Na tela do piano a pessoa
// troca, acrescenta e tira acordes; a versão dela fica na música do estilo (state.songs[id].chords).
// n = nome mostrado na grade; m = notas em MIDI, da mais grave para a mais aguda (60 = dó central).
import { state, song, style } from '../state.js';

export const ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// Tipos de acorde: intervalos em semitons a partir da tônica.
export const QUALITIES = {
  '': [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8], sus2: [0, 2, 7], sus4: [0, 5, 7], '5': [0, 7],
  '6': [0, 4, 7, 9], m6: [0, 3, 7, 9], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], mMaj7: [0, 3, 7, 11],
  m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9], '7sus4': [0, 5, 7, 10],
  '9': [0, 4, 10, 14], maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14],
  '6/9': [0, 4, 9, 14], '9sus4': [0, 5, 10, 14], '11': [0, 7, 10, 14, 17], m11: [0, 3, 10, 14, 17],
  '13': [0, 4, 10, 14, 21], maj13: [0, 4, 11, 14, 21], m13: [0, 3, 10, 14, 21],
  '7b9': [0, 4, 10, 13], '7#9': [0, 4, 10, 15], '7b5': [0, 4, 6, 10], '7#5': [0, 4, 8, 10], 'maj7#11': [0, 4, 11, 14, 18],
};
export const QUALITY_NAMES = { '': 'maior', m: 'menor', aug: 'aum', '5': '5 (quinta)' }; // os outros aparecem como estão escritos
// Os tipos em grupos, do mais simples ao mais colorido (botões do Teclado dos instrumentos de acorde).
export const QUALITY_GROUPS = [
  ['Tríades', ['', 'm', 'dim', 'aug', 'sus2', 'sus4', '5']],
  ['Sextas e sétimas', ['6', 'm6', '7', 'maj7', 'm7', 'mMaj7', 'm7b5', 'dim7', '7sus4']],
  ['Extensões', ['add9', 'madd9', '6/9', '9', 'maj9', 'm9', '9sus4', '11', 'm11', '13', 'maj13', 'm13']],
  ['Alterados', ['7b9', '7#9', '7b5', '7#5', 'maj7#11']],
];
export const chordName = (r, q) => ROOTS[r] + q;

// Monta o acorde como um pianista de jazz: a tônica sozinha no grave (E2 a D#3) e as outras notas juntas
// em volta do dó central (F3 a E4), sem repetir.
export function build(r, q) {
  const bass = 40 + ((r - 4 + 12) % 12), up = new Set();
  for (const i of QUALITIES[q].slice(1)) {
    let m = r + i;
    while (m < 53) m += 12;
    while (m >= 65) m -= 12;
    up.add(m);
  }
  return { n: ROOTS[r] + q, r, q, m: [bass, ...[...up].sort((a, b) => a - b)] };
}

// ---- posição das notas (voicing). As notas ficam no teclado da tela do piano, de C2 a C5.
export const V_LOW = 36, V_HIGH = 72, V_MAX = 8;
// Fechada: as notas juntas, de baixo para cima a partir da tônica na oitava `oct` (Cm7 na 3: C3 D#3 G3 A#3).
export function closeVoicing(r, q, oct = 3) {
  let root = 12 * (oct + 1) + r;
  const top = root + QUALITIES[q][QUALITIES[q].length - 1];
  if (top > V_HIGH) root -= 12 * Math.ceil((top - V_HIGH) / 12);
  if (root < V_LOW) root += 12;
  return QUALITIES[q].map(i => root + i);
}
const fits = m => m.length && m[0] >= V_LOW && m[m.length - 1] <= V_HIGH;
// Inversão: a nota de baixo sobe uma oitava (d = 1) ou a de cima desce (d = −1). Fora do teclado, não muda.
export function invert(m, d) {
  const x = [...m].sort((a, b) => a - b);
  if (d > 0) x.push(x.shift() + 12); else x.unshift(x.pop() - 12);
  x.sort((a, b) => a - b);
  return fits(x) && new Set(x).size === x.length ? x : m;
}
export const shiftOct = (m, d) => { const x = m.map(n => n + 12 * d); return fits(x) ? x : m; };
// Marcar uma nota no teclado: põe ou tira (o acorde fica com pelo menos uma nota e no máximo V_MAX).
export function toggleNote(m, n) {
  if (m.includes(n)) return m.length > 1 ? m.filter(x => x !== n) : m;
  return m.length < V_MAX && n >= V_LOW && n <= V_HIGH ? [...m, n].sort((a, b) => a - b) : m;
}
export const noteLabel = n => ROOTS[n % 12] + (Math.floor(n / 12) - 1);

// Lê nome como "Dm9" ou "G13" (os acordes que vêm prontos nos estilos).
export function parse(name) {
  const k = /^([A-G]#?)(.*)$/.exec((name || '').replace(/^([A-G])b/, (_, n) => ROOTS[(ROOTS.indexOf(n) + 11) % 12])); // Bb vira A#
  const r = k ? ROOTS.indexOf(k[1]) : 0, q = k && k[2] in QUALITIES ? k[2] : '';
  return { r: Math.max(0, r), q };
}

export const CHORDS = [
  { n: 'Am9', m: [45, 55, 59, 60, 64] },
  { n: 'Dm9', m: [50, 53, 57, 60, 64] },
  { n: 'G13', m: [43, 53, 57, 59, 64] },
  { n: 'Cmaj9', m: [48, 52, 55, 59, 62] },
];
export const chordsOf = s => state.songs[s.id]?.chords || s.chords || CHORDS;

// Tônica e tipo de um acorde da lista (os que vêm prontos nos estilos só têm o nome).
export const rqOf = c => (c.q !== undefined && c.r !== undefined ? { r: c.r, q: c.q } : parse(c.n));
// A lista da música, que a pessoa pode mudar (copia a do estilo na primeira mudança).
export const MAX_CHORDS = 24;
export const myChords = () => (song().chords ||= chordsOf(style()).map(c => ({ ...c, m: [...c.m] })));
// Os passos dos instrumentos de acorde guardam a posição do acorde na lista. Escolher no teclado uma tônica e um
// tipo usa o acorde que já está na lista ou acrescenta um no fim; null = a lista está cheia.
export function chordIndex(r, q) {
  const i = chordsOf(style()).findIndex(c => { const x = rqOf(c); return x.r === r && x.q === q; });
  if (i >= 0) return i;
  const mine = myChords();
  if (mine.length >= MAX_CHORDS) return null;
  mine.push(build(r, q));
  return mine.length - 1;
}
