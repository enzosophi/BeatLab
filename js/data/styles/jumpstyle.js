export default {
  id: 'jumpstyle', nome: 'Jumpstyle', origem: 'Bélgica e Holanda, anos 2000', faixa: '140–150',
  bank: 'jump2000', bpm: 145, steps: 32, swing: 0, kp: 52, kd: 0.38, ks: 6, kc: 0.6, kx: 6, lp: 20000, root: 29,
  chords: [
    { n: 'Fm', m: [41, 56, 60] },
    { n: 'C#', m: [49, 53, 56] },
    { n: 'D#', m: [51, 55, 58] },
    { n: 'Cm', m: [48, 55, 63] },
  ],
  piano: 'stab', // timbre do piano (js/audio/keys.js)
  capa: 'saltos', cores: { deep: '#0c2340', a: '#3dffa2', b: '#8fd3ff', paper: '#eafff5' },
  desc: 'Feito para a dança de mesmo nome: bumbo em todo tempo, baixo no contratempo e lead curto.',
  rep: ['Bumbo-baixo-bumbo-baixo: o "tum-pá" que marca o pulo', 'Palmas no 2 e no 4, chimbal no contratempo', 'O lead repete uma frase curta em semicolcheias'],
  p: {
    kick:   'x...x...x...x...x...x...x...x...',
    clap:   '....x.......x.......x.......x...',
    ch:     'o.x.o.x.o.x.o.x.o.x.o.x.o.x.o.x.',
    rbass:  '..a...a...i...i...k...k...h...h.',
    lead:   'm.m.h.m.k.h.f.h.m.m.h.m.p.m.k.h.',
    crash:  'x...............................',
  },
};
