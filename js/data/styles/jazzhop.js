export default {
  id: 'jazzhop', nome: 'Jazz hip-hop', origem: 'Japão e EUA, anos 90 e 2000', faixa: '85–98',
  bank: 'jazz', root: 26, bpm: 92, swing: 20, kp: 54, kd: 0.35, st: 1500, lp: 14000, hv: 0.9, lag: { snare: 0.012 },
  chords: [
    { n: 'Dm9', m: [50, 53, 57, 60, 64] },
    { n: 'G13', m: [43, 53, 57, 59, 64] },
    { n: 'Cmaj9', m: [48, 52, 55, 59, 62] },
    { n: 'Am9', m: [45, 55, 59, 60, 64] },
  ],
  piano: 'rhodes', // timbre do piano (js/audio/keys.js)
  capa: 'acordes', cores: { deep: '#0c4a52', a: '#f7bd5e', b: '#ff8f73', paper: '#dff0ea' },
  desc: 'A linhagem de produtores como Nujabes: bateria de jazz tocada por gente, com caixa firme, bumbo redondo e notas-fantasma que fazem a batida respirar. É limpa e calorosa, menos abafada que o lo-fi.',
  rep: ['Notas-fantasma: batidas fraquinhas da caixa entre as fortes', 'Caixa um tico atrasada, o "laid back"', 'Acordes de piano elétrico com nonas e trezenas, entrando antes do tempo'],
  p: {
    kick:  'x......x.ox.....',
    snare: '....x..o.o..x..o',
    ch:    'x.o.x.o.x.o.x.o.',
    oh:    '...............o',
    upright: 'a..h..a.f..f..f.k..f..k.',
    keys:  'a......b..b.....c.......',
    crackle: 'x...',
  },
};
