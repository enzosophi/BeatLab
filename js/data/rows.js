// Todos os instrumentos que podem ir para a mesa. `k` precisa existir em VOICES (js/audio/voices.js).
// g      grupo na prateleira de instrumentos
// low    até que frequência (Hz) vai o grave deste som. É relativo: o chimbal não tem nada em 120 Hz,
//        então o "grave" dele é a parte mais baixa do que ele tem
// drive  passa pela saturação          roll  aceita ×2, ×3 e ×4 num passo
// mel    'nota' guarda semitons, 'acorde' guarda qual acorde; sem `mel`, guarda forte/fraco
// hold   consegue sustentar o som (opção Contínuo)
// base   (notas) quantos semitons acima da raiz do estilo fica a nota 0
// pump   abaixa junto com o Sidechain (os da mesa de 'Graves e melodias' sempre abaixam)
// O chimbal fechado vem antes do aberto para o "choke" funcionar.
export const GROUPS = { bat: 'Bateria', perc: 'Percussão', mel: 'Graves e melodias', fx: 'Efeitos' };

export const ROWS = [
  { k: 'kick', n: 'Bumbo', g: 'bat', low: 120, drive: true },
  { k: 'snare', n: 'Caixa', g: 'bat', low: 400 },
  { k: 'clap', n: 'Palmas', g: 'bat', low: 1500 },
  { k: 'rim', n: 'Aro', g: 'bat', low: 1200 },
  { k: 'ch', n: 'Chimbal', g: 'bat', low: 9000, roll: true },
  { k: 'oh', n: 'Ch. aberto', g: 'bat', low: 9000 },
  { k: 'ride', n: 'Ride', g: 'bat', low: 6000 },
  { k: 'crash', n: 'Prato', g: 'bat', low: 5000 },
  { k: 'tom', n: 'Tom', g: 'bat', low: 160 },

  { k: 'cow', n: 'Cowbell', g: 'perc', low: 700 },
  { k: 'shaker', n: 'Shaker', g: 'perc', low: 6000, roll: true },
  { k: 'conga', n: 'Conga', g: 'perc', low: 260 },
  { k: 'clave', n: 'Clave', g: 'perc', low: 2200 },
  { k: 'pand', n: 'Pandeiro', g: 'perc', low: 300 },
  { k: 'agogo', n: 'Agogô', g: 'perc', low: 1100 },
  { k: 'cuica', n: 'Cuíca', g: 'perc', low: 600 },

  { k: 'bass', n: '808 baixo', g: 'mel', low: 120, drive: true, mel: 'nota', base: 0, hold: true },
  { k: 'upright', n: 'Contrabaixo', g: 'mel', low: 160, mel: 'nota', base: 12 },
  { k: 'keys', n: 'Piano el.', g: 'mel', low: 250, mel: 'acorde', hold: true },
  { k: 'organ', n: 'Órgão', g: 'mel', low: 250, mel: 'acorde', hold: true },
  { k: 'pad', n: 'Cordas', g: 'mel', low: 250, mel: 'acorde', hold: true },
  { k: 'synthpad', n: 'Synth pad', g: 'mel', low: 250, mel: 'acorde', hold: true },
  { k: 'guitar', n: 'Violão', g: 'mel', low: 250, mel: 'nota', base: 24 },
  { k: 'vibes', n: 'Vibrafone', g: 'mel', low: 400, mel: 'nota', base: 36 },
  { k: 'flute', n: 'Flauta', g: 'mel', low: 400, mel: 'nota', base: 36, hold: true },
  { k: 'lead', n: 'Sintetizador', g: 'mel', low: 300, mel: 'nota', base: 36, hold: true },

  { k: 'scratch', n: 'Scratch', g: 'fx', low: 900 },
  { k: 'vox', n: 'Voz', g: 'fx', low: 700 },
  { k: 'crackle', n: 'Chiado', g: 'fx', low: 1500, hold: true, pump: true },
  { k: 'riser', n: 'Subida', g: 'fx', low: 900, hold: true, pump: true },
  { k: 'snareroll', n: 'Snare roll', g: 'fx', low: 400, hold: true },
  { k: 'whitenoise', n: 'Ruído branco', g: 'fx', low: 600, hold: true, pump: true },
  { k: 'sidechain', n: 'Sidechain', g: 'fx', low: 120 },
];

const BY = Object.fromEntries(ROWS.map(r => [r.k, r]));
export const rowOf = k => BY[k];
export const isMel = k => !!BY[k].mel;

export const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const noteName = midi => NOTES[midi % 12] + (Math.floor(midi / 12) - 1);
export const midiOf = (k, s, semis) => (s.root || 29) + BY[k].base + semis;
export const NOTE_MIN = -12, NOTE_MAX = 24; // alcance das notas na grade, em semitons
