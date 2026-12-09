// Todos os instrumentos que podem ir para a mesa. `k` precisa existir em VOICES (js/audio/voices.js).
// g      família do som (cor do bloco; 'mel' abaixa com o Sidechain). As abas da prateleira ficam em shelf.js
// role   'baixo' nos instrumentos de nota que fazem a linha de baixo
// low    até que frequência (Hz) vai o grave deste som. É relativo: o chimbal não tem nada em 120 Hz,
//        então o "grave" dele é a parte mais baixa do que ele tem
// drive  passa pela saturação          roll  aceita ×2, ×3 e ×4 num passo
// mel    'nota' guarda semitons, 'acorde' guarda qual acorde; sem `mel`, guarda forte/fraco
// hold   consegue sustentar o som (opção Contínuo)
// hz     frequência de referência que aparece na afinação (o bumbo usa a do estilo; notas e acordes, a da nota)
// base   (notas) quantos semitons acima da raiz do estilo fica a nota 0
// pump   abaixa junto com o Sidechain (os de g: 'mel' sempre abaixam)
// amp    (synth) quanto mais alto que o Meu synth ele toca: os baixos de synth precisam de mais volume para ficar ao lado do 808
//        nos de som próprio, é o volume do synth quando montados à mão: medido para ficar perto do som original
// O chimbal fechado vem antes do aberto para o "choke" funcionar.

export const ROWS = [
  { k: 'kick', n: 'Bumbo', g: 'bat', low: 120, drive: true, roll: true },
  { k: 'snare', n: 'Caixa', g: 'bat', low: 400, hz: 220 },
  { k: 'clap', n: 'Palmas', g: 'bat', low: 1500, hz: 1200 },
  { k: 'rim', n: 'Aro', g: 'bat', low: 1200, hz: 1700 },
  { k: 'ch', n: 'Chimbal', g: 'bat', low: 9000, roll: true, hz: 10000 },
  { k: 'oh', n: 'Ch. aberto', g: 'bat', low: 9000, hz: 10000 },
  { k: 'ride', n: 'Ride', g: 'bat', low: 6000, hz: 3180 },
  { k: 'crash', n: 'Prato', g: 'bat', low: 5000, hz: 5000 },
  { k: 'tom', n: 'Tom', g: 'bat', low: 160, hz: 190 },

  { k: 'cow', n: 'Cowbell', g: 'perc', low: 700, hz: 540 },
  { k: 'shaker', n: 'Shaker', g: 'perc', low: 6000, roll: true, hz: 6800 },
  { k: 'conga', n: 'Conga', g: 'perc', low: 260, hz: 250 },
  { k: 'clave', n: 'Clave', g: 'perc', low: 2200, hz: 2480 },
  { k: 'pand', n: 'Pandeiro', g: 'perc', low: 300, hz: 230 },
  { k: 'agogo', n: 'Agogô', g: 'perc', low: 1100, hz: 905 },
  { k: 'cuica', n: 'Cuíca', g: 'perc', low: 600, hz: 330 },

  { k: 'bass', n: '808 baixo', g: 'mel', role: 'baixo', low: 120, drive: true, mel: 'nota', base: 0, hold: true, amp: 6.5 },
  { k: 'upright', n: 'Contrabaixo', g: 'mel', role: 'baixo', low: 160, mel: 'nota', base: 12, amp: 1.6 },
  { k: 'keys', n: 'Piano el.', g: 'mel', low: 250, mel: 'acorde', hold: true, amp: 3.6 },
  { k: 'organ', n: 'Órgão', g: 'mel', low: 250, mel: 'acorde', hold: true, amp: 2.6 },
  { k: 'pad', n: 'Cordas', g: 'mel', low: 250, mel: 'acorde', hold: true, amp: 2 },
  { k: 'synthpad', n: 'Synth pad', g: 'mel', low: 250, mel: 'acorde', hold: true, amp: 1.8 },
  { k: 'guitar', n: 'Violão', g: 'mel', low: 250, mel: 'nota', base: 24, amp: 0.8 },
  { k: 'eguitar', n: 'Guitarra', g: 'mel', low: 200, mel: 'nota', base: 12, amp: 1.9 },
  { k: 'sologtr', n: 'Guitarra solo', g: 'mel', low: 200, mel: 'nota', base: 24, hold: true, art: true, amp: 1.9 }, // art: bend, slide e vibrato por passo
  { k: 'vibes', n: 'Vibrafone', g: 'mel', low: 400, mel: 'nota', base: 36, amp: 0.9 },
  { k: 'flute', n: 'Flauta', g: 'mel', low: 400, mel: 'nota', base: 36, hold: true, amp: 2.2 },
  { k: 'lead', n: 'Synth lead', g: 'mel', low: 300, mel: 'nota', base: 36, hold: true, amp: 0.6 },
  { k: 'supersaw', n: 'Supersaw', g: 'mel', low: 300, mel: 'nota', base: 36, hold: true, amp: 0.5 },
  { k: 'synthbass', n: 'Synth baixo', g: 'mel', role: 'baixo', low: 160, mel: 'nota', base: 12, hold: true, amp: 0.7 },
  { k: 'darkpad', n: 'Pad sombrio', g: 'mel', low: 250, mel: 'acorde', hold: true, amp: 4.8 },
  { k: 'rollbass', n: 'Baixo rolante', g: 'mel', role: 'baixo', low: 160, drive: true, mel: 'nota', base: 12, amp: 0.8 },
  { k: 'hypnolead', n: 'Lead hipnótico', g: 'mel', low: 300, mel: 'nota', base: 36, amp: 1 },
  { k: 'pluck', n: 'Pluck', g: 'mel', low: 300, mel: 'nota', base: 24, amp: 0.58 },
  { k: 'vocalchop', n: 'Vocal chop', g: 'mel', low: 300, mel: 'nota', base: 24, hold: true, amp: 0.34 },
  { k: 'bellsyn', n: 'Bell synth', g: 'mel', low: 400, mel: 'nota', base: 36, amp: 1 },
  { k: 'rbass', n: 'Baixo reverso', g: 'mel', role: 'baixo', low: 160, drive: true, mel: 'nota', base: 12, amp: 3.3 },
  // syn: o som é um Meu synth com o preset Baixo de órgão (dá para mexer no painel de knob e no Mixer)
  { k: 'housebass', n: 'House bass', g: 'mel', role: 'baixo', low: 160, mel: 'nota', base: 12, hold: true, syn: true, amp: 3 },
  // Baixo hardtekk: Meu synth com o preset Hardtekk (sub limpo, serras uma oitava acima, filtro e distorção). base 0:
  // a nota 0 é a tônica do estilo na primeira oitava (D1 num estilo em Ré).
  { k: 'tekkbass', n: 'Baixo hardtekk', g: 'mel', role: 'baixo', low: 120, mel: 'nota', base: 0, hold: true, syn: true, amp: 4 },

  { k: 'scratch', n: 'Scratch', g: 'fx', low: 900, hz: 180 },
  { k: 'vox', n: 'Voz', g: 'fx', low: 700, hz: 196 },
  { k: 'crackle', n: 'Chiado', g: 'fx', low: 1500, hold: true, pump: true, hz: 2600 },
  { k: 'riser', n: 'Subida', g: 'fx', low: 900, hold: true, pump: true, hz: 300 },
  { k: 'snareroll', n: 'Snare roll', g: 'fx', low: 400, hold: true, hz: 210 },
  { k: 'whitenoise', n: 'Ruído branco', g: 'fx', low: 600, hold: true, pump: true, hz: 1000 },
  { k: 'sidechain', n: 'Sidechain', g: 'fx', low: 120 },

  // Sons de arquivo (audio/mine.js): tocam um arquivo seu de sons/meus/, que fica só no seu computador.
  // Sem o arquivo, a linha não aparece na prateleira.
  { k: 'laugh', n: 'Risada', g: 'fx', low: 500, mine: 'risada.wav' },
  { k: 'boing', n: 'Boing', g: 'fx', low: 300, mine: 'boing.wav' },
  { k: 'boingeco', n: 'Boing com eco', g: 'fx', low: 300, mine: 'boing-eco.wav' },
  { k: 'superjump', n: 'Superjump', g: 'fx', low: 300, mine: 'superjump.wav' },
  { k: 'bellshot', n: 'Sino hardtekk', g: 'fx', low: 600, mine: 'sino-hardtekk.wav' },

  // Meu synth: a pessoa monta o som (ondas, unison, glide, filtro) no painel do botão de knob (audio/mysynth.js).
// O House bass, acima, usa o mesmo motor.
  { k: 'syn1', n: 'Meu synth 1', g: 'mel', low: 300, mel: 'nota', base: 36, hold: true, syn: true },
  { k: 'syn2', n: 'Meu synth 2', g: 'mel', low: 160, mel: 'nota', base: 24, hold: true, syn: true },

  // Sampler: tocam um arquivo de áudio da pessoa (audio/sampler.js). Guardam notas como os instrumentos de nota:
  // a nota 0 toca o sample como foi gravado (ou, com a nota original definida, a tônica do estilo).
  ...Array.from({ length: 12 }, (_, i) => ({ k: `smp${i + 1}`, n: `Sampler ${i + 1}`, g: 'smp', low: 250, mel: 'nota', base: 24, hold: true, smp: true })),
];

const BY = Object.fromEntries(ROWS.map(r => [r.k, r]));
export const rowOf = k => BY[k];

// Instrumentos de pacote: cada som de um pacote importado vira um instrumento (audio/packs.js põe e tira).
// Ficam fora de ROWS de propósito: um pacote pode ter centenas de sons, e o que percorre ROWS (canais, músicas
// novas, a prateleira fixa) não precisa carregar todos. A música só ganha os passos deles quando vão para a mesa.
// Campos a mais: pack (id do pacote), file (índice do arquivo), cat (categoria), blob (o arquivo), send (reverb).
export const PACK_ROWS = [];
export function putRows(list) {
  for (const r of list) {
    const i = PACK_ROWS.findIndex(x => x.k === r.k);
    if (i >= 0) PACK_ROWS[i] = r; else PACK_ROWS.push(r);
    BY[r.k] = r;
  }
}
export function dropRows(keys) {
  const out = new Set(keys);
  for (let i = PACK_ROWS.length - 1; i >= 0; i--) if (out.has(PACK_ROWS[i].k)) PACK_ROWS.splice(i, 1);
  keys.forEach(k => delete BY[k]);
}
export const isMel = k => !!BY[k].mel;

export const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const noteName = midi => NOTES[midi % 12] + (Math.floor(midi / 12) - 1);
export const midiOf = (k, s, semis) => (s.root || 29) + (BY[k].base || 0) + semis;
// Instrumentos de nota que podem trocar o som original por um feito à mão (o painel "Montar o som", audio/mysynth.js).
// Os de synth (syn) já são feitos à mão; os Samplers e os sons de arquivo ficam com o próprio áudio.
export const HAND_KEYS = ROWS.filter(r => r.g === 'mel' && r.mel && !r.syn && !r.mine).map(r => r.k);
export const NOTE_MIN = -12, NOTE_MAX = 24; // alcance das notas na grade, em semitons
// Nota mais grave de cada linha. Os baixos descem até o C1 (até duas oitavas abaixo do tom), senão, nos estilos
// em tom alto (Lá, Fá#), não teriam o F1 e o G1. Os outros ficam em uma oitava abaixo do tom.
export const noteMin = (k, s) => (BY[k]?.role === 'baixo' ? Math.min(NOTE_MIN, Math.max(-24, 24 - ((s.root || 29) + (BY[k].base || 0)))) : NOTE_MIN);
// Nota mais aguda. Os que não são baixo sobem até o C6 (até quatro oitavas acima do tom): a Guitarra, que começa
// na oitava 2, só chegava ao F4 e não tinha as notas de uma melodia em C5 e D5.
export const noteMax = (k, s) => (BY[k]?.role === 'baixo' ? NOTE_MAX : Math.max(NOTE_MAX, Math.min(48, 84 - ((s.root || 29) + (BY[k]?.base || 0)))));
