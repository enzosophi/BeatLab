// Escalas para o piano roll: quais notas "combinam" com a música. A escala é detectada pelos acordes do estilo
// e pelas notas já escritas; a pessoa também pode escolher outra. Serve para destacar as linhas do piano roll
// (e, se quiser, prender as notas nelas), não muda o som.
import { chordsOf } from './chords.js';
import { ROWS, midiOf } from './rows.js';

export const PT_NOTES = ['Dó', 'Dó♯', 'Ré', 'Ré♯', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Sol♯', 'Lá', 'Lá♯', 'Si'];

// i = intervalos a partir da tônica, em semitons.
export const SCALES = {
  menor: { n: 'menor', i: [0, 2, 3, 5, 7, 8, 10] },
  maior: { n: 'maior', i: [0, 2, 4, 5, 7, 9, 11] },
  harm: { n: 'menor harmônica', i: [0, 2, 3, 5, 7, 8, 11] },
  dor: { n: 'dórica', i: [0, 2, 3, 5, 7, 9, 10] },
  frig: { n: 'frígia', i: [0, 1, 3, 5, 7, 8, 10] },
  pmen: { n: 'pentatônica menor', i: [0, 3, 5, 7, 10] },
  pmai: { n: 'pentatônica maior', i: [0, 2, 4, 7, 9] },
  blues: { n: 'blues', i: [0, 3, 5, 6, 7, 10] },
};

const pcOf = m => ((m % 12) + 12) % 12;
export const inScale = (sc, midi) => SCALES[sc.t].i.includes(pcOf(midi - sc.r));
export const scaleName = sc => `${PT_NOTES[sc.r]} ${SCALES[sc.t].n}`;

// A escala maior ou menor que mais cobre as notas da música: cada nota de acorde e de melodia vota na sua classe
// (dó, ré...). As notas escritas nas linhas de nota pesam mais que os acordes do piano (que muitos estilos usam
// prontos). Em empate, ganha a tônica do estilo e depois o menor (a maioria dos estilos daqui é em menor).
export function detectScale(style, song) {
  const votes = new Array(12).fill(0);
  chordsOf(style).forEach(c => c.m.forEach((m, j) => (votes[pcOf(m)] += j ? 1 : 2))); // o baixo do acorde pesa mais
  ROWS.filter(r => r.mel === 'nota' && song.mesa.includes(r.k)).forEach(r =>
    song.p[r.k].slice(0, song.steps).forEach(v => { if (v !== null) votes[pcOf(midiOf(r.k, style, v))] += 3; }));
  const home = pcOf(style.root || 29), first = chordsOf(style)[0]?.m[0];
  let best = null;
  for (let r = 0; r < 12; r++) {
    for (const t of ['menor', 'maior']) {
      let score = votes.reduce((sum, n, pc) => sum + (SCALES[t].i.includes(pcOf(pc - r)) ? n : -n), 0);
      score += (r === home ? 2 : 0) + (first !== undefined && r === pcOf(first) ? 0.3 : 0) + (t === 'menor' ? 0.1 : 0);
      if (!best || score > best.score) best = { r, t, score };
    }
  }
  return { r: best.r, t: best.t };
}

// A nota da escala mais perto de `midi` (para baixo em empate).
export function snapTo(sc, midi) {
  for (let d = 0; d < 7; d++) {
    if (inScale(sc, midi - d)) return midi - d;
    if (inScale(sc, midi + d)) return midi + d;
  }
  return midi;
}
