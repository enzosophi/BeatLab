// Acordes do piano. Cada estilo pode trazer os seus em `chords`; os outros usam CHORDS. Na tela do piano a pessoa
// troca, acrescenta e tira acordes; a versão dela fica na música do estilo (state.songs[id].chords).
// n = nome mostrado na grade; m = notas em MIDI, da mais grave para a mais aguda (60 = dó central).
import { state } from '../state.js';

export const ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// Tipos de acorde: intervalos em semitons a partir da tônica.
export const QUALITIES = {
  '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10],
  '9': [0, 4, 10, 14], maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14], m11: [0, 3, 10, 14, 17],
  '13': [0, 4, 10, 14, 21], '6/9': [0, 4, 9, 14], add9: [0, 4, 7, 14], sus2: [0, 2, 7], sus4: [0, 5, 7],
  m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9],
};
export const QUALITY_NAMES = { '': 'maior', m: 'menor' }; // os outros aparecem como estão escritos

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
