// Painel "Sample" das linhas Sampler 1–4: carregar um arquivo (botão ou arrastando para o painel), ver a onda,
// escolher o trecho (arrastando as bordas na onda ou nos controles), One-shot ou Loop, ao contrário, tom e a nota
// original do sample. O som em si fica em audio/sampler.js.
import { on, smpOf, setSmp, tuneOf, setTune, TUNE_MAX } from '../state.js';
import { PT_NOTES } from '../data/scales.js';
import { nameOf } from '../data/names.js';
import { adsrHTML } from './adsr.js';
import { sampleOf, loadFile, clearSample, MAX_MB, MAX_SECS } from '../audio/sampler.js';
import { audition, isPlaying } from '../audio/sequencer.js';

const seq = document.getElementById('seq');
const msg = {}; // último aviso de cada espaço (o painel é redesenhado ao carregar)
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const secs = x => x.toFixed(2).replace('.', ',') + ' s';
const st = c => { const v = Math.round(c / 100); return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + ' st'; };

export function smpBody(k) {
  const d = sampleOf(k), o = smpOf(k), dur = d?.buf.duration || 0;
  const file = `<label class="btn sload" title="WAV, MP3, OGG, M4A ou FLAC, até ${MAX_MB} MB (guarda até ${MAX_SECS} s)">${d ? 'Trocar áudio' : 'Carregar áudio'}
      <input type="file" class="sfile" accept="audio/*,.wav,.mp3,.ogg,.m4a,.flac,.aac" data-sfile="${k}" aria-label="Carregar um arquivo de áudio para ${nameOf(k)}"></label>`;
  if (!d) {
    return `<div class="smpbox" data-smp="${k}">
      <div class="srow">${file}<span class="ssay" role="status">${esc(msg[k] || '')}</span></div>
      <div class="sdrop" data-sdrop>Ou solte aqui um arquivo de áudio: uma voz, um trecho de música, um efeito, uma batida.</div>
    </div>`;
  }
  const c = tuneOf(k);
  return `<div class="smpbox" data-smp="${k}">
    <div class="srow">
      ${file}
      <b class="sname" title="${esc(d.name)}">${esc(d.name)}</b><small>${secs(dur)} · ${d.buf.numberOfChannels > 1 ? 'estéreo' : 'mono'}</small>
      <button class="chip" data-shear>▶ Ouvir o trecho</button>
      <button class="chip" data-sclear>Tirar o som</button>
      <span class="ssay" role="status">${esc(msg[k] || '')}</span>
    </div>
    <div class="swave" data-swave="${k}" title="Arraste perto de uma borda para mudar o começo ou o fim do trecho">
      <canvas aria-hidden="true"></canvas>
    </div>
    <div class="srow sctl">
      <label>Início <output data-so="start">${secs(o.start * dur)}</output>
        <input type="range" min="0" max="1000" value="${Math.round(o.start * 1000)}" data-sr="start" aria-label="Início do trecho de ${nameOf(k)}" aria-valuetext="${secs(o.start * dur)}"></label>
      <label>Fim <output data-so="end">${secs(o.end * dur)}</output>
        <input type="range" min="0" max="1000" value="${Math.round(o.end * 1000)}" data-sr="end" aria-label="Fim do trecho de ${nameOf(k)}" aria-valuetext="${secs(o.end * dur)}"></label>
      <div class="smode" role="group" aria-label="Como o trecho toca">
        <button class="chip" data-sloop="0" aria-pressed="${!o.loop}" title="Toca o trecho uma vez a cada nota">One-shot</button>
        <button class="chip" data-sloop="1" aria-pressed="${o.loop}" title="Repete o trecho enquanto a nota durar (até a próxima nota da linha, ou a duração do piano roll)">Loop</button>
      </div>
      <button class="chip" data-srev aria-pressed="${o.rev}" title="Toca o trecho de trás para frente">Ao contrário</button>
      <label>Tom <output data-so="tune">${st(c)}</output>
        <input type="range" min="${-TUNE_MAX / 100}" max="${TUNE_MAX / 100}" step="1" value="${Math.round(c / 100)}" data-stune aria-label="Tom de ${nameOf(k)}, em semitons" aria-valuetext="${st(c)}"></label>
      <label title="Em que nota o sample foi gravado. Com ela, as notas da linha tocam no tom da música.">Nota original
        <select data-sroot aria-label="Nota original do sample de ${nameOf(k)}">
          <option value=""${o.root == null ? ' selected' : ''}>Não sei (toca como gravado)</option>
          ${PT_NOTES.map((n, i) => `<option value="${i}"${o.root === i ? ' selected' : ''}>${n}</option>`).join('')}
        </select></label>
    </div>
    ${adsrHTML('smp', k)}
  </div>`;
}

// ---- onda: desenhada a partir dos picos já calculados; o trecho fora da seleção fica apagado
function draw(k) {
  const box = seq.querySelector(`[data-swave="${k}"]`), d = sampleOf(k);
  if (!box || !d) return;
  const cv = box.querySelector('canvas'), dpr = window.devicePixelRatio || 1, w = box.clientWidth, h = box.clientHeight;
  if (!w) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const g = cv.getContext('2d'), o = smpOf(k), { list, top } = d.peaks, n = list.length / 2, mid = h / 2;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const css = getComputedStyle(box), on = css.getPropertyValue('--won').trim() || '#6fd3ff', off = css.getPropertyValue('--woff').trim() || '#555';
  const a = o.start * w, b = o.end * w;
  g.fillStyle = 'rgba(111,211,255,.12)';
  g.fillRect(a, 0, b - a, h);
  for (let x = 0; x < w; x++) {
    const c = Math.min(n - 1, Math.floor((x / w) * n)), lo = list[c * 2] / top, hi = list[c * 2 + 1] / top;
    g.fillStyle = x >= a && x <= b ? on : off;
    g.fillRect(x, mid - hi * mid * 0.92, 1, Math.max(1, (hi - lo) * mid * 0.92));
  }
  g.fillStyle = '#ffe6d8';
  [a, b].forEach((x, i) => { g.fillRect(Math.min(w - 2, Math.max(0, x - 1)), 0, 2, h); g.fillRect(i ? x - 8 : x, 0, 8, 10); });
  if (o.rev) { g.font = '600 12px system-ui'; g.fillText('◀ ao contrário', a + 6, h - 6); }
}
let drawQ = false;
const drawAll = () => { if (drawQ) return; drawQ = true; requestAnimationFrame(() => { drawQ = false; seq.querySelectorAll('[data-swave]').forEach(b => draw(b.dataset.swave)); }); };

// Atualiza números e controles sem redesenhar o painel (o arraste não se perde).
function sync(k) {
  const box = seq.querySelector(`[data-smp="${k}"]`), d = sampleOf(k);
  if (!box?.querySelector('[data-sr]') || !d) return; // painel ainda sem o som (vai ser redesenhado)
  const o = smpOf(k), dur = d.buf.duration;
  ['start', 'end'].forEach(f => {
    const r = box.querySelector(`[data-sr="${f}"]`), t = secs(o[f] * dur);
    box.querySelector(`[data-so="${f}"]`).textContent = t;
    if (document.activeElement !== r) r.value = Math.round(o[f] * 1000);
    r.setAttribute('aria-valuetext', t);
  });
  box.querySelectorAll('[data-sloop]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.sloop === +o.loop)));
  box.querySelector('[data-srev]').setAttribute('aria-pressed', o.rev);
  draw(k);
}

const say = (k, text) => { msg[k] = text; const s = seq.querySelector(`[data-smp="${k}"] .ssay`); if (s) s.textContent = text; };
async function take(k, file) {
  say(k, 'Lendo o arquivo…');
  const r = await loadFile(k, file);
  msg[k] = r.msg;
  say(k, r.msg);
  if (r.ok) { seq.querySelector(`[data-sfile="${k}"]`)?.focus({ preventScroll: true }); if (!isPlaying()) audition(k, 0); }
}
const hear = k => { if (!isPlaying()) audition(k, 0); };

// ---- arraste na onda: pega a borda mais perto do ponteiro
let drag = null;
const fracAt = (box, e) => { const r = box.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); };

export function initSampler() {
  seq.addEventListener('change', e => {
    const t = e.target, box = t.closest('[data-smp]');
    if (!box) return;
    const k = box.dataset.smp;
    if (t.dataset.sfile !== undefined && t.files?.[0]) take(k, t.files[0]);
    else if (t.dataset.sroot !== undefined) { setSmp(k, { root: t.value === '' ? null : +t.value }); hear(k); }
    else if (t.dataset.sr || t.dataset.stune !== undefined) hear(k);
  });
  seq.addEventListener('input', e => {
    const t = e.target, box = t.closest('[data-smp]');
    if (!box) return;
    const k = box.dataset.smp;
    if (t.dataset.sr) setSmp(k, { [t.dataset.sr]: t.value / 1000 });
    if (t.dataset.stune !== undefined) setTune(k, t.value * 100);
  });
  seq.addEventListener('click', e => {
    const b = e.target.closest('button'), box = b?.closest('[data-smp]');
    if (!box) return;
    const k = box.dataset.smp;
    if (b.dataset.sloop !== undefined) { setSmp(k, { loop: b.dataset.sloop === '1' }); hear(k); }
    else if (b.dataset.srev !== undefined) { setSmp(k, { rev: !smpOf(k).rev }); hear(k); }
    else if (b.dataset.shear !== undefined) audition(k, 0);
    else if (b.dataset.sclear !== undefined) { msg[k] = 'Som tirado. As notas da linha continuam lá.'; clearSample(k); seq.querySelector(`[data-sfile="${k}"]`)?.focus({ preventScroll: true }); }
  });
  // Arrastar um arquivo para o painel.
  seq.addEventListener('dragover', e => {
    const box = e.target.closest?.('[data-smp]');
    if (!box || ![...(e.dataTransfer?.types || [])].includes('Files')) return;
    e.preventDefault();
    box.classList.add('over');
  });
  seq.addEventListener('dragleave', e => e.target.closest?.('[data-smp]')?.classList.remove('over'));
  seq.addEventListener('drop', e => {
    const box = e.target.closest?.('[data-smp]');
    if (!box) return;
    e.preventDefault();
    box.classList.remove('over');
    const f = [...(e.dataTransfer?.files || [])][0];
    if (f) take(box.dataset.smp, f);
  });
  seq.addEventListener('pointerdown', e => {
    const box = e.target.closest('[data-swave]');
    if (!box || e.button) return;
    const k = box.dataset.swave, o = smpOf(k), x = fracAt(box, e);
    drag = { box, k, edge: Math.abs(x - o.start) <= Math.abs(x - o.end) ? 'start' : 'end' };
    try { box.setPointerCapture(e.pointerId); } catch { /* sem captura, o arraste segue pela janela */ }
    e.preventDefault();
    setSmp(k, { [drag.edge]: x });
  });
  addEventListener('pointermove', e => { if (drag) setSmp(drag.k, { [drag.edge]: fracAt(drag.box, e) }); });
  const end = () => { if (!drag) return; const { k } = drag; drag = null; hear(k); };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);

  on('smp', sync);
  on('tune', k => {
    const box = seq.querySelector(`[data-smp="${k}"]`);
    if (!box) return;
    const c = tuneOf(k), r = box.querySelector('[data-stune]');
    box.querySelector('[data-so="tune"]').textContent = st(c);
    if (document.activeElement !== r) r.value = Math.round(c / 100);
    r.setAttribute('aria-valuetext', st(c));
  });
  ['panel', 'pattern', 'style', 'part', 'arr'].forEach(evt => on(evt, drawAll));
  addEventListener('resize', drawAll);
}
