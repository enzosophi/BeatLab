export default {
  id: 'funk', nome: 'Funk carioca', origem: 'Rio de Janeiro, anos 90', faixa: '≈130 (150 nos anos 2010)',
  bpm: 130, swing: 0, kp: 50, kd: 0.7, lp: 20000,
  piano: 'stab', // timbre do piano (js/audio/keys.js)
  capa: 'sol', cores: { deep: '#0c5a3b', a: '#ffd60a', b: '#ffa0c8', paper: '#e6f5d8' },
  desc: 'Os bailes do Rio começaram tocando Miami bass, que já era feito com a 808. Daí veio uma batida própria, apoiada num bumbo sincopado em 3+3+2 e em percussões que conversam com a voz.',
  rep: ['Bumbo no padrão 3+3+2', 'Palmas e percussão preenchendo os contratempos', 'Quase sem chimbal: o groove está no grave'],
  p: {
    kick:  'x..x..x.x..x..x.',
    snare: '....x.......x...',
    clap:  '....x..x....x..x',
    cow:   '..x..x....x..x..',
  },
};
