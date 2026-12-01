// Bancos de sons. O primeiro é o sintetizado (sem arquivos); os outros são samples da web.
// Para criar um banco: copie um item e aponte cada linha para um arquivo, sem extensão
// (precisa existir em .ogg e .m4a). Linhas que faltarem em `f` continuam sintetizadas.
// O 808 baixo é sempre sintetizado, porque precisa de afinação e glide.
// Atenção: as maiúsculas no caminho importam ('TR-808', não 'tr-808').
const BASE = 'https://smpldsnds.github.io/drum-machines/';

export const BANKS = [
  { id: 'synth', nome: 'Sintetizado' },
  {
    id: 'tr808', nome: 'TR-808', base: BASE + 'TR-808/',
    f: { kick: 'kick/bd5050', snare: 'snare/sd5050', clap: 'clap/cp', ch: 'hihat-close/ch', oh: 'hihat-open/oh50', cow: 'cowbell/cb' },
  },
  {
    id: 'lm2', nome: 'LM-2', base: BASE + 'LM-2/',
    f: { kick: 'kick', snare: 'snare-m', clap: 'clap', ch: 'hhclosed', oh: 'hhopen', cow: 'cowbell' },
  },
  {
    id: 'rz1', nome: 'Casio RZ-1', base: BASE + 'Casio-RZ1/',
    f: { kick: 'kick', snare: 'snare', clap: 'clap', ch: 'hihat-closed', oh: 'hihat-open', cow: 'cowbell' },
  },
];
