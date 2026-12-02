// Escreve num visor de cristal líquido (css/lcd.css). A fonte de segmentos só tem letras sem acento,
// e "!" é o espaço que ocupa a largura de um dígito (assim o texto fica alinhado aos segmentos apagados).
const plain = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9:.\-+ ]/g, '');

export function lcdText(lcd, text, width) {
  const t = plain(text).slice(0, width).padEnd(width).replace(/ /g, '!');
  lcd.querySelector('.unlit').textContent = '~'.repeat(width); // "~" acende todos os segmentos
  lcd.querySelector('.txt').textContent = t;
}

// Liga/desliga os avisos pequenos de cima (AUTO, REC...).
export const lcdFlag = (lcd, name, on) => lcd.querySelector(`[data-f="${name}"]`)?.classList.toggle('on', !!on);
