// Linhas da grade, na ordem em que tocam. `k` precisa existir em js/audio/voices.js.
// `low`: até que frequência (Hz) vai o grave desta linha. É relativo a cada som: o chimbal não tem
// nada em 120 Hz, então o "grave" dele é a parte mais baixa do que ele tem. `drive`: passa pela saturação.
// `mel`: linha melódica (guarda nota ou acorde em vez de forte/fraco).
// O chimbal fechado vem antes do aberto para o "choke" funcionar.
export const ROWS = [
  { k: 'kick', n: 'Bumbo', low: 120, drive: true },
  { k: 'snare', n: 'Caixa', low: 400 },
  { k: 'clap', n: 'Palmas', low: 1500 },
  { k: 'ch', n: 'Chimbal', low: 9000 },
  { k: 'oh', n: 'Ch. aberto', low: 9000 },
  { k: 'cow', n: 'Cowbell', low: 700 },
  { k: 'bass', n: '808 baixo', low: 120, drive: true, mel: true },
  { k: 'keys', n: 'Piano el.', low: 250, mel: true },
];

export const isMel = row => ROWS.some(r => r.k === row && r.mel);

export const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const noteName = midi => NOTES[midi % 12] + (Math.floor(midi / 12) - 1);
