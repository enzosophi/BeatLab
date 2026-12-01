// Acordes do piano elétrico. Cada estilo pode trazer os seus em `chords`; os outros usam estes.
// n = nome mostrado na grade; m = notas em MIDI, da mais grave para a mais aguda (60 = dó central).
export const CHORDS = [
  { n: 'Am9', m: [45, 55, 59, 60, 64] },
  { n: 'Dm9', m: [50, 53, 57, 60, 64] },
  { n: 'G13', m: [43, 53, 57, 59, 64] },
  { n: 'Cmaj9', m: [48, 52, 55, 59, 62] },
];
export const chordsOf = s => s.chords || CHORDS;
