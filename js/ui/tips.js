// Dicas: um botão no canto da tela abre uma caixinha com categorias (Começar, Passos e notas, Instrumentos, Mixer,
// Efeitos e DJ, Dicas de beat, Atalhos). A caixa não tranca a página: dá para ler e mexer na máquina ao mesmo tempo.
// Fecha no ×, no botão de novo ou no Esc. A última categoria aberta fica guardada.
import { SHELF } from '../data/shelf.js';

const $ = id => document.getElementById(id);
const SEEN = 'beatlab.tipsSeen', LAST = 'beatlab.tipsCat';
const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };

// Cada dica: [título curto, explicação]. <kbd> e <b> podem entrar no texto.
const CATS = [
  { id: 'start', n: 'Começar', tips: [
    ['Escolha um disco', 'Cada capa lá em cima é um estilo, com a batida pronta. O desenho da capa é a própria batida e muda junto com ela.'],
    ['Aperte Play', 'O botão redondo (ou a barra de espaço) toca e para. Use fones ou caixa: o grave do 808 some no alto-falante do notebook.'],
    ['Mexa nos passos', 'Clique num passo: forte, depois fraco (a cor fica apagada), depois desligado. A música muda na hora, sem parar.'],
    ['Traga mais sons', 'Na prateleira de Instrumentos, arraste um bloco para a mesa (ou clique nele para pôr no fim). A primeira aba (★) mostra o que combina com o estilo.'],
    ['Monte a música', 'Em Partes, duplique a parte para fazer variações (Drop, Build-up…) e ponha os blocos em ordem na linha do tempo. Com Tocar o arranjo, o Play segue essa ordem.'],
    ['Guarde o que fez', 'Em Salvar / Exportar, baixe a música em WAV ou MP3, ou salve o projeto em .json para abrir depois, com os samples junto.'],
  ] },
  { id: 'steps', n: 'Passos e notas', tips: [
    ['Notas e acordes', 'Nessas linhas o clique só põe e apaga. Para escolher a nota, abra o teclado (ícone de piano ao lado do nome), escolha o passo e toque a tecla. Clicar na tecla acesa apaga.'],
    ['Apagar rápido', 'Com um passo selecionado, <kbd>Delete</kbd> apaga.'],
    ['Som que segue sozinho', 'Ao lado de Grave, troque Normal por Contínuo (a nota segue até o próximo passo aceso) ou por uma repetição, como A cada 2.'],
    ['Rolls', 'No bumbo, no chimbal e no shaker, a batida pode repicar dentro do passo (×2, ×3 e ×4), como no trap e no hardstyle. Clique com o botão direito no passo (no celular, segure o dedo) e escolha; atalhos: Shift+clique passa pelos rolls e, com o passo selecionado, as teclas 1 a 4.'],
    ['Notas no bumbo', 'O bumbo (e o tom, a conga, a caixa...) pode tocar uma nota diferente em cada passo, para fazer a melodia do kick do hardstyle. Selecione um passo aceso e use as setas ↑ e ↓, ou abra o menu do passo com o botão direito. O nome da nota aparece no passo.'],
    ['Grave', 'Abre uma barrinha por passo: arraste por cima para mudar o grave só naquele trecho.'],
    ['Hz', 'Muda a afinação e o BPM só daquele instrumento, e também o Hz de cada passo.'],
    ['Intro', 'Escolha quantos passos do começo tocam uma vez só: depois a música repete do passo seguinte em diante, até o próximo Play.'],
    ['Andamento e swing', 'O andamento é a velocidade (BPM); toque no Tap no ritmo para ele acertar sozinho. O swing atrasa os contratempos e deixa a batida mais solta.'],
  ] },
  { id: 'inst', n: 'Instrumentos', tips: () => [
    ...SHELF.filter(s => s.d).map(s => [s.n, s.d]),
    ['Meu synth 1 e 2', 'Em Melodias: clique no ícone de knob ao lado do nome, escolha um preset e mude ondas, unison (vozes desafinadas e abertas), glide, filtro e o envelope ADSR.'],
    ['ADSR', 'Ataque, Decaimento, Sustentação e Soltura: como o volume nasce, cai, fica e some em cada nota. O Sampler também tem.'],
    ['Sampler', 'Ponha um na mesa, clique no ícone de onda e carregue um áudio (o arquivo não sai do seu computador). Escolha o trecho, One-shot ou Loop, ao contrário e o tom.'],
    ['Kits', 'No visor SONS, troque o kit da bateria inteira (TR-808, Jazz ao vivo, Lo-fi macio…). No Mixer dá para trocar o kit de um instrumento só e misturar kits.'],
  ] },
  { id: 'mix', n: 'Mixer', tips: [
    ['Volume, M e S', 'Abaixe cada instrumento, silencie (M) ou ouça só alguns (S, solo). A barrinha mostra o volume tocando e fica vermelha se estourar.'],
    ['Pan', 'Manda o instrumento mais para a esquerda ou para a direita. Abrir os enfeites para os lados deixa o meio livre para bumbo, baixo e voz.'],
    ['EQ', 'HP tira o grave abaixo da frequência, LP tira o agudo acima; a curva mostra o que sobra. Duplo clique desliga.'],
    ['Compressor', 'Na seção Dinâmica de cada faixa: segura os picos e deixa o som mais firme e por igual.'],
    ['Sidechain', 'O canal abaixa a cada batida do gatilho (o bumbo, por padrão) e "bombeia". Clássico no house e no EDM, e abre espaço para o bumbo.'],
    ['Textura', 'Saturação (Fita, Soft clip ou Distorção, com Drive, Mix e Saída) esquenta ou suja o som. O Bitcrusher tira bits e amostras: grão de sampler antigo, lo-fi ou videogame.'],
    ['Master', 'A última faixa do Mixer faz o mesmo com a música inteira. Os painéis fecham no ×, no <kbd>Esc</kbd> ou com um clique fora.'],
  ] },
  { id: 'fx', n: 'Efeitos e DJ', tips: [
    ['Reverb e Delay', 'Somam com os outros efeitos. Em Ajustes: o dry/wet de cada um, o tempo do eco (1/4, 1/8, 1/8 pontuado ou 1/16 do andamento), feedback, ping-pong e o pré-delay do reverb.'],
    ['Nightcore, Slowed e Speed up', 'Mudam velocidade e afinação juntas, como um disco girando mais rápido ou mais devagar. Um de cada vez.'],
    ['Slowed + Reverb', 'Liga de uma vez o Slowed e um reverb de salão longo e presente. Clique de novo para voltar ao que estava.'],
    ['Filtro DJ', 'Para a esquerda abafa (tira o agudo), para a direita tira o grave. No meio fica desligado.'],
    ['Repeat e Tape stop', 'Um clique no Repeat liga e outro desliga: o último pedaço da batida (1/4 a 1/32) fica repetindo e os pads continuam tocando por cima. Segurando, ele vale só enquanto segura. Segure Tape stop para a música desacelerar até parar, como um toca-discos desligado.'],
    ['Pads', 'O Modo DJ mostra 8 pads que tocam instrumentos pelas teclas <kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> <kbd>R</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> <kbd>F</kbd>. Troque o som na lista de cada pad e a tecla em Mapear teclas.'],
  ] },
  { id: 'beat', n: 'Dicas de beat', tips: [
    ['Comece pelo chão', 'Bumbo e caixa (ou palmas) primeiro. Se a batida já anda só com os dois, o resto vira enfeite.'],
    ['Força varia, a batida respira', 'Alterne passos fortes e fracos no chimbal. Tudo forte soa como máquina; com variação, soa como alguém tocando.'],
    ['Menos é mais', 'Deixe passos vazios. O silêncio entre as batidas é o que dá balanço.'],
    ['Um baixo por vez', 'Dois baixos brigam pelo grave. Se o baixo e o bumbo embolam, use o Sidechain no baixo ou tire o grave dos outros instrumentos com o HP do EQ.'],
    ['Swing', 'Hip-hop, boom bap e lo-fi gostam de swing (em torno de 55 a 65%). House e hardstyle ficam melhores retos.'],
    ['Respeite o andamento do estilo', 'Abrir a capa mostra o BPM típico do estilo. Fora dele o estilo vira outra coisa (às vezes isso é bom).'],
    ['Crie tensão antes do drop', 'Na parte de Build-up, tire o bumbo, ponha uma subida dos Efeitos e deixe o último passo vazio antes do drop entrar.'],
    ['Varie a cada 4 ou 8 compassos', 'Duplique a parte e mude só um detalhe (uma virada, um acorde, um prato). O ouvido percebe e a música não cansa.'],
    ['Olhe o vermelho', 'Se o medidor do Master fica vermelho, abaixe os instrumentos mais altos em vez de subir o resto.'],
  ] },
  { id: 'keys', n: 'Atalhos', tips: [
    ['<kbd>Espaço</kbd>', 'Toca e para.'],
    ['<kbd>Delete</kbd>', 'Apaga o passo ou a nota selecionada.'],
    ['<kbd>←</kbd> <kbd>→</kbd>', 'No teclado de notas, anda entre os passos.'],
    ['<kbd>Esc</kbd>', 'Fecha painéis, o teclado e estas dicas.'],
    ['<kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> <kbd>R</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> <kbd>F</kbd>', 'Pads do Modo DJ.'],
    ['<kbd>J</kbd> e <kbd>K</kbd>', 'J liga e desliga o Repeat (segurando, só enquanto segura); segure K para o Tape stop.'],
    ['No café', '<kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> ou setas andam, <kbd>Shift</kbd> corre e <kbd>C</kbd> troca a câmera.'],
  ] },
];

let cat = CATS.some(c => c.id === store(LAST)) ? store(LAST) : 'start';

function render() {
  const c = CATS.find(x => x.id === cat), tips = typeof c.tips === 'function' ? c.tips() : c.tips;
  $('tipsTabs').querySelectorAll('[role=tab]').forEach(t => {
    const on = t.dataset.cat === cat;
    t.setAttribute('aria-selected', on);
    t.tabIndex = on ? 0 : -1;
  });
  const body = $('tipsBody');
  body.setAttribute('aria-labelledby', 'tipsTab-' + cat);
  body.innerHTML = `<ul>${tips.map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join('')}</ul>`;
  body.scrollTop = 0;
}

function setOpen(open, focus = true) {
  const box = $('tips'), fab = $('tipsOpen');
  box.hidden = !open;
  fab.setAttribute('aria-expanded', open);
  if (open) {
    fab.classList.remove('new');
    store(SEEN, '1');
    render();
    if (focus) box.querySelector('[aria-selected=true]').focus();
  } else if (focus) fab.focus();
}

export function initTips() {
  const tabs = $('tipsTabs');
  tabs.innerHTML = CATS.map(c => `<button role="tab" class="chip" id="tipsTab-${c.id}" data-cat="${c.id}" aria-controls="tipsBody">${c.n}</button>`).join('');
  if (!store(SEEN)) $('tipsOpen').classList.add('new');
  $('tipsOpen').addEventListener('click', () => setOpen($('tips').hidden));
  $('tipsClose').addEventListener('click', () => setOpen(false));
  tabs.addEventListener('click', e => {
    const t = e.target.closest('[role=tab]');
    if (!t) return;
    cat = t.dataset.cat;
    store(LAST, cat);
    render();
  });
  // Setas, Home e End andam entre as categorias (padrão de abas).
  tabs.addEventListener('keydown', e => {
    const all = [...tabs.querySelectorAll('[role=tab]')], i = all.indexOf(document.activeElement);
    const j = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (j === undefined || i < 0) return;
    e.preventDefault();
    const t = all[(j + all.length) % all.length];
    cat = t.dataset.cat;
    store(LAST, cat);
    render();
    t.focus();
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || $('tips').hidden || document.querySelector('dialog[open]')) return;
    if ($('tips').contains(document.activeElement) || document.activeElement === $('tipsOpen')) { e.stopPropagation(); setOpen(false); }
  }, true);
}
