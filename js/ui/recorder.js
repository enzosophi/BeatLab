// Botão Gravar, o visor da gravação (REC e o tempo) e a lista de gravações: ouvir, baixar (WAV) e apagar.
import { state, style, on } from '../state.js';
import { isPlaying, stop } from '../audio/sequencer.js';
import { record, stopRecording, isRecording, MAX } from '../audio/recorder.js';
import { lcdText, lcdFlag } from './lcd.js';

const $ = id => document.getElementById(id);
const btn = $('rec'), lcd = $('recLcd'), msg = $('recMsg'), say = $('recSay'), box = $('takes');
const LOOPS = [0, 1, 2, 4, 8], WIDTH = 9;
let loops = 0, phase = 'off';
const loopName = n => (n ? `${n} volta${n > 1 ? 's' : ''}` : 'livre');
const takes = [];
let count = 0, about = null;
const player = new Audio();
let playingId = null;

const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const clock2 = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// O visor: --:-- parado, AGUARDA armada, PRONTO esperando a virada, REC e o tempo gravando.
function show(secs = 0) {
  const text = { off: '    --:--', armed: 'AGUARDA', wait: 'PRONTO', rec: `REC ${clock2(secs)}` }[phase];
  lcdText(lcd, text, WIDTH);
  lcd.querySelector('.seg').classList.toggle('blink', phase === 'armed');
  lcdFlag(lcd, 'rec', phase === 'rec');
  lcdFlag(lcd, 'armed', phase === 'armed');
  lcd.querySelector('[data-f=dur]').textContent = loopName(loops).toUpperCase();
  $('durPrev').disabled = $('durNext').disabled = phase !== 'off';
}

function render() {
  box.hidden = !takes.length;
  box.innerHTML = '<h2>Gravações</h2><ul>' + takes.map(t => `
    <li data-t="${t.id}">
      <button class="btn hearit" data-do="hear">${playingId === t.id ? 'Parar' : 'Ouvir'}</button>
      <p><b>${t.name}</b> ${clock(t.secs)}, ${(t.size / 1e6).toFixed(1).replace('.', ',')} MB</p>
      <a class="btn" data-do="save" href="${t.url}" download="${t.file}">Baixar WAV</a>
      <button class="btn" data-do="del" aria-label="Apagar ${t.name}">${t.sure ? 'Apagar mesmo?' : 'Apagar'}</button>
    </li>`).join('') + '</ul>';
}

function hush() {
  player.pause();
  playingId = null;
}

async function toggle() {
  if (isRecording()) return stopRecording();
  hush();
  render();
  about = { nome: style().nome, id: style().id, bpm: state.bpm };
  try {
    await record(loops);
  } catch (e) {
    console.warn('Gravação:', e);
    msg.textContent = 'Não deu para gravar neste navegador.';
  }
}

export function initRecorder() {
  btn.addEventListener('click', toggle);
  const dur = d => { loops = LOOPS[Math.max(0, Math.min(LOOPS.length - 1, LOOPS.indexOf(loops) + d))]; show(); say.textContent = `Duração: ${loopName(loops)}`; };
  $('durPrev').addEventListener('click', () => dur(-1));
  $('durNext').addEventListener('click', () => dur(1));
  show();

  on('rec', e => {
    const before = phase;
    phase = e.phase;
    const live = phase !== 'off';
    btn.textContent = phase === 'armed' ? 'Cancelar' : live ? 'Parar' : 'Gravar';
    btn.dataset.phase = phase;
    btn.setAttribute('aria-pressed', live);
    show(e.secs);
    if (phase !== before) {
      say.textContent = { armed: 'Gravação armada: começa quando você apertar Play.', wait: 'Gravação começa na próxima volta.', rec: 'Gravando.', off: '' }[phase];
      msg.textContent = phase === 'armed' ? 'Gravação armada. Aperte Play para começar.' : '';
    }
  });

  on('recorded', ({ blob, secs }) => {
    const id = ++count;
    takes.unshift({
      id, secs, size: blob.size, url: URL.createObjectURL(blob), saved: false,
      name: `${about.nome}, ${about.bpm} BPM, nº ${id}`, file: `beatlab-${about.id}-${about.bpm}bpm-${id}.wav`,
    });
    render();
    msg.textContent = secs >= MAX ? `Parou no limite de ${MAX / 60} minutos.` : 'Pronto. A gravação está na lista abaixo.';
  });

  box.addEventListener('click', e => {
    const what = e.target.closest('[data-do]')?.dataset.do, t = takes.find(x => x.id === +e.target.closest('li')?.dataset.t);
    if (!what || !t) return;
    if (what === 'save') { t.saved = true; return; }
    if (what === 'hear') {
      if (playingId === t.id) hush();
      else {
        if (isPlaying()) stop();
        player.src = t.url;
        player.volume = state.vol;
        player.play();
        playingId = t.id;
      }
    }
    if (what === 'del') {
      if (!t.saved && !t.sure) t.sure = true; // ainda não baixou: pede um segundo clique
      else {
        if (playingId === t.id) hush();
        URL.revokeObjectURL(t.url);
        takes.splice(takes.indexOf(t), 1);
      }
    }
    render();
    box.querySelector(`[data-t="${t.id}"] [data-do="${what}"]`)?.focus();
  });

  player.addEventListener('ended', () => { playingId = null; render(); });
  on('play', playing => { if (playing && playingId) { hush(); render(); } });
  // As gravações vivem só nesta página: avisa antes de sair com alguma sem baixar.
  addEventListener('beforeunload', e => { if (isRecording() || takes.some(t => !t.saved)) e.preventDefault(); });
}
