// Ponto de entrada: liga cada parte da interface e abre no primeiro estilo.
import { selectStyle } from './state.js';
import { initAudio } from './audio/context.js';
import { initControls } from './ui/controls.js';
import { initBanks } from './ui/banks.js';
import { initDials } from './ui/dials.js';
import { initPiano } from './ui/piano.js';
import { initPager } from './ui/pager.js';
import { initLooper } from './ui/looper.js';
import { initRecorder } from './ui/recorder.js';
import { initPalette } from './ui/palette.js';
import { initMixer } from './ui/mixer.js';
import { initDj } from './ui/dj.js';
import { initExport } from './ui/export.js';
import { initTips } from './ui/tips.js';
import { initCredits } from './ui/credits.js';
import { initFolds } from './ui/fold.js';
import { initTap } from './ui/tap.js';
import { initParts } from './ui/parts.js';
import { initSampler } from './ui/sampler.js';
import { initPacks } from './ui/packs.js';
import { initSynth } from './ui/synth.js';
import { initAdsr } from './ui/adsr.js';
import { initGrid } from './ui/grid.js';
import { initTrecho } from './ui/trecho.js';
import { initCrate } from './ui/crate.js';
import { initSleeve } from './ui/sleeve.js';
import { initCafe } from './cafe/index.js';
import { initKit } from './ui/kit.js';
import { loadMine } from './audio/mine.js';
import { initScreens } from './ui/screens.js';
import { initSkin } from './ui/skin.js';
import { initLang } from './ui/lang.js';

initControls();
initBanks();
initRecorder();
initPiano();
initPager();
initLooper();
initPalette();
loadMine(); // seus sons de sons/meus/, se estiverem no computador
initGrid();
initTrecho();
initMixer();
initDj();
initExport();
initTips();
initCredits();
initFolds();
initTap();
initParts();
initSampler();
initPacks(); // pacotes de sons importados (e os guardados no navegador)
initSynth();
initAdsr();

// Desempenho: o navegador só deixa criar o áudio depois de um gesto, e criar demora (cerca de 0,2 s). Fazendo isso
// no primeiro toque em qualquer lugar da página, o Play já encontra o áudio pronto e a primeira batida sai na hora.
const warm = () => { initAudio(); ['pointerdown', 'keydown'].forEach(t => removeEventListener(t, warm, true)); };
['pointerdown', 'keydown'].forEach(t => addEventListener(t, warm, true));
initCrate();
initSkin(); // Aparência: cor do neon, acabamento e imagem de fundo (depois da caixa de discos, que pinta as tintas)
initSleeve();
initKit();
selectStyle(0);
initCafe();
initDials();
initLang(); // inglês: depois que tudo foi desenhado
initScreens(); // abas Batida, Mixer, DJ e Guia (abre na última usada)
