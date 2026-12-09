// Timbres: o mesmo instrumento com outro som, como os timbres do Piano el. (Piano house, Sinos, Stab…). Em vez de
// virar um instrumento novo na prateleira, a pessoa escolhe no canal do instrumento, no Mixer. A escolha fica no
// estilo (como o kit de cada instrumento) e vai junto no projeto salvo. As vozes estão em js/audio/voices-mel.js e
// js/audio/voices.js (TIMBRE_VOICES). Os nomes dizem o aparelho clássico que inspirou o som; tudo é sintetizado aqui.
export const TIMBRES = {
  snare: [{ id: '909', n: 'Caixa TR-909' }],
  clap: [{ id: '909', n: 'Palmas TR-909' }],
  synthbass: [{ id: 'm1', n: 'Organ bass M1' }],
  synthpad: [{ id: 'juno', n: 'Pad Juno' }],
  lead: [{ id: 'juno', n: 'Lead Juno' }],
  eguitar: [{ id: 'jazz', n: 'Jazz guitar JV-1080' }],
};
export const hasTimbre = (k, id) => !!TIMBRES[k]?.some(t => t.id === id);
