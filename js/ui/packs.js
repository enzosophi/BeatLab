// Janela "Pacotes de sons": importar um .zip ou uma pasta, ver os pacotes guardados, usar o kit de um deles e
// mandar qualquer som do pacote para um instrumento do kit ou para um Sampler. A leitura e a guarda ficam em
// audio/packs.js.
import { state, on, selectBank, onMesa, placeTrack } from '../state.js';
import { nameOf } from '../data/names.js';
import { A, initAudio } from '../audio/context.js';
import { loadFile, SMP_KEYS } from '../audio/sampler.js';
import { readZip, readFolder, makePack, addPack, removePack, assign, allPacks, packOf, KIT_ROWS, loadPacks } from '../audio/packs.js';

const $ = id => document.getElementById(id);
const SHOW = 120; // sons à vista na lista (a busca acha o resto)
let open = null;  // pacote com a lista aberta
let find = '';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fileName = f => f.path.split('/').pop().replace(/\.[^.]+$/, '');
const say = t => { $('packSay').textContent = t; };

// ---- ouvir um som do pacote (sem passar pelo Mixer: direto no volume geral)
let hearing = null;
async function hear(blob) {
  initAudio();
  hearing?.stop();
  try {
    const buf = await A.ctx.decodeAudioData(await blob.arrayBuffer()), n = A.ctx.createBufferSource();
    n.buffer = buf;
    n.connect(A.master);
    n.start();
    hearing = n;
  } catch { say('Este arquivo não abriu no navegador.'); }
}

// ---- desenhar
function useHTML(p, i) {
  const now = Object.entries(p.kit).find(([, x]) => x === i)?.[0] || '';
  return `<select class="mini puse" data-puse="${i}" aria-label="Usar ${esc(fileName(p.files[i]))} em">
    <option value="">Usar em…</option>
    <optgroup label="Kit deste pacote">${KIT_ROWS.map(k => `<option value="kit:${k}"${now === k ? ' selected' : ''}>${esc(nameOf(k))}${now === k ? ' (no kit)' : ''}</option>`).join('')}</optgroup>
    <optgroup label="Sampler (vai para a mesa)">${SMP_KEYS.map(k => `<option value="smp:${k}">${esc(nameOf(k))}</option>`).join('')}</optgroup>
  </select>`;
}
function soundsHTML(p) {
  const q = find.trim().toLowerCase();
  const list = p.files.map((f, i) => ({ f, i })).filter(({ f }) => !q || f.path.toLowerCase().includes(q) || (f.row && nameOf(f.row).toLowerCase().includes(q)) || f.tag.includes(q));
  const kitRows = KIT_ROWS.filter(k => p.kit[k] != null);
  return `<div class="pkit" role="list" aria-label="Kit de ${esc(p.nome)}">${kitRows.length ? kitRows.map(k => {
      const f = p.files[p.kit[k]];
      return `<div class="pchip" role="listitem"><b>${esc(nameOf(k))}</b><button class="mini" data-phear="${p.kit[k]}" aria-label="Ouvir ${esc(nameOf(k))}">▶</button>
        <span title="${esc(f.path)}">${esc(fileName(f))}</span><button class="mini" data-pdrop="${k}" aria-label="Tirar ${esc(nameOf(k))} do kit" title="Tirar do kit (toca o sintetizado)">×</button></div>`;
    }).join('') : '<p>Nenhum som foi reconhecido como bateria. Use "Usar em…" na lista para montar o kit.</p>'}</div>
    <div class="xrow"><label class="pfind">Buscar <input type="search" data-pfind value="${esc(find)}" placeholder="kick, 808, vocal…"></label>
      <small>${list.length === p.files.length ? `${p.files.length} sons` : `${list.length} de ${p.files.length} sons`}${list.length > SHOW ? ` · mostrando ${SHOW}, use a busca` : ''}</small></div>
    <ul class="psounds">${list.slice(0, SHOW).map(({ f, i }) => `<li>
      <button class="mini" data-phear="${i}" aria-label="Ouvir ${esc(fileName(f))}">▶</button>
      <span class="psname" title="${esc(f.path)}">${esc(fileName(f))}<small>${esc(f.path.includes('/') ? f.path.slice(0, f.path.lastIndexOf('/')) : '')}</small></span>
      ${f.row ? `<i class="ptag">${esc(nameOf(f.row))}</i>` : f.tag ? `<i class="ptag soft">${esc(f.tag)}</i>` : ''}
      ${useHTML(p, i)}</li>`).join('')}</ul>`;
}
function render() {
  const ps = allPacks();
  $('packList').innerHTML = ps.map(p => {
    const inKit = Object.keys(p.kit).length, using = state.bank === p.id;
    return `<section class="xsec pcard" data-pack="${p.id}" aria-label="Pacote ${esc(p.nome)}">
      <div class="xrow phead"><h3>${esc(p.nome)}</h3><small>${p.files.length} sons · ${inKit} no kit</small>
        <button class="btn${using ? ' on' : ''}" data-pusekit aria-pressed="${using}">${using ? 'Kit em uso' : 'Usar este kit'}</button>
        <button class="btn" data-popen aria-expanded="${open === p.id}">${open === p.id ? 'Fechar lista' : 'Ver sons'}</button>
        <button class="btn" data-pkdel>Apagar</button></div>
      ${open === p.id ? soundsHTML(p) : ''}
    </section>`;
  }).join('') || '<p class="pnone">Nenhum pacote ainda.</p>';
}
// Redesenha mantendo o foco no mesmo controle (busca, seletor...).
function rerender() {
  const a = document.activeElement, key = a && $('packList').contains(a) ? [...a.attributes].find(x => x.name.startsWith('data-'))?.name : null;
  const val = key ? a.getAttribute(key) : null, pos = a?.selectionStart;
  render();
  if (!key) return;
  const b = $('packList').querySelector(val ? `[${key}="${CSS.escape(val)}"]` : `[${key}]`);
  b?.focus({ preventScroll: true });
  if (b && pos != null && b.setSelectionRange) b.setSelectionRange(pos, pos);
}

// ---- importar
async function take(name, read) {
  say('Lendo o pacote…');
  try {
    const items = await read(n => say(`Lendo o pacote… ${n} sons`));
    const p = makePack(name, items);
    if (!(await addPack(p))) { // o mesmo pacote (mesmos arquivos) já está aqui: abre a lista dele
      open = p.id;
      find = '';
      say(`Este pacote já está importado, como "${packOf(p.id).nome}". Nada foi duplicado.`);
      return render();
    }
    open = p.id;
    find = '';
    selectBank(p.id);
    const inKit = Object.keys(p.kit).length;
    say(`"${p.nome}": ${p.files.length} sons, ${inKit} no kit${inKit ? ' (já em uso no visor SONS)' : ''}. Cada som também é um instrumento na aba "${p.nome}" da prateleira.`);
    render();
  } catch (e) {
    say(`Não deu para importar: ${e.message}.`);
  }
}
const takeZip = f => take(f.name, onFile => readZip(f, onFile));

export function initPacks() {
  const dlg = $('packDlg');
  let back = null;
  $('packOpen').addEventListener('click', e => { back = e.currentTarget; render(); dlg.showModal(); });
  $('packClose').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { hearing?.stop(); back?.focus({ preventScroll: true }); });

  $('packZip').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) takeZip(f); });
  $('packDir').addEventListener('change', e => {
    const fs = [...e.target.files];
    e.target.value = '';
    if (fs.length) take(fs[0].webkitRelativePath?.split('/')[0] || '', async () => readFolder(fs));
  });
  const drop = $('packDrop');
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  const dropZip = e => {
    e.preventDefault();
    drop.classList.remove('over');
    const f = [...e.dataTransfer.files].find(x => /\.zip$/i.test(x.name));
    if (f) takeZip(f); else say('Arraste um arquivo .zip (para uma pasta, use "Escolher pasta").');
  };
  drop.addEventListener('drop', dropZip);
  // Arquivo solto num lugar que não aceita arquivo: o navegador abriria (ou baixaria) o arquivo e sairia da página,
  // perdendo o que não foi salvo. Aqui ele é ignorado. Com a janela de pacotes aberta, vale soltar em qualquer parte dela.
  // (Quem aceita arquivo, como a caixa acima e o painel do Sampler, trata antes e marca o evento.)
  const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
  addEventListener('dragover', e => {
    if (!hasFiles(e) || e.defaultPrevented) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = dlg.open ? 'copy' : 'none';
  });
  addEventListener('drop', e => {
    if (!hasFiles(e) || e.defaultPrevented) return;
    if (dlg.open) dropZip(e); else e.preventDefault();
  });

  const list = $('packList');
  list.addEventListener('click', async e => {
    const b = e.target.closest('button'), card = e.target.closest('[data-pack]');
    if (!b || !card) return;
    const p = packOf(card.dataset.pack);
    if (!p) return;
    if (b.dataset.phear !== undefined) return hear(p.files[+b.dataset.phear].blob);
    if ('popen' in b.dataset) { open = open === p.id ? null : p.id; find = ''; render(); return list.querySelector(`[data-pack="${p.id}"] [data-popen]`)?.focus(); }
    if ('pusekit' in b.dataset) { selectBank(p.id); render(); say(`Kit em uso: ${p.nome}.`); return list.querySelector(`[data-pack="${p.id}"] [data-pusekit]`)?.focus(); }
    if ('pkdel' in b.dataset) {
      // Confirmação no próprio botão (o primeiro clique arma, o segundo apaga; desarma sozinho em 4 s).
      if (b.dataset.pkdel !== 'armado') {
        b.dataset.pkdel = 'armado';
        b.textContent = 'Confirmar: apagar?';
        b.classList.add('warn');
        say(`Clique de novo para apagar "${p.nome}" do navegador. Os arquivos no seu computador não são apagados.`);
        return setTimeout(() => { if (b.isConnected && b.dataset.pkdel === 'armado') { b.dataset.pkdel = ''; b.textContent = 'Apagar'; b.classList.remove('warn'); } }, 4000);
      }
      await removePack(p.id);
      if (open === p.id) open = null;
      say(`"${p.nome}" foi apagado.`);
      render();
      return $('packZip').focus();
    }
    if (b.dataset.pdrop) { await assign(p.id, b.dataset.pdrop, null); say(`${nameOf(b.dataset.pdrop)} saiu do kit e toca o sintetizado.`); rerender(); }
  });
  list.addEventListener('change', async e => {
    const s = e.target.closest('[data-puse]'), card = e.target.closest('[data-pack]');
    if (!s || !card || !s.value) return;
    const p = packOf(card.dataset.pack), i = +s.dataset.puse, f = p.files[i], [kind, k] = s.value.split(':');
    if (kind === 'kit') {
      await assign(p.id, k, i);
      say(`${fileName(f)} agora é o ${nameOf(k)} do kit "${p.nome}".`);
      return rerender();
    }
    s.value = '';
    say(`Carregando ${fileName(f)} no ${nameOf(k)}…`);
    const r = await loadFile(k, new File([f.blob], f.path.split('/').pop(), { type: f.blob.type }));
    if (r.ok && !onMesa(k)) placeTrack(k);
    say(r.ok ? `${fileName(f)} foi para o ${nameOf(k)}, na mesa.` : r.msg);
  });
  list.addEventListener('input', e => { if (e.target.matches('[data-pfind]')) { find = e.target.value; rerender(); } });

  on('packs', () => { if (dlg.open) rerender(); });
  on('bank', () => { if (dlg.open) rerender(); });
  loadPacks(); // os pacotes guardados voltam (e o kit deles aparece no visor e no Mixer)
}
