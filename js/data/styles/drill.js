export default {
  id: 'drill', nome: 'Drill', origem: 'Chicago, depois Londres', faixa: '138–145',
  steps: 32, bpm: 142, swing: 0, kp: 52, kd: 0.25, bd: 1, glide: true, root: 30, lp: 20000,
  piano: 'sinos', // timbre do piano (js/audio/keys.js)
  capa: 'cortes', cores: { deep: '#2c3748', a: '#9ed4ff', b: '#ff7d70', paper: '#dfe8f0' },
  desc: 'Nasceu em Chicago e ganhou a forma mais conhecida no UK drill de Londres. Mantém o andamento em meio-tempo do trap, mas com caixas deslocadas, chimbal em grupos de três e 808 deslizando entre notas.',
  rep: ['Chimbal em grupos de três que atravessam o compasso', 'Caixa no tempo 3 e outra deslocada no fim', '808 com glide marcando a melodia'],
  p: {
    kick:  'x.........x.....',
    snare: '........x.....x.',
    ch:    'x..x..x.x..x..x.',
    bass:  'x.....h...f...d.',
  },
};
