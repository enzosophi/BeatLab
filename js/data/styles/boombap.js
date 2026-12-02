export default {
  id: 'boombap', nome: 'Boom bap', origem: 'Nova York, anos 90', faixa: '85–95',
  bank: 'boombap', bpm: 90, swing: 18, lag: { snare: 0.006 }, kp: 56, kd: 0.35, st: 1800, lp: 12000,
  piano: 'quente', // timbre do piano (js/audio/keys.js)
  capa: 'boom', cores: { deep: '#4c3a0e', a: '#f5a623', b: '#7fd0c4', paper: '#f7e9c4' },
  desc: 'O som do rap nova-iorquino dos anos 90, montado em samplers. O nome vem do próprio som: "boom" do bumbo seco e "bap" da caixa estalada nos tempos 2 e 4, tudo com swing.',
  rep: ['Swing: os passos pares atrasam e a batida balança', 'Caixa forte e crocante nos tempos 2 e 4', 'Bumbo com uma nota extra antes da segunda caixa'],
  p: {
    kick:  'x.o....x..x.....',
    snare: '....x.......x..o',
    ch:    'x.o.x.o.x.o.x.o.',
    scratch: '.....................x.x',
  },
};
