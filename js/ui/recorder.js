// Botão Gravar e a lista de gravações: ouvir, baixar (WAV) e apagar.
import { state, style, on } from '../state.js';
import { isPlaying, stop } from '../audio/sequencer.js';
import { record, stopRecording, isRecording, MAX } from '../audio/recorder.js';

const $ = id => document.getElementById(id);
const btn = $('rec'), loops = $('recLoops'), msg = $('recMsg'), box = $('takes');
const takes = [];
let count = 0, about = null;
const player = new Audio();
let playingId = null;

const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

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
    await record(+loops.value);
  } catch (e) {
    console.warn('Gravação:', e);
    msg.textContent = 'Não deu para gravar neste navegador.';
  }
}

export function initRecorder() {
  btn.addEventListener('click', toggle);

  on('rec', ({ phase, secs }) => {
    const live = phase !== 'off';
    btn.textContent = live ? 'Parar gravação' : 'Gravar';
    btn.setAttribute('aria-pressed', live);
    loops.disabled = live;
    msg.textContent = phase === 'wait' ? 'Esperando a volta começar…' : phase === 'rec' ? `Gravando ${clock(secs)}` : '';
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
