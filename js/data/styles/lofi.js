export default {
  id: 'lofi', nome: 'Lo-fi', origem: 'Internet, anos 2010', faixa: '70–90',
  bank: 'lofi', bpm: 78, swing: 24, kp: 54, kd: 0.4, st: 1200, lp: 4200, hv: 0.7, lag: { snare: 0.018 },
  chords: [
    { n: 'Fmaj7', m: [41, 57, 60, 64] },
    { n: 'Em7', m: [40, 55, 59, 62] },
    { n: 'Dm9', m: [50, 53, 57, 60, 64] },
    { n: 'Cmaj9', m: [48, 52, 55, 59, 62] },
  ],
  piano: 'fita', // timbre do piano (js/audio/keys.js)
  capa: 'morros', cores: { deep: '#4b3868', a: '#f6a9b8', b: '#f2d48a', paper: '#f3e4f0' },
  desc: 'Um boom bap mais lento e abafado, feito para tocar ao fundo enquanto se estuda. O filtro corta os agudos como fita ou vinil gasto, e a caixa entra um pouco atrasada.',
  rep: ['Filtro passa-baixa abafando o conjunto', 'Swing e caixa atrasada: a bateria "preguiçosa"', 'Chimbal baixinho e caixa macia'],
  p: {
    kick:  'x.....o.x.x.....',
    snare: '....x..o....x...',
    ch:    'x.o.x.o.x.o.x.oo',
    upright: 'a.....a.l.....l.j.....j.',
    keys:  'a.......b.......c.......',
    crackle: 'x...',
  },
};
