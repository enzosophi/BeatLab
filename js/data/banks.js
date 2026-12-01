// Bancos de sons. O primeiro é o sintetizado (sem arquivos); os outros são samples da web.
// Para criar um banco: copie um item e aponte cada linha para um arquivo, sem extensão
// (precisa existir em .ogg e .m4a). Linhas que faltarem em `f` continuam sintetizadas.
// O 808 baixo é sempre sintetizado, porque precisa de afinação e glide.
// Atenção: as maiúsculas no caminho importam ('TR-808', não 'tr-808').
// `bases`: o mesmo material em servidores diferentes, tentados em ordem (redes e extensões podem bloquear algum).
const HOSTS = [
  'https://smpldsnds.github.io/drum-machines/',
  'https://cdn.jsdelivr.net/gh/smpldsnds/drum-machines@main/',
  'https://raw.githubusercontent.com/smpldsnds/drum-machines/main/',
];
const mirrors = dir => HOSTS.map(h => h + dir);

export const BANKS = [
  { id: 'synth', nome: 'Sintetizado' },
  {
    id: 'tr808', nome: 'TR-808', bases: mirrors('TR-808/'),
    f: { kick: 'kick/bd5050', snare: 'snare/sd5050', clap: 'clap/cp', ch: 'hihat-close/ch', oh: 'hihat-open/oh50', cow: 'cowbell/cb' },
  },
  {
    id: 'lm2', nome: 'LM-2', bases: mirrors('LM-2/'),
    f: { kick: 'kick', snare: 'snare-m', clap: 'clap', ch: 'hhclosed', oh: 'hhopen', cow: 'cowbell' },
  },
  {
    id: 'rz1', nome: 'Casio RZ-1', bases: mirrors('Casio-RZ1/'),
    f: { kick: 'kick', snare: 'snare', clap: 'clap', ch: 'hihat-closed', oh: 'hihat-open', cow: 'cowbell' },
  },
];
