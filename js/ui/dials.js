// Gira o risco do botão de mixer de cada controle deslizante conforme o valor (de -135° a 135°, como um botão de verdade).
export function dial(el) {
  const min = +el.min || 0, max = +el.max || 100, k = (el.valueAsNumber - min) / (max - min || 1);
  el.style.setProperty('--rot', `${-135 + k * 270 - 5}deg`);
}
export const dialAll = (root = document) => root.querySelectorAll('input[type=range]').forEach(dial);

export function initDials() {
  document.addEventListener('input', e => { if (e.target.type === 'range') dial(e.target); }, true);
  // Controles criados depois (faixas de grave) ou com valor trocado por código.
  new MutationObserver(() => requestAnimationFrame(() => dialAll())).observe(document.body, { childList: true, subtree: true });
  dialAll();
}
