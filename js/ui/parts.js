// Partes e arranjo (Playlist): abas das partes do estilo (Principal, Drop, Build-up...) e a linha do tempo com os
// blocos na ordem em que tocam. Cada bloco é uma parte repetida algumas vezes; a largura mostra quanto ele dura.
import { song, partsOf, curPart, arrOf, songMode, blockSteps, partLetter, newPart, renamePart, deletePart, addBlock,
  removeBlock, moveBlock, setTimes, setSongMode, stepDur, MAX_PARTS, MAX_BLOCKS, MAX_TIMES, on } from '../state.js';
import { isPlaying, cuePart, jumpTo, pendingPart, pendingJump, arrPos } from '../audio/sequencer.js';

const box = document.getElementById('parts');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const bars = n => { const b = n / 16; return `${Number.isInteger(b) ? b : b.toFixed(1).replace('.', ',')} ${b === 1 ? 'compasso' : 'compassos'}`; };
const clock = secs => `${Math.floor(secs / 60)}:${String(Math.round(secs % 60)).padStart(2, '0')}`;
let armedDel = null; // apagar pede um segundo clique
// Recolhida, a caixa mostra só a linha das abas das partes (a seta abre de novo). Fica guardado no navegador.
const FOLD = 'beatlab.partsFold';
let folded = (() => { try { return localStorage.getItem(FOLD) === '1'; } catch { return false; } })();

function say(msg) {
  const o = box.querySelector('.psay');
  if (o) o.textContent = msg;
}

function tabsHTML() {
  const ps = partsOf(), cur = curPart(), pend = pendingPart(), locked = isPlaying() && songMode();
  return ps.map((p, i) => `<button class="ptab${i === pend ? ' pend' : ''}" data-part="${i}" aria-pressed="${i === cur}"${locked ? ' disabled' : ''}
      title="${locked ? 'Tocando o arranjo: a linha do tempo escolhe a parte. Clique num bloco para pular para ele.' : i === pend ? 'Entra quando a volta atual terminar' : `Abrir a parte ${partLetter(i)} para editar`}">
      <i>${partLetter(i)}</i>${esc(p.name)}${i === pend ? ' <small>a seguir</small>' : ''}</button>`).join('');
}

function blockHTML(b, j, a) {
  const ps = partsOf(), p = ps[b.part], n = blockSteps(b), cur = curPart();
  const lab = `${partLetter(b.part)} · ${esc(p.name)}`;
  return `<li class="blk pc${b.part % 8}${b.part === cur && !(isPlaying() && songMode()) ? ' open' : ''}${pendingJump() === j ? ' next' : ''}" data-b="${j}" style="flex-grow:${n}">
    <button class="bname" data-bjump="${j}" title="${isPlaying() && songMode() ? 'Pular para este bloco (entra no fim da parte que está tocando)' : 'Abrir esta parte para editar'}">
      <b>${lab}</b><span>×${b.times} · ${bars(n)}</span><span class="brep" data-brep="${j}"></span></button>
    <span class="bctl">
      <button class="bmini" data-bt="${j}" data-d="-1" aria-label="Tocar ${lab} uma vez a menos" ${b.times <= 1 ? 'disabled' : ''}>−</button>
      <button class="bmini" data-bt="${j}" data-d="1" aria-label="Tocar ${lab} uma vez a mais" ${b.times >= MAX_TIMES ? 'disabled' : ''}>+</button>
      <button class="bmini" data-bm="${j}" data-d="-1" aria-label="Mover ${lab} para antes" ${j ? '' : 'disabled'}>◀</button>
      <button class="bmini" data-bm="${j}" data-d="1" aria-label="Mover ${lab} para depois" ${j < a.length - 1 ? '' : 'disabled'}>▶</button>
      <button class="bmini" data-bx="${j}" aria-label="Tirar ${lab} do arranjo" ${a.length > 1 ? '' : 'disabled'}>×</button>
    </span>
  </li>`;
}

function render() {
  const so = song(), ps = partsOf(so), cur = curPart(so), a = arrOf(so), sm = songMode(so);
  const total = a.reduce((s, b) => s + blockSteps(b, so), 0);
  const f = document.activeElement, keep = box.contains(f) && [...f.attributes].find(x => /^data-(part|pnew|pdel|mode|bt|bm|bx|bjump|badd|pname|pfold)$/.test(x.name));
  const keepD = f?.dataset?.d;
  box.innerHTML = `
    <div class="prow">
      <button class="pfold" data-pfold aria-expanded="${!folded}" aria-label="${folded ? 'Abrir' : 'Recolher'} as partes e o arranjo" title="${folded ? 'Abrir' : 'Recolher'} as partes e o arranjo"></button>
      <b class="plab" id="partsLab">Partes</b>
      <div class="partabs" role="group" aria-labelledby="partsLab">${tabsHTML()}</div>
      <span class="pacts">
        <button class="chip" data-pnew="copy" ${ps.length >= MAX_PARTS ? 'disabled' : ''} title="Nova parte igual a esta, para fazer uma variação">+ Duplicar</button>
        <button class="chip" data-pnew="empty" ${ps.length >= MAX_PARTS ? 'disabled' : ''} title="Nova parte com a mesa vazia (os instrumentos continuam na mesa)">+ Vazia</button>
        <input class="pname" data-pname value="${esc(ps[cur].name)}" maxlength="20" aria-label="Nome da parte ${partLetter(cur)}" title="Nome da parte">
        <button class="chip" data-pdel ${ps.length < 2 ? 'disabled' : ''}>${armedDel === cur ? 'Confirmar: apagar' : 'Apagar parte'}</button>
      </span>
    </div>
    <div class="arow">
      <div class="amode" role="group" aria-label="O que o Play toca">
        <button class="chip" data-mode="loop" aria-pressed="${!sm}" title="O Play repete só a parte aberta">Repetir a parte</button>
        <button class="chip" data-mode="song" aria-pressed="${sm}" title="O Play toca os blocos da linha do tempo, em ordem, e recomeça no fim">Tocar o arranjo</button>
      </div>
      <ol class="tl${sm ? ' on' : ''}" aria-label="Arranjo: blocos na ordem em que tocam">${a.map((b, j) => blockHTML(b, j, a)).join('')}</ol>
      <span class="aadd">
        <select data-badd aria-label="Pôr um bloco no fim do arranjo" ${a.length >= MAX_BLOCKS ? 'disabled' : ''}>
          <option value="">+ Bloco…</option>${ps.map((p, i) => `<option value="${i}">${partLetter(i)} · ${esc(p.name)}</option>`).join('')}
        </select>
        <small class="atot">${a.length} ${a.length === 1 ? 'bloco' : 'blocos'} · ${bars(total)} · ${clock(total * stepDur())}</small>
      </span>
    </div>
    <p class="psay" aria-live="polite"></p>`;
  if (keep) {
    const sel = `[${keep.name}${keep.value !== '' ? `="${keep.value}"` : ''}]${keepD ? `[data-d="${keepD}"]` : ''}`;
    const el = box.querySelector(sel);
    (el && !el.disabled ? el : box.querySelector('[data-part][aria-pressed="true"]'))?.focus({ preventScroll: true });
  }
  showPos(arrPos());
}

// Só marca o bloco tocando (e qual repetição): leve, roda a cada troca de parte.
function showPos(pos) {
  box.querySelectorAll('.blk.now').forEach(el => el.classList.remove('now'));
  box.querySelectorAll('[data-brep]').forEach(el => (el.textContent = ''));
  if (!pos) return;
  const b = box.querySelector(`.blk[data-b="${pos.i}"]`), t = arrOf()[pos.i]?.times;
  if (!b) return;
  b.classList.add('now');
  if (t > 1) b.querySelector('[data-brep]').textContent = ` ▶ ${pos.rep + 1}/${t}`;
}

function onClick(e) {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  const d = +b.dataset.d;
  if (b.dataset.pfold !== undefined) {
    folded = !folded;
    try { localStorage.setItem(FOLD, folded ? '1' : '0'); } catch { /* sem armazenamento */ }
    box.classList.toggle('fold', folded);
    return render();
  }
  if (b.dataset.part !== undefined) {
    const i = +b.dataset.part;
    cuePart(i);
    if (isPlaying() && !songMode()) say(pendingPart() === null ? 'Continua na parte atual.' : `A parte ${partLetter(i)} entra quando a volta atual terminar.`);
  } else if (b.dataset.pnew) {
    const i = newPart(b.dataset.pnew === 'copy');
    if (i >= 0) { render(); say(`Parte ${partLetter(i)} criada${b.dataset.pnew === 'copy' ? ' (cópia)' : ' (vazia)'}. Para ela tocar no arranjo, ponha um bloco dela na linha do tempo.`); }
  } else if (b.dataset.pdel !== undefined) {
    const i = curPart();
    if (armedDel !== i) { armedDel = i; render(); say('Clique de novo para apagar a parte e os blocos dela.'); setTimeout(() => { if (armedDel === i) { armedDel = null; render(); } }, 3000); return; }
    armedDel = null;
    const name = partsOf()[i].name;
    deletePart(i);
    say(`Parte "${name}" apagada.`);
  } else if (b.dataset.mode) {
    setSongMode(b.dataset.mode === 'song');
    say(songMode() ? 'O Play toca o arranjo, bloco por bloco.' : 'O Play repete só a parte aberta.');
  } else if (b.dataset.bjump !== undefined) {
    const j = +b.dataset.bjump, blk = arrOf()[j];
    if (isPlaying() && songMode()) { jumpTo(j); say(`Pula para o bloco ${j + 1} no fim da parte que está tocando.`); }
    else cuePart(blk.part);
  } else if (b.dataset.bt !== undefined) setTimes(+b.dataset.bt, arrOf()[+b.dataset.bt].times + d);
  else if (b.dataset.bm !== undefined) moveBlock(+b.dataset.bm, d);
  else if (b.dataset.bx !== undefined) removeBlock(+b.dataset.bx);
}

export function initParts() {
  box.classList.toggle('fold', folded);
  box.addEventListener('click', onClick);
  box.addEventListener('change', e => {
    if (e.target.dataset.badd !== undefined && e.target.value !== '') {
      addBlock(+e.target.value);
      say(`Bloco ${partLetter(+e.target.value)} no fim do arranjo.`);
      box.querySelector('[data-badd]')?.focus();
    } else if (e.target.dataset.pname !== undefined) renamePart(curPart(), e.target.value);
  });
  box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.pname !== undefined) e.target.blur(); });
  ['style', 'part', 'arr', 'play', 'tempo', 'fx'].forEach(evt => on(evt, render));
  // A mesa muda o tempo todo (cada clique num passo): só redesenha se o tamanho da parte mudou.
  let lastSteps = null;
  on('pattern', () => { const n = song().steps; if (n !== lastSteps) { lastSteps = n; render(); } });
  on('arrpos', showPos);
  document.getElementById('bpm')?.addEventListener('input', render); // a duração total muda com o BPM
  render();
}
