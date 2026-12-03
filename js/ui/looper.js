// Console do loop: gravar uma camada (da mesa ou do microfone), desfazer, apagar e o volume do loop.
import { on } from '../state.js';
import { recordLoop, undoLoop, clearLoop, setSource, setLoopVol, loopState } from '../audio/looper.js';
import { lcdText, lcdFlag } from './lcd.js';

const $ = id => document.getElementById(id);
const btn = $('loopRec'), lcd = $('loopLcd'), msg = $('recMsg'), sayEl = $('loopSay'), WIDTH = 9;
const camadas = n => `${n} camada${n > 1 ? 's' : ''}`;

function show(st = loopState(), secs = 0) {
  const text = { off: st.layers ? camadas(st.layers) : 'VAZIO', armed: 'AGUARDA', wait: 'PRONTO', rec: `REC ${String(Math.floor(secs)).padStart(2, '0')}s` }[st.phase];
  lcdText(lcd, text, WIDTH);
  lcd.querySelector('.seg').classList.toggle('blink', st.phase === 'armed');
  lcdFlag(lcd, 'rec', st.phase === 'rec');
  lcdFlag(lcd, 'mesa', st.src === 'mesa');
  lcdFlag(lcd, 'mic', st.src === 'mic');
  btn.textContent = st.phase === 'off' ? (st.layers ? 'Somar camada' : 'Gravar loop') : 'Cancelar';
  btn.dataset.phase = st.phase;
  btn.setAttribute('aria-pressed', st.phase !== 'off');
  $('loopSrc').disabled = st.phase !== 'off';
  $('loopUndo').disabled = $('loopClear').disabled = !st.layers || st.phase !== 'off';
}

export function initLooper() {
  let last = 'off';
  btn.addEventListener('click', async () => {
    try {
      await recordLoop();
    } catch (e) {
      console.warn('Loop:', e);
      msg.textContent = loopState().src === 'mic' ? 'Não deu para abrir o microfone. Confira a permissão do navegador.' : 'Não deu para gravar o loop neste navegador.';
    }
  });
  $('loopSrc').addEventListener('click', () => {
    const next = loopState().src === 'mesa' ? 'mic' : 'mesa';
    setSource(next);
    sayEl.textContent = next === 'mic' ? 'O loop vai gravar o microfone.' : 'O loop vai gravar a mesa.';
  });
  $('loopUndo').addEventListener('click', () => { undoLoop(); sayEl.textContent = 'Última camada desfeita.'; });
  $('loopClear').addEventListener('click', () => { clearLoop(); sayEl.textContent = 'Loop apagado.'; });
  $('loopVol').addEventListener('input', e => setLoopVol(e.target.value / 100));

  on('loop', st => {
    show(st);
    if (st.phase !== last) {
      sayEl.textContent = { armed: 'Loop armado: começa quando você apertar Play.', wait: 'O loop começa a gravar na próxima volta.', rec: 'Gravando o loop.', off: '' }[st.phase];
      if (st.phase === 'armed') msg.textContent = 'Loop armado. Aperte Play para gravar uma volta.';
      last = st.phase;
    }
  });
  on('loopsecs', secs => show(loopState(), secs));
  on('looped', n => {
    msg.textContent = n === 1
      ? 'Loop gravado: ele toca a cada volta. Agora mude a mesa (ou aperte Limpar) e faça mais sons por cima; "Somar camada" grava outra volta junto.'
      : `Camada ${n} somada ao loop.`;
  });
  show();
}
