// Ponto de entrada: liga cada parte da interface e abre no primeiro estilo.
import { selectStyle } from './state.js';
import { initControls } from './ui/controls.js';
import { initBanks } from './ui/banks.js';
import { initDials } from './ui/dials.js';
import { initPiano } from './ui/piano.js';
import { initRecorder } from './ui/recorder.js';
import { initPalette } from './ui/palette.js';
import { initGrid } from './ui/grid.js';
import { initCrate } from './ui/crate.js';
import { initSleeve } from './ui/sleeve.js';
import { initCafe } from './cafe/index.js';
import { initKit } from './ui/kit.js';

initControls();
initBanks();
initRecorder();
initPiano();
initPalette();
initGrid();
initCrate();
initSleeve();
initKit();
selectStyle(0);
initCafe();
initDials();
