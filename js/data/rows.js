// Linhas da grade, na ordem em que tocam. `k` precisa existir em js/audio/voices.js.
// O chimbal fechado vem antes do aberto para o "choke" funcionar.
export const ROWS = [
  { k: 'kick', n: 'Bumbo' },
  { k: 'snare', n: 'Caixa' },
  { k: 'clap', n: 'Palmas' },
  { k: 'ch', n: 'Chimbal' },
  { k: 'oh', n: 'Ch. aberto' },
  { k: 'cow', n: 'Cowbell' },
  { k: 'bass', n: '808 baixo' },
];

export const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const noteName = midi => NOTES[midi % 12] + (Math.floor(midi / 12) - 1);
