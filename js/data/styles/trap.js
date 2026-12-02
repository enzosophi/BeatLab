export default {
  id: 'trap', nome: 'Trap', origem: 'Atlanta, anos 2000', faixa: '130–170',
  steps: 32, bpm: 140, swing: 0, kp: 52, kd: 0.25, bd: 1.2, glide: true, root: 29, lp: 20000,
  piano: 'sinos', // timbre do piano (js/audio/keys.js)
  capa: 'barras', cores: { deep: '#3d1766', a: '#c8f04a', b: '#ff8ad4', paper: '#efe3fb' },
  desc: 'Herda o 808, mas o grave vira um baixo afinado e longo. A caixa cai no tempo 3, o que dá a sensação de metade da velocidade, enquanto o chimbal corre em semicolcheias cheias de rolls.',
  rep: ['Rolls de chimbal (dobras e tercinas)', '808 afinado tocando notas, com deslize entre elas', 'Caixa e palmas juntas no tempo 3'],
  p: {
    kick:  'x.....x..x......',
    snare: '........x.......',
    clap:  '........x.......',
    ch:    'x.x.xxx3x.x.x4x2',
    bass:  'x.....x..h....d.',
  },
};
