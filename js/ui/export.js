// Janela "Salvar / Exportar": baixar a música em WAV e salvar ou abrir o projeto em .json.
import { state, songMode, arrOf, on } from '../state.js';
import { renderSong, plan, fileName, exporting } from '../audio/export.js';
import { encodeWav } from '../audio/wav.js';
import { encodeMp3 } from '../audio/mp3.js';
import { projectBlob, openProject } from '../project.js';
import { dial } from './dials.js';

const $ = id => document.getElementById(id);
const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

function download(blob, name) {
  const url = URL.createObjectURL(blob), a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// 'wav16' | 'wav24' | 'mp3-320' | 'mp3-192'
function fmt() {
  const v = $('expFmt').value, mp3 = v.startsWith('mp3');
  return { mp3, bits: mp3 ? 0 : +v.slice(3), kbps: mp3 ? +v.slice(4) : 0 };
}

function showPlan() {
  const loops = +$('expLoops').value, p = plan(loops), arr = songMode();
  $('expLoopsBox').hidden = arr;
  $('expWhat').textContent = arr
    ? `O arranjo inteiro (${arrOf().length} bloco${arrOf().length > 1 ? 's' : ''}): ${mmss(p.music)} de música + ${p.tail.toFixed(1).replace('.', ',')} s de cauda.`
    : `A parte aberta, ${loops} ${loops > 1 ? 'voltas' : 'volta'}: ${mmss(p.music)} de música + ${p.tail.toFixed(1).replace('.', ',')} s de cauda.`;
  const f = fmt(), mb = (f.mp3 ? (p.secs * f.kbps * 1000) / 8 : p.secs * 44100 * 2 * (f.bits / 8)) / 1048576;
  $('expWav').textContent = f.mp3 ? 'Baixar MP3' : 'Baixar WAV';
  $('expSize').textContent = `≈ ${mb < 10 ? mb.toFixed(1).replace('.', ',') : Math.round(mb)} MB`;
}

async function exportWav() {
  if (exporting()) return;
  const btn = $('expWav'), prog = $('expProg'), say = $('expSay'), t0 = performance.now();
  btn.disabled = true;
  prog.hidden = false;
  prog.value = 0;
  say.textContent = 'Preparando o som…';
  try {
    const f = fmt(), rec = f.mp3 ? 0.6 : 1; // no MP3, a gravação é 60% da barra e a codificação o resto
    const buf = await renderSong(+$('expLoops').value, x => { prog.value = x * rec; say.textContent = `Gravando… ${Math.round(x * 100)}%`; });
    prog.value = rec;
    if (f.mp3) {
      say.textContent = 'Fazendo o MP3…';
      const blob = await encodeMp3(buf, f.kbps, x => { prog.value = rec + x * (1 - rec); say.textContent = `Fazendo o MP3… ${Math.round(x * 100)}%`; });
      download(blob, fileName('mp3'));
    } else {
      say.textContent = 'Montando o arquivo…';
      await new Promise(r => setTimeout(r, 0));
      download(new Blob([encodeWav(buf, f.bits)], { type: 'audio/wav' }), fileName('wav'));
    }
    prog.value = 1;
    say.textContent = `Pronto: ${mmss(buf.duration)} em ${((performance.now() - t0) / 1000).toFixed(1).replace('.', ',')} s. O arquivo foi para os seus downloads.`;
  } catch (e) {
    say.textContent = 'Não deu para exportar: ' + (e?.message || e);
  } finally {
    btn.disabled = false;
    setTimeout(() => { prog.hidden = true; }, 1500);
  }
}

export function initExport() {
  const dlg = $('expDlg');
  $('expOpen').addEventListener('click', () => { showPlan(); dlg.showModal(); });
  $('expClose').addEventListener('click', () => dlg.close());
  dlg.addEventListener('cancel', e => { if (exporting()) e.preventDefault(); }); // Esc não fecha no meio da gravação
  dlg.addEventListener('click', e => { if (e.target === dlg && !exporting()) dlg.close(); }); // clique fora
  ['expLoops', 'expFmt'].forEach(id => $(id).addEventListener('change', showPlan));
  $('expWav').addEventListener('click', exportWav);

  $('projSave').addEventListener('click', async () => {
    const say = $('projSay');
    say.textContent = 'Salvando…';
    try {
      const blob = await projectBlob();
      download(blob, fileName('json').replace(/-\d+bpm/, ''));
      say.textContent = `Projeto salvo (${(blob.size / 1048576).toFixed(1).replace('.', ',')} MB). Abra de novo aqui quando quiser continuar.`;
    } catch (e) { say.textContent = 'Não deu para salvar: ' + (e?.message || e); }
  });
  $('projFile').addEventListener('change', async e => {
    const f = e.target.files[0], say = $('projSay');
    e.target.value = '';
    if (!f) return;
    if (f.size > 200 * 1048576) { say.textContent = 'Arquivo grande demais para um projeto (mais de 200 MB).'; return; }
    say.textContent = 'Abrindo…';
    try {
      say.textContent = await openProject(await f.text());
      $('vol').value = Math.round(state.vol * 100);
      $('volO').textContent = $('vol').value + '%';
      dial($('vol'));
      showPlan();
    } catch (err) { say.textContent = err?.message || String(err); }
  });
  ['style', 'arr', 'tempo', 'fx', 'part'].forEach(evt => on(evt, () => { if (dlg.open) showPlan(); }));
}
