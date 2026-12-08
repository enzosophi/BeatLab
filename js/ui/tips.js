// Dicas: um botão no canto da tela abre uma caixinha com categorias (Tutorial, Passos e notas, Instrumentos, Mixer,
// Efeitos e DJ, Dicas de beat, Dicas de sons, Onde achar sons, Atalhos). A caixa não tranca a página: dá para ler e mexer na máquina ao mesmo tempo.
// Fecha no ×, no botão de novo ou no Esc. A última categoria aberta fica guardada.
import { SHELF } from '../data/shelf.js';

const $ = id => document.getElementById(id);
const SEEN = 'beatlab.tipsSeen', LAST = 'beatlab.tipsCat';
const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };

// Cada dica: [título curto, explicação]. <kbd> e <b> podem entrar no texto.
const CATS = [
  // Tutorial: a ordem de quem abre o site pela primeira vez. Também aparece numerado no topo da tela Guia.
  { id: 'start', n: 'Tutorial', tips: [
    ['1. Escolha um disco', 'No café, as setas ‹ e › trocam o disco: cada um é um estilo com a batida pronta, e o Play deixa ouvir ali mesmo. O site abre no disco <b>Em branco</b>, sem batida nenhuma, para começar do zero; o › leva aos estilos prontos. Depois, <b>Entrar</b>.'],
    ['2. O painel de cima', 'Fica sempre à vista: Play (ou a barra de espaço), os discos, o andamento (BPM, com Tap), o swing, o volume e o visor SONS, que troca o kit da bateria inteira. Use fones ou caixa: o grave some no alto-falante do notebook.'],
    ['3. As quatro telas', 'Embaixo do painel, as abas <b>Batida</b> (montar a música), <b>Mixer</b> (canais e efeitos), <b>DJ</b> (pads, gravar e loop) e <b>Guia</b> (como ler a grade). A música continua tocando quando você troca de aba.'],
    ['4. Acenda os passos', 'Na Batida, clique num passo: forte, depois fraco (a cor fica apagada), depois desligado. A música muda na hora, sem parar. Cada coluna é uma semicolcheia; 4 colunas fazem um tempo.'],
    ['5. Traga mais sons', 'Na prateleira de Instrumentos, arraste um bloco para a mesa (ou clique nele). A aba ★ mostra o que combina com o estilo, e a busca acha por nome ou apelido (hi-hat, 808, piano…).'],
    ['6. Use os seus sons', 'Em <b>Importar sons</b>, traga um pacote (.zip ou pasta): cada som vira um instrumento numa aba própria, separado por categoria (bumbo, voz, loop…), e dá para renomear. Para um arquivo só, ponha um Sampler na mesa. Nada sai do seu computador.'],
    ['7. Monte a música', 'Em Partes, duplique a parte para fazer variações (Drop, Build-up…) e ponha os blocos em ordem. Com Tocar o arranjo, o Play segue essa ordem.'],
    ['8. Mixe', 'Na aba Mixer, cada instrumento é um canal com volume, pan, solo e mudo. Clique no nome dele para abrir: o canal ocupa a caixa, com EQ, compressor, sidechain, saturação, bitcrusher, delay e convolução, cada um num cartão com interruptor. O X volta para a lista. Em cima ficam os efeitos gerais: reverb, delay, velocidade e Slowed + Reverb.'],
    ['9. Toque ao vivo', 'Na aba DJ, ligue o Modo DJ: pads nas teclas, filtro, Repeat e Tape stop. Dá para gravar o que sai em WAV e fazer loops.'],
    ['10. Guarde', 'Em <b>Salvar / Exportar</b>, baixe a música em WAV ou MP3, ou salve o projeto (.json) para abrir depois, com os samples junto.'],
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
    ['Onde fica', 'Na aba Mixer, embaixo do painel: um canal por instrumento da mesa, e o Master no fim. Os efeitos gerais (reverb, delay, velocidade) ficam em cima dele.'],
    ['Volume, M e S', 'Abaixe cada instrumento, silencie (M) ou ouça só alguns (S, solo). A barrinha mostra o volume tocando e fica vermelha se estourar.'],
    ['Pan', 'Manda o instrumento mais para a esquerda ou para a direita. Abrir os enfeites para os lados deixa o meio livre para bumbo, baixo e voz.'],
    ['EQ', 'HP tira o grave abaixo da frequência, LP tira o agudo acima; a curva mostra o que sobra. Duplo clique desliga.'],
    ['Compressor', 'No canal aberto de cada instrumento: segura os picos e deixa o som mais firme e por igual.'],
    ['Sidechain', 'O canal abaixa a cada batida do gatilho (o bumbo, por padrão) e "bombeia". Clássico no house e no EDM, e abre espaço para o bumbo.'],
    ['Saturação e Bitcrusher', 'Saturação (Fita, Soft clip ou Distorção, com Drive, Mix e Saída) esquenta ou suja o som; na Fita, o Wow faz o som balançar como fita gasta. O Bitcrusher tira bits e amostras: grão de sampler antigo, lo-fi ou videogame.'],
    ['Delay e Convolução', 'Cada canal tem Delay (eco no tempo da música, de 1/4 a 1/16, com Feedback, Mix e Ping-pong) e Convolução: filtros que imitam um aparelho (Telefone, Rádio, Caixa de guitarra) ou espaços (Sala, Placa, Mola, Catedral).'],
    ['Master', 'A última faixa do Mixer faz o mesmo com a música inteira. Os painéis fecham no ×, no <kbd>Esc</kbd> ou com um clique fora.'],
  ] },
  { id: 'fx', n: 'Efeitos e DJ', tips: [
    ['Reverb e Delay', 'Somam com os outros efeitos. Em Ajustes: o dry/wet de cada um, o tempo do eco (1/4, 1/8, 1/8 pontuado ou 1/16 do andamento), feedback, ping-pong e o pré-delay do reverb.'],
    ['Nightcore, Slowed e Speed up', 'Mudam velocidade e afinação juntas, como um disco girando mais rápido ou mais devagar. Um de cada vez.'],
    ['Slowed + Reverb', 'Liga de uma vez o Slowed e um reverb de salão longo e presente. Clique de novo para voltar ao que estava.'],
    ['Filtro DJ', 'Para a esquerda abafa (tira o agudo), para a direita tira o grave. No meio fica desligado.'],
    ['Repeat e Tape stop', 'Um clique no Repeat liga e outro desliga: o último pedaço da batida (1/4 a 1/32) fica repetindo e os pads continuam tocando por cima. Segurando, ele vale só enquanto segura. Segure Tape stop para a música desacelerar até parar, como um toca-discos desligado.'],
    ['Pads', 'Na aba DJ, o Modo DJ mostra 8 pads que tocam instrumentos pelas teclas <kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> <kbd>R</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> <kbd>F</kbd>. Troque o som na lista de cada pad e a tecla em Mapear teclas.'],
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
  { id: 'sons', n: 'Dicas de sons', tips: [
    ['Afine o bumbo com o baixo', 'Use o Hz do bumbo para ele cair na mesma nota do 808 baixo. Se os dois ainda embolam, ligue o Sidechain no baixo, puxado pelo bumbo.'],
    ['Grave só embaixo', 'No EQ, suba o HP para uns 150 Hz em tudo que não é bumbo nem baixo (chimbal, piano, voz, loops). O grave fica limpo e a música cresce no volume.'],
    ['Caixa em camadas', 'Caixa e palmas no mesmo passo: uma dá o corpo, a outra o estalo. Abaixe uma delas e abra um pouco o pan para não virar uma coisa só.'],
    ['Ambiente na caixa, não no bumbo', 'No cartão Convolução, Sala ou Placa nas palmas e na caixa dá profundidade. Bumbo e baixo secos seguram o peso no meio.'],
    ['Eco no tempo', 'O delay de 1/8 pontuado em vozes, leads e enfeites preenche os buracos sem atrapalhar. Mix baixo (20 a 30%) e o Ping-pong para abrir em estéreo.'],
    ['Telefone e rádio', 'A convolução Telefone ou Rádio numa voz ou num loop deixa o som pequeno e distante: ótimo na intro, e o drop entra cheio quando você desliga.'],
    ['Cara de fita', 'Para lo-fi: saturação Fita com um pouco de Wow, o LP do EQ abafando o agudo e um Bitcrusher leve. Pouco de cada um soa melhor que muito de um só.'],
    ['Chimbal com vida', 'Alterne passos fortes e fracos, use rolls no fim do compasso e tire um pouco do grave dele no EQ. No trap, um roll ×3 antes da caixa já muda tudo.'],
    ['Samples que funcionam', 'Prefira WAV a MP3. One-shots devem começar direto no ataque, sem silêncio no começo. Nomes com kick, snare, hat, vox ou loop ajudam o Beat Lab a separar o pacote por categoria.'],
    ['Volume antes de efeito', 'Acerte os volumes primeiro, com os efeitos desligados. Se o medidor do Master fica vermelho, abaixe o mais alto em vez de subir o resto.'],
  ] },
  // Sites para baixar sons. Os links abrem em outra aba. Sempre leia a licença do som antes de lançar uma música.
  { id: 'sites', n: 'Onde achar sons', tips: [
    ['<a href="https://freesound.org/" target="_blank" rel="noopener noreferrer">Freesound</a>', 'Biblioteca colaborativa enorme, de bumbos a gravações de rua. Cada som tem a sua licença: CC0 é livre, CC BY pede crédito e alguns proíbem uso comercial. Baixar pede conta grátis.'],
    ['<a href="https://www.musicradar.com/sampleradar" target="_blank" rel="noopener noreferrer">SampleRadar (MusicRadar)</a>', 'Milhares de samples grátis e livres de royalties, em pacotes por estilo: bateria, baixo, vocais, synths.'],
    ['<a href="https://www.looperman.com/" target="_blank" rel="noopener noreferrer">Looperman</a>', 'Loops e acapellas enviados por produtores. Os loops podem ir nas suas músicas; nas acapellas, leia o que o autor pede (muitas vezes, crédito).'],
    ['<a href="https://99sounds.org/" target="_blank" rel="noopener noreferrer">99Sounds</a>', 'Pacotes grátis bem gravados de efeitos, texturas e instrumentos, livres de royalties.'],
    ['<a href="https://cymatics.fm/pages/free-download-vault" target="_blank" rel="noopener noreferrer">Cymatics (Free Vault)</a>', 'Pacotes grátis de trap, house, lo-fi e mais, em troca do e-mail.'],
    ['<a href="https://bedroomproducersblog.com/free-samples/" target="_blank" rel="noopener noreferrer">Bedroom Producers Blog</a>', 'Não é um banco: é uma lista sempre atualizada de pacotes grátis de vários sites.'],
    ['<a href="https://samplefocus.com/" target="_blank" rel="noopener noreferrer">SampleFocus</a>', 'One-shots e loops com conta grátis. Pode usar nas suas músicas, mas não pode repassar os samples soltos.'],
    ['<a href="https://splice.com/sounds" target="_blank" rel="noopener noreferrer">Splice</a>', 'Pago (assinatura), com um dos maiores catálogos. Os sons baixados podem ir nas suas músicas.'],
    ['<a href="https://pixabay.com/sound-effects/" target="_blank" rel="noopener noreferrer">Pixabay (efeitos)</a>', 'Efeitos sonoros grátis, inclusive para uso comercial, desde que não revenda os sons soltos.'],
    ['<a href="https://sonniss.com/gameaudiogdc" target="_blank" rel="noopener noreferrer">Sonniss GDC</a>', 'Todo ano, um pacote gigante de efeitos profissionais, livre de royalties, inclusive comercial.'],
    ['<a href="https://sound-effects.bbcrewind.co.uk/" target="_blank" rel="noopener noreferrer">BBC Sound Effects</a>', 'O arquivo de efeitos da BBC. Só para uso pessoal, estudo e pesquisa: não vale para música lançada.'],
    ['Antes de lançar', 'Leia a licença de cada som: CC0 e "royalty-free" podem ir na sua música; CC BY pede o nome do autor; "não comercial" não pode ir em música vendida ou monetizada. Repassar os samples soltos quase nunca é permitido.'],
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

// Abre as Dicas já numa categoria (os botões da tela Guia usam).
export function openTips(id) {
  if (!CATS.some(c => c.id === id)) return;
  cat = id;
  store(LAST, cat);
  setOpen(true);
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
  // O tutorial também fica numerado no topo da tela Guia, e os botões dela abrem as Dicas na categoria.
  const tour = $('guideTour');
  if (tour) tour.innerHTML = CATS[0].tips.map(([t, d]) => `<li><b>${t}</b> ${d}</li>`).join('');
  document.querySelectorAll('[data-tips]').forEach(b => b.addEventListener('click', () => openTips(b.dataset.tips)));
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
