export default {
  id: 'darksynth', nome: 'Darksynth', origem: 'França, anos 2010', faixa: '100–130',
  bank: 'lm2', bpm: 112, steps: 32, swing: 0, kp: 48, kd: 0.5, lp: 20000, root: 28,
  chords: [
    { n: 'Em7', m: [40, 55, 59, 62] },
    { n: 'Cmaj7', m: [48, 55, 59, 64] },
    { n: 'Am7', m: [45, 55, 60, 64] },
    { n: 'B7', m: [47, 54, 57, 63] },
  ],
  auto: { synthpad: 'hold' },
  piano: 'sinos', // timbre do piano (js/audio/keys.js)
  capa: 'prisma', cores: { deep: '#12060f', a: '#ff2a6d', b: '#05d9e8', paper: '#d1f7ff' },
  desc: 'O synthwave escuro das trilhas neon de jogos e filmes que imitam os anos 80: bateria eletrônica da época, synth baixo pulsando em semicolcheias e acordes frios por baixo de um lead largo.',
  rep: ['O synth baixo pula de oitava em todas as semicolcheias', 'Bateria eletrônica dos anos 80 (kit LM-2), com caixa forte no 2 e no 4', 'Acordes Em7, Cmaj7, Am7 e B7: menor e tenso'],
  p: {
    kick:      'x...x...x...x...x...x...x...x...',
    snare:     '....x.......x.......x.......x...',
    ch:        'x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.',
    synthbass: 'amamamamiuiuiuiufrfrfrfrhthththt',
    synthpad:  'a.......b.......c.......d.......',
    supersaw:  'h.......k...m...p.......o.m.l...',
    crash:     'x...............................',
  },
};
