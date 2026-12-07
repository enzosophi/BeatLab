// Discos e pôsteres do café (o gerenciador de capas fica em js/cafe/capas.js). Cada item tem:
//   id                 nome único (sem espaço)
//   tituloPreset       nome que aparece no café
//   artistaReferencia  estilo, cena ou artista que serviu de referência (só referência, sem afiliação)
//   urlTextura         imagem da capa; null = capa original desenhada na hora pelo próprio Beat Lab
//   tipo               'vinil' (caixinha de disco) ou 'poster' (quadro na parede)
//   bpmPreset          andamento sugerido (o cartão do café tem um botão para usar)
//   notasDestaque      o que ouvir nesse clima
// No site publicado todas as capas são desenhadas na hora. No seu computador, img/capas/capas.json (que não vai para
// o Git) troca qualquer item pelo mesmo id ou acrescenta itens com imagens suas; veja img/capas/LEIA.md.
export const CAPAS = [
  { id: 'chuva-de-domingo', tituloPreset: 'Chuva de Domingo', artistaReferencia: 'Jazz hop japonês dos anos 2000', urlTextura: null, tipo: 'poster', bpmPreset: 86, notasDestaque: 'Piano com sétimas, chimbal suingado e chiado de vinil' },
  { id: 'luz-de-poste', tituloPreset: 'Luz de Poste', artistaReferencia: 'Lo-fi de quarto dos anos 2010', urlTextura: null, tipo: 'poster', bpmPreset: 75, notasDestaque: 'Rhodes abafado, bumbo macio e fita gasta' },
  { id: 'esquina-89', tituloPreset: 'Esquina 89', artistaReferencia: 'Boom bap da Costa Leste', urlTextura: null, tipo: 'poster', bpmPreset: 92, notasDestaque: 'Caixa seca, soul picotado e baixo redondo' },
  { id: 'cafe-frio', tituloPreset: 'Café Frio', artistaReferencia: 'Beat de MPC com swing atrasado', urlTextura: null, tipo: 'poster', bpmPreset: 88, notasDestaque: 'Bumbo fora da grade e caixa arrastada' },
  { id: 'trem-das-seis', tituloPreset: 'Trem das Seis', artistaReferencia: 'Trip-hop de Bristol', urlTextura: null, tipo: 'poster', bpmPreset: 80, notasDestaque: 'Baixo grave, cordas e batida lenta' },
  { id: 'fita-azul', tituloPreset: 'Fita Azul', artistaReferencia: 'Lo-fi com guitarra limpa', urlTextura: null, tipo: 'vinil', bpmPreset: 82, notasDestaque: 'Guitarra com chorus e chimbal leve' },
  { id: 'telhado-molhado', tituloPreset: 'Telhado Molhado', artistaReferencia: 'Ambient com batida', urlTextura: null, tipo: 'vinil', bpmPreset: 70, notasDestaque: 'Pads longos e chuva no fundo' },
  { id: 'onibus-noturno', tituloPreset: 'Ônibus Noturno', artistaReferencia: 'Boom bap jazzístico', urlTextura: null, tipo: 'vinil', bpmPreset: 90, notasDestaque: 'Contrabaixo, vibrafone e caixa com aro' },
  { id: 'varanda', tituloPreset: 'Varanda', artistaReferencia: 'Bossa com batida de hip hop', urlTextura: null, tipo: 'vinil', bpmPreset: 78, notasDestaque: 'Violão de nylon e pandeiro no contratempo' },
  { id: 'domingo-lento', tituloPreset: 'Domingo Lento', artistaReferencia: 'Soul dos anos 70 sampleado', urlTextura: null, tipo: 'vinil', bpmPreset: 72, notasDestaque: 'Metais curtos e órgão' },
  { id: 'grao-fino', tituloPreset: 'Grão Fino', artistaReferencia: 'Beat tape de cassete', urlTextura: null, tipo: 'vinil', bpmPreset: 84, notasDestaque: 'Saturação de fita e bumbo abafado' },
];
