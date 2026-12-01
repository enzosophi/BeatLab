// Ponto de entrada: liga cada parte da interface e abre no primeiro estilo.
import { selectStyle } from './state.js';
import { initControls } from './ui/controls.js';
import { initBanks } from './ui/banks.js';
import { initGrid } from './ui/grid.js';
import { initInfo } from './ui/info.js';
import { initKit } from './ui/kit.js';

initControls();
initBanks();
initGrid();
initInfo();
initKit();
selectStyle(0);
