export default {
  id: 'hardstyle', nome: 'Hardstyle', origem: 'Holanda, anos 2000', faixa: '145–160',
  bank: 'hardraw', bpm: 150, steps: 32, swing: 0, kp: 55, kd: 0.5, ks: 7, kc: 0.7, kx: 9, lp: 20000, root: 33,
  chords: [
    { n: 'Am7', m: [45, 55, 60, 64] },
    { n: 'Fadd9', m: [41, 55, 57, 60] },
    { n: 'Dm7', m: [50, 53, 57, 60] },
    { n: 'E7', m: [40, 56, 59, 62] },
  ],
  auto: { synthpad: 'hold' },
  piano: 'stab', // timbre do piano (js/audio/keys.js)
  capa: 'raio', cores: { deep: '#16121c', a: '#ff3b3b', b: '#ffd23f', paper: '#f4f1ff' },
  desc: 'Bumbo distorcido que "ruge" afinado, baixo reverso crescendo entre as batidas e um lead de supersaw épico em cima. Nasceu nas festas holandesas misturando techno, trance e hardcore.',
  rep: ['O bumbo saturado: tem nota, não só pancada', 'O baixo reverso sobe entre um bumbo e outro e corta na batida', 'O supersaw canta a melodia sobre os acordes Am7, Fadd9, Dm7 e E7'],
  p: {
    kick:      'x...x...x...x...x...x...x...x...',
    clap:      '....x.......x.......x.......x...',
    oh:        '..x...x...x...x...x...x...x...x.',
    rbass:     '..a...a...i...i...f...f...h...h.',
    synthpad:  'a.......b.......c.......d.......',
    supersaw:  'h.h.l.h.d.d.f.h.f.f.h.f.d...l...',
    sidechain: 'x...x...x...x...x...x...x...x...',
    crash:     'x...............................',
    snareroll: '............................x...',
  },
};
