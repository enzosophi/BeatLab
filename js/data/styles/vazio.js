// Em branco: o disco para começar do zero. Nenhum passo vem aceso; os instrumentos básicos já ficam na mesa,
// esperando, e o resto vem da prateleira. É o primeiro da lista: o site abre nele, e o › leva aos estilos prontos.
export default {
  id: 'vazio', nome: 'Em branco', origem: 'Comece do zero', faixa: 'o que você quiser',
  bpm: 120, steps: 16, swing: 0, kp: 50, kd: 0.5, lp: 20000,
  capa: 'branco', cores: { deep: '#23262d', a: '#ffd35c', b: '#7ad9c1', paper: '#f3f0e8' },
  desc: 'Uma mesa limpa, sem batida pronta. O bumbo, a caixa, as palmas, os chimbais, o baixo e o piano já estão na mesa com todos os passos apagados: clique nos passos para acender, traga mais sons da prateleira e escolha o andamento.',
  rep: ['A capa começa com 16 quadros vazios e vai se pintando a cada passo que você acende', 'Comece pelo bumbo e pela caixa; o resto vem depois', 'Troque o kit no visor SONS para mudar o timbre da bateria inteira'],
  // quem começa na mesa (sem passos): os outros estilos tiram isso dos próprios padrões
  mesa: ['kick', 'snare', 'clap', 'ch', 'oh', 'bass', 'keys'],
  // textos da aba ★ da prateleira (os outros estilos usam "Para <estilo>" e "Já vêm no <estilo>")
  prat: { tab: 'Para começar', own: 'Já estão na mesa', hint: 'A mesa começa com o básico e nenhum passo aceso: acenda os passos e traga daqui o que quiser. Passe o mouse num bloco para saber o que ele faz.' },
  p: {},
};
