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
    ['1. Escolha um disco', 'No café, ‹ e › trocam o disco e o Play deixa ouvir. <b>Em branco</b> começa do zero. Depois, <b>Entrar</b>.'],
    ['2. O painel de cima', 'Play (ou espaço), discos, BPM, swing, volume e o visor SONS, que troca o kit. Use fones: o grave some no notebook.'],
    ['3. As quatro telas', '<b>Batida</b> monta, <b>Mixer</b> mistura, <b>DJ</b> toca ao vivo e <b>Guia</b> explica. A música segue tocando.'],
    ['4. Acenda os passos', 'Clique num passo: forte, fraco, desligado. A música muda na hora.'],
    ['5. Traga mais sons', 'Arraste um bloco da prateleira para a mesa. A aba ★ mostra o que combina; a busca acha pelo nome.'],
    ['6. Use os seus sons', 'Em <b>Importar sons</b>, traga um .zip ou uma pasta. Para um arquivo só, use o Sampler.'],
    ['7. Monte a música', 'Em Partes, duplique para criar variações e ponha em ordem. Tocar o arranjo segue essa ordem.'],
    ['8. Mixe', 'No Mixer, cada instrumento tem volume, pan, solo e mudo. Clique no nome para abrir EQ, compressor e efeitos.'],
    ['9. Toque ao vivo', 'Na aba DJ, ligue o Modo DJ: pads, filtro, Repeat e Tape stop. Dá para gravar em WAV.'],
    ['10. Guarde', 'Em <b>Salvar / Exportar</b>, baixe em WAV ou MP3, ou salve o projeto para abrir depois.'],
  ] },
  { id: 'steps', n: 'Passos e notas', tips: [
    ['Notas e acordes', 'Abra o teclado da linha (ícone de piano), escolha o passo e toque a tecla.'],
    ['Apagar rápido', 'Com um passo selecionado, <kbd>Delete</kbd> apaga.'],
    ['Som que segue sozinho', 'Ao lado de Grave, troque Normal por Contínuo ou por uma repetição (A cada 2).'],
    ['Rolls', 'No bumbo, chimbal e shaker: botão direito no passo (ou segure) e escolha ×2, ×3 ou ×4.'],
    ['Notas no bumbo', 'Num passo aceso do bumbo, ↑ e ↓ mudam a nota. Bom para o kick do hardstyle.'],
    ['Grave', 'Arraste as barrinhas para mudar o grave passo a passo.'],
    ['Hz', 'Afina o instrumento inteiro ou cada passo.'],
    ['Intro', 'Os primeiros passos tocam uma vez só; depois a música repete do resto.'],
    ['Andamento e swing', 'BPM é a velocidade (o Tap acerta no seu ritmo). Swing atrasa os contratempos e solta a batida.'],
  ] },
  { id: 'inst', n: 'Instrumentos', tips: () => [
    ...SHELF.filter(s => s.d).map(s => [s.n, s.d]),
    ['Meu synth 1 e 2', 'Clique no knob ao lado do nome, escolha um preset e ajuste.'],
    ['ADSR', 'Como o volume nasce, cai, fica e some em cada nota.'],
    ['Sampler', 'Clique no ícone de onda e carregue um áudio. O arquivo não sai do seu computador.'],
    ['Kits', 'O visor SONS troca o kit da bateria. No Mixer, dá para trocar o de um instrumento só.'],
  ] },
  { id: 'mix', n: 'Mixer', tips: [
    ['Onde fica', 'Na aba Mixer: um canal por instrumento e o Master no fim.'],
    ['Volume, M e S', 'Abaixe, silencie (M) ou ouça só alguns (S). Vermelho no medidor é estouro.'],
    ['Pan', 'Joga o som para a esquerda ou a direita. Deixe o meio para bumbo, baixo e voz.'],
    ['EQ', 'HP tira o grave, LP tira o agudo. Duplo clique desliga.'],
    ['Compressor', 'Segura os picos e deixa o som mais firme.'],
    ['Sidechain', 'Abaixa o canal a cada bumbo e faz ele "bombear", como no house.'],
    ['Saturação e Bitcrusher', 'Saturação esquenta ou suja. Bitcrusher dá grão de sampler antigo ou videogame.'],
    ['Delay e Convolução', 'Delay é eco no tempo da música. Convolução imita aparelhos (Telefone, Rádio) ou salas.'],
    ['Master', 'A última faixa trata a música inteira. <kbd>Esc</kbd> fecha os painéis.'],
  ] },
  { id: 'fx', n: 'Efeitos e DJ', tips: [
    ['Reverb e Delay', 'Efeitos gerais. Em Ajustes: quanto entra, tempo do eco e feedback.'],
    ['Nightcore, Slowed e Speed up', 'Mudam velocidade e afinação juntas, como um disco mais rápido ou mais lento.'],
    ['Slowed + Reverb', 'Mais lento e com reverb, num clique. Clique de novo para voltar.'],
    ['Filtro DJ', 'Para a esquerda abafa; para a direita tira o grave.'],
    ['Repeat e Tape stop', 'Repeat repete o último pedaço da batida. Segure Tape stop para a música frear até parar.'],
    ['Pads', 'No Modo DJ, 8 pads tocam pelas teclas <kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> <kbd>R</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> <kbd>F</kbd>.'],
  ] },
  { id: 'beat', n: 'Dicas de beat', tips: [
    ['Comece pelo chão', 'Bumbo e caixa primeiro. Se a batida anda só com os dois, o resto é enfeite.'],
    ['Força varia, a batida respira', 'Alterne passos fortes e fracos no chimbal para soar tocado, não robótico.'],
    ['Menos é mais', 'Deixe passos vazios. O silêncio dá balanço.'],
    ['Um baixo por vez', 'Dois baixos brigam pelo grave. Se embolar com o bumbo, use Sidechain no baixo.'],
    ['Swing', 'Hip-hop e lo-fi gostam de swing (55 a 65%). House e hardstyle ficam melhores retos.'],
    ['Respeite o andamento do estilo', 'A capa mostra o BPM típico. Fora dele, o estilo vira outra coisa.'],
    ['Crie tensão antes do drop', 'No Build-up, tire o bumbo, ponha uma subida e deixe o último passo vazio.'],
    ['Varie a cada 4 ou 8 compassos', 'Duplique a parte e mude um detalhe só. A música não cansa.'],
    ['Olhe o vermelho', 'Master no vermelho? Abaixe o mais alto em vez de subir o resto.'],
  ] },
  { id: 'sons', n: 'Dicas de sons', tips: [
    ['Afine o bumbo com o baixo', 'Use o Hz do bumbo para cair na mesma nota do 808.'],
    ['Grave só embaixo', 'Suba o HP para uns 150 Hz em tudo que não é bumbo nem baixo.'],
    ['Caixa em camadas', 'Caixa e palmas juntas: uma dá corpo, a outra o estalo.'],
    ['Ambiente na caixa, não no bumbo', 'Sala ou Placa na caixa dá profundidade. Bumbo e baixo secos seguram o peso.'],
    ['Eco no tempo', 'Delay de 1/8 pontuado em vozes e leads, com Mix baixo (20 a 30%).'],
    ['Telefone e rádio', 'Na intro, deixa a voz pequena e distante. Desligue no drop para ele entrar cheio.'],
    ['Cara de fita', 'Para lo-fi: Fita com um pouco de Wow, LP abafando e Bitcrusher leve.'],
    ['Chimbal com vida', 'Forte e fraco alternados e um roll ×3 antes da caixa.'],
    ['Samples que funcionam', 'Prefira WAV, sem silêncio no começo. Nomes como kick, snare e hat ajudam a separar.'],
    ['Volume antes de efeito', 'Acerte os volumes primeiro, com os efeitos desligados.'],
  ] },
  // Sites para baixar sons. Os links abrem em outra aba. Sempre leia a licença do som antes de lançar uma música.
  { id: 'sites', n: 'Onde achar sons', tips: [
    ['<a href="https://freesound.org/" target="_blank" rel="noopener noreferrer">Freesound</a>', 'Biblioteca enorme e colaborativa. Cada som tem sua licença. Pede conta grátis.'],
    ['<a href="https://www.musicradar.com/sampleradar" target="_blank" rel="noopener noreferrer">SampleRadar (MusicRadar)</a>', 'Milhares de samples grátis e livres de royalties, por estilo.'],
    ['<a href="https://www.looperman.com/" target="_blank" rel="noopener noreferrer">Looperman</a>', 'Loops e acapellas de produtores. Nas acapellas, veja o que o autor pede.'],
    ['<a href="https://99sounds.org/" target="_blank" rel="noopener noreferrer">99Sounds</a>', 'Pacotes grátis de efeitos, texturas e instrumentos.'],
    ['<a href="https://cymatics.fm/pages/free-download-vault" target="_blank" rel="noopener noreferrer">Cymatics (Free Vault)</a>', 'Pacotes grátis de trap, house e lo-fi, em troca do e-mail.'],
    ['<a href="https://bedroomproducersblog.com/free-samples/" target="_blank" rel="noopener noreferrer">Bedroom Producers Blog</a>', 'Lista atualizada de pacotes grátis de vários sites.'],
    ['<a href="https://samplefocus.com/" target="_blank" rel="noopener noreferrer">SampleFocus</a>', 'One-shots e loops com conta grátis. Não pode repassar os samples soltos.'],
    ['<a href="https://splice.com/sounds" target="_blank" rel="noopener noreferrer">Splice</a>', 'Pago, com um dos maiores catálogos.'],
    ['<a href="https://pixabay.com/sound-effects/" target="_blank" rel="noopener noreferrer">Pixabay (efeitos)</a>', 'Efeitos grátis, inclusive para uso comercial.'],
    ['<a href="https://sonniss.com/gameaudiogdc" target="_blank" rel="noopener noreferrer">Sonniss GDC</a>', 'Todo ano, um pacote gigante de efeitos profissionais livres de royalties.'],
    ['<a href="https://sound-effects.bbcrewind.co.uk/" target="_blank" rel="noopener noreferrer">BBC Sound Effects</a>', 'Só para uso pessoal e estudo, não para música lançada.'],
    ['Antes de lançar', 'CC0 e royalty-free podem ir na música. CC BY pede crédito. Não comercial não vale para música monetizada.'],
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
