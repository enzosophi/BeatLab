// Créditos: qualquer botão com data-credits (marca d'água do estúdio, canto do café, rodapé) abre a janela.
// A janela fica fora do #site, que vira inerte enquanto o café está na frente: assim ela abre dos dois lados.
const $ = id => document.getElementById(id);

export function initCredits() {
  const dlg = $('credDlg');
  let back = null;
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-credits]');
    if (!b) return;
    back = b;
    dlg.showModal();
    dlg.querySelector('.cwrap').scrollTop = 0;
  });
  $('credClose').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); }); // clique fora
  dlg.addEventListener('close', () => back?.focus({ preventScroll: true }));
}
