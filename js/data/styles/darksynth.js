export default {
  id: 'darksynth', nome: 'Darksynth', origem: 'França, anos 2010', faixa: '100–130',
  bank: 'synthwave', bpm: 112, steps: 32, swing: 0, kp: 48, kd: 0.5, lp: 20000, root: 28,
  chords: [
    { n: 'Em7', m: [40, 55, 59, 62] },
    { n: 'Cmaj7', m: [48, 55, 59, 64] },
    { n: 'Am7', m: [45, 55, 60, 64] },
    { n: 'B7', m: [47, 54, 57, 63] },
  ],
  auto: { darkpad: 'hold' },
  piano: 'sinos', // timbre do piano (js/audio/keys.js)
  capa: 'prisma', cores: { deep: '#12060f', a: '#ff2a6d', b: '#05d9e8', paper: '#d1f7ff' },
  desc: 'Synthwave escuro de trilha neon dos anos 80: baixo rolando, metais sombrios e um lead com eco.',
  rep: ['O baixo rolante toca as três semicolcheias depois de cada bumbo', 'O lead hipnótico repete a frase e o eco responde três passos depois', 'O pad sombrio segura Em7, Cmaj7, Am7 e B7 com chorus e reverb'],
  p: {
    kick:      'x...x...x...x...x...x...x...x...',
    snare:     '....x.......x.......x.......x...',
    ch:        'x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.',
    rollbass:  '.aaa.aaa.iii.iii.fff.fff.hhh.hhh',
    darkpad:   'a.......b.......c.......d.......',
    hypnolead: 'm..h..k.m..h..k.m..h..k.m..h..o.',
    crash:     'x...............................',
  },
};
