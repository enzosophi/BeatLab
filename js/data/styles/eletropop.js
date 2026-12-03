export default {
  id: 'eletropop', nome: 'Eletro-pop', origem: 'Londres e Estocolmo, anos 2000', faixa: '118–128',
  bank: 'house', bpm: 122, steps: 32, swing: 0, kp: 50, kd: 0.42, lp: 20000, bd: 0.22, root: 33,
  chords: [
    { n: 'Am7', m: [45, 55, 60, 64] },
    { n: 'Fmaj7', m: [41, 57, 60, 64] },
    { n: 'Cadd9', m: [48, 55, 62, 64] },
    { n: 'Gadd9', m: [43, 57, 59, 62] },
  ],
  auto: { synthpad: 'hold' }, // o pad fica sustentado e o Sidechain faz ele bombear
  piano: 'house', // timbre do piano (js/audio/keys.js)
  capa: 'neon', cores: { deep: '#1d1450', a: '#ff5fa8', b: '#46dcff', paper: '#fff0fa' },
  desc: 'O four on the floor do house com cara de rádio: bumbo reto, palmas no 2 e no 4 e um synth pad largo que "bombeia" porque o sidechain abaixa o volume dele a cada bumbo. A virada é um snare roll que acelera até o ruído branco do começo.',
  rep: ['O pad "respirando" a cada bumbo: é o sidechain', 'Baixo curto no contratempo, seguindo os acordes Am7, Fmaj7, Cadd9 e Gadd9', 'No último tempo, o snare roll acelera e estoura no ruído branco do 1'],
  p: {
    kick:      'x...x...x...x...x...x...x...x...',
    clap:      '....x.......x.......x.......x...',
    ch:        'o.o.o.o.o.o.o.o.o.o.o.o.o.o.o.o.',
    oh:        '..x...x...x...x...x...x...x.....',
    bass:      '..a...a...i...i...d...d...k...k.',
    synthpad:  'a.......b.......c.......d.......',
    snareroll: '............................x...',
    whitenoise:'x...............................',
    sidechain: 'x...x...x...x...x...x...x...x...',
  },
};
