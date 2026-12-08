export default {
  id: 'hardtekk', nome: 'Hardtekk', origem: 'Alemanha, anos 2010', faixa: '110–180',
  bank: 'synth', bpm: 111, steps: 16, swing: 0, kp: 73.4, kd: 0.34, ks: 5, kc: 0.6, kx: 6, lp: 20000, root: 26, // root 26 = D1
  sc: { tekkbass: { on: true, src: 'kick', depth: 0.75, rel: 0.12 } }, // o baixo abaixa a cada bumbo (o "bombear")
  capa: 'barras', cores: { deep: '#120d1f', a: '#ff2e88', b: '#3df2ff', paper: '#f1eaff' },
  desc: 'Bumbo reto distorcido em todos os tempos e um baixo pesado e rasgado no contratempo, que abaixa a cada batida. Saiu das festas de hard techno da Alemanha, mais cru e mais repetitivo.',
  rep: ['O baixo toca D1 nos passos 3-4, 7-8, 11-12 e 15-16, sempre entre um bumbo e outro', 'Cada nota do baixo dura dois passos e para antes do bumbo', 'O sidechain abaixa o baixo a cada batida e ele volta logo depois'],
  p: {
    kick:     'x...x...x...x...',
    tekkbass: '..x-..x-..x-..x-', // '-' = a nota de antes continua
    clap:     '....x.......x...',
    ch:       'x.x.x.x.x.x.x.x.',
  },
};
