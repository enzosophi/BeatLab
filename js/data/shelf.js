// Abas da prateleira de instrumentos. Em vez de uma lista só de "graves e melodias", os instrumentos de nota
// ficam separados pelo papel que fazem na música (baixo, acordes, melodia), que é como um músico pensa e o que
// um iniciante precisa saber para escolher. Cada aba tem uma frase que explica para que ela serve.
import { ROWS } from './rows.js';

export const SHELF = [
  { id: 'bat', n: 'Bateria', d: 'A base do ritmo: o bumbo marca o chão, a caixa e as palmas respondem e o chimbal dá a velocidade.',
    has: r => r.g === 'bat' },
  { id: 'perc', n: 'Percussão', d: 'Tambores de mão, sinos e chocalhos que enfeitam a batida por cima da bateria.',
    has: r => r.g === 'perc' },
  { id: 'baixo', n: 'Baixos', d: 'Uma nota por vez, na região grave: seguram a música por baixo, junto com o bumbo. Use um por vez.',
    has: r => r.role === 'baixo' },
  { id: 'acorde', n: 'Acordes', d: 'Várias notas juntas que dão o clima (alegre, triste, sombrio). Cada passo escolhe um acorde do estilo.',
    has: r => r.mel === 'acorde' },
  { id: 'melodia', n: 'Melodias', d: 'Uma nota por vez, mais aguda: a parte que dá para cantarolar. Abra o Teclado da linha para escrever as notas. Em Meu synth 1 e 2 você monta o próprio som.',
    has: r => r.mel === 'nota' && r.role !== 'baixo' && !r.smp },
  { id: 'fx', n: 'Efeitos', d: 'Sons de transição e de clima: subidas antes do drop, chiado de vinil, scratch e o Sidechain.',
    has: r => r.g === 'fx' },
  { id: 'smp', n: 'Sampler', d: 'Os seus próprios sons, até 12: ponha um Sampler na mesa (quando ele entra, aparece o próximo), abra o botão Sample e carregue um arquivo de áudio (voz, trecho de música, efeito). Dá para cortar, inverter, repetir em loop e tocar em várias notas.',
    has: r => r.g === 'smp' },
];
export const shelfOf = k => SHELF.find(t => t.has(ROWS.find(r => r.k === k)));

// O que combina com cada estilo além do que ele já traz na mesa (na ordem em que vale a pena experimentar).
export const SUGGEST = {
  vazio: ['rim', 'shaker', 'tom', 'conga', 'synthbass', 'pad', 'lead', 'vox', 'riser'],
  trap: ['oh', 'rim', 'crash', 'flute', 'vibes', 'pad', 'guitar', 'vox', 'riser'],
  drill: ['rim', 'oh', 'clap', 'pad', 'flute', 'keys', 'darkpad', 'vox'],
  boombap: ['oh', 'rim', 'upright', 'keys', 'vibes', 'crackle', 'vox'],
  808: ['rim', 'tom', 'conga', 'clave', 'bass', 'lead', 'vox'],
  funk: ['pand', 'agogo', 'tom', 'ch', 'bass', 'lead', 'vox'],
  reggaeton: ['rim', 'clave', 'conga', 'shaker', 'bass', 'synthpad', 'lead', 'vox'],
  house: ['shaker', 'ride', 'conga', 'synthbass', 'keys', 'pad', 'sidechain', 'vox'],
  eletropop: ['snare', 'lead', 'supersaw', 'synthbass', 'riser', 'whitenoise'],
  lofi: ['rim', 'shaker', 'guitar', 'vibes', 'pad', 'flute'],
  jazzhop: ['ride', 'rim', 'vibes', 'flute', 'guitar', 'pad'],
  hardstyle: ['lead', 'laugh', 'bellshot', 'riser', 'whitenoise', 'vox', 'ch'],
  jumpstyle: ['laugh', 'boing', 'superjump', 'boingeco', 'oh', 'supersaw', 'synthpad', 'riser', 'whitenoise', 'sidechain'],
  darksynth: ['clap', 'synthbass', 'lead', 'sologtr', 'oh', 'riser', 'whitenoise'],
};

// Outros nomes por que as pessoas procuram cada som (inglês, gírias de estúdio, nomes parecidos).
export const ALIAS = {
  kick: 'kick bumbo bombo bass drum tum',
  snare: 'snare caixa ta',
  clap: 'clap palma',
  rim: 'rim rimshot aro side stick',
  ch: 'hihat hi-hat hat chimbal fechado closed tss',
  oh: 'open hat hi-hat aberto chimbal',
  ride: 'ride prato conducao',
  crash: 'crash prato ataque',
  tom: 'tom tambor virada fill',
  cow: 'cowbell sino vaca',
  shaker: 'shaker chocalho ganza',
  conga: 'conga bongo tambor',
  clave: 'clave madeira wood block',
  pand: 'pandeiro tambourine',
  agogo: 'agogo sino samba',
  cuica: 'cuica samba',
  bass: '808 baixo bass sub grave trap',
  upright: 'contrabaixo upright acustico jazz double bass',
  synthbass: 'synth bass baixo sintetizador synthwave',
  rollbass: 'rolling bass baixo darksynth techno',
  rbass: 'reverse bass baixo reverso hardstyle kick',
  keys: 'piano eletrico rhodes teclado keys epiano',
  organ: 'orgao organ house',
  pad: 'cordas strings violino orquestra pad',
  synthpad: 'synth pad teclado sintetizador cama',
  darkpad: 'pad sombrio brass metais anos 80 synthwave',
  guitar: 'violao guitar acustico corda',
  eguitar: 'guitarra eletrica distorcida rock power chord',
  sologtr: 'guitarra solo lead guitar rock bend slide vibrato',
  vibes: 'vibrafone vibraphone sino bell marimba xilofone',
  flute: 'flauta flute sopro',
  lead: 'sintetizador synth lead teclado melodia',
  supersaw: 'supersaw trance hardstyle lead',
  hypnolead: 'lead hipnotico pluck arpejo darksynth',
  scratch: 'scratch dj disco vinil',
  vox: 'voz vocal vox ei grito chant',
  laugh: 'risada laugh gargalhada ha ha haha jumpstyle hardstyle vocal fx',
  boing: 'boing mola spring pulo jump efeito engracado vocal fx',
  boingeco: 'boing eco delay delayed mola pulo jump vocal fx',
  superjump: 'superjump super jump pulo grito jumpstyle vocal fx',
  bellshot: 'sino bell shot hardtekk tekk impacto',
  crackle: 'chiado vinil vinyl crackle poeira lofi',
  riser: 'subida riser uplifter build up drop',
  snareroll: 'snare roll caixa rufo build up drop',
  whitenoise: 'ruido branco white noise sweep impacto',
  syn1: 'meu synth sintetizador editavel criar som unison glide portamento filtro oscilador preset acid supersaw',
  syn2: 'meu synth sintetizador editavel criar som unison glide portamento filtro oscilador preset baixo acid',
  sidechain: 'sidechain bombear pump compressao ducking',
};
ROWS.filter(r => r.smp).forEach(r => { ALIAS[r.k] = 'sampler sample amostra upload arquivo audio meu som chop loop voz gravada mp3 wav'; });

