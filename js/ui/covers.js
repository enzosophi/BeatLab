// Capas dos discos. Nenhuma é imagem pronta: cada uma é desenhada a partir da própria batida,
// então muda quando o usuário mexe na grade. Cada estilo escolhe um desenho em `capa` e as tintas em `cores`.
import { SOFT, isOn, coverPattern } from '../state.js';
import { chordsOf } from '../data/chords.js';

const CORES = { deep: '#6b1a2b', a: '#ffc531', b: '#ff8a6b', paper: '#ffe6d8' };
export const inks = s => ({ ...CORES, ...s.cores });
const inkStyle = s => Object.entries(inks(s)).map(([k, v]) => `--${k}:${v}`).join(';');

const hits = (p, row) => p[row].flatMap((v, i) => (isOn(row, v) ? [{ i, v, soft: v === SOFT }] : []));
const F = c => `fill="var(--${c})"`;
const rect = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${F(c)}/>`;
const circ = (x, y, r, c, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" ${F(c)} ${extra}/>`;
const poly = (pts, c) => `<polygon points="${pts.join(' ')}" ${F(c)}/>`;
const bg = c => rect(0, 0, 400, 400, c);

// Linha grossa que sobe e desce com as notas do baixo.
function bassLine(p, y, c, w) {
  const n = hits(p, 'bass');
  if (!n.length) return '';
  const pts = n.map(h => `${h.i * 25 + 12},${y - h.v * 14}`);
  return `<polyline points="${pts.join(' ')} 420,${y - n.at(-1).v * 14}" fill="none" stroke="var(--${c})" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
}

const ART = {
  // Em branco: 16 quadros tracejados, um por passo. Cada passo aceso fecha o quadro e ganha a marca do que toca:
  // bumbo = círculo, caixa/palmas = quarto de disco, chimbal = ponto, qualquer outro som = barra embaixo.
  branco(p) {
    let o = bg('paper');
    const keys = Object.keys(p), DRUM = ['kick', 'snare', 'clap', 'ch', 'oh'];
    for (let i = 0; i < 16; i++) {
      const x = (i % 4) * 100, y = (i >> 2) * 100, on = keys.filter(k => isOn(k, p[k][i]));
      o += `<rect x="${x + 12}" y="${y + 12}" width="76" height="76" rx="10" fill="none" stroke="var(--deep)" stroke-width="4"${on.length ? '' : ' stroke-dasharray="9 9" opacity=".35"'}/>`;
      if (on.includes('snare') || on.includes('clap')) o += `<path d="M${x + 14} ${y + 86}A72 72 0 0 1 ${x + 86} ${y + 14}V${y + 86}Z" ${F('b')}/>`;
      if (on.includes('kick')) o += circ(x + 50, y + 50, 30, 'a');
      if (on.includes('ch') || on.includes('oh')) o += circ(x + 50, y + 50, on.includes('oh') ? 16 : 9, 'deep');
      if (on.some(k => !DRUM.includes(k))) o += rect(x + 24, y + 70, 52, 8, 'deep');
    }
    return o;
  },
  // 16 quadros, um por passo: bumbo = círculo, caixa/palmas = quarto de disco, chimbal = ponto, cowbell = losango.
  modulos(p) {
    let o = '';
    for (let i = 0; i < 16; i++) {
      const x = (i % 4) * 100, y = (i >> 2) * 100, dark = (i + (i >> 2)) % 2, dot = dark ? 'paper' : 'deep';
      o += rect(x, y, 100, 100, dark ? 'deep' : 'paper');
      if (p.snare[i] || p.clap[i]) o += `<path d="M${x} ${y + 100}A100 100 0 0 1 ${x + 100} ${y}V${y + 100}Z" ${F('b')}/>`;
      if (p.kick[i]) o += circ(x + 50, y + 50, 50, 'a');
      if (p.ch[i]) o += circ(x + 50, y + 50, 13, dot);
      if (p.oh[i]) o += circ(x + 50, y + 50, 28, dot);
      if (p.cow[i]) o += poly([`${x + 50},${y + 22}`, `${x + 78},${y + 50}`, `${x + 50},${y + 78}`, `${x + 22},${y + 50}`], p.kick[i] ? 'deep' : dot);
    }
    return o;
  },
  // Chimbal = barras fatiadas pelos rolls, caixa = disco, baixo = linha que desliza.
  barras(p) {
    let o = bg('deep');
    hits(p, 'ch').forEach(({ i, v }) => {
      const n = v >= 2 ? v : 1, h = 400 / n, gap = n > 1 ? 5 : 0;
      for (let k = 0; k < n; k++) o += rect(i * 25 + 3, k * h + gap, 19, h - 2 * gap, 'a');
    });
    [...hits(p, 'snare'), ...hits(p, 'clap')].forEach(({ i }) => (o += circ(i * 25 + 12, 150, 92, 'b')));
    hits(p, 'kick').forEach(({ i }) => (o += circ(i * 25 + 12, 372, 17, 'paper')));
    return o + bassLine(p, 310, 'paper', 24);
  },
  // "Boom" sobe do chão em arcos, "bap" cai do teto como uma lâmina.
  boom(p) {
    let o = bg('a');
    hits(p, 'ch').forEach(({ i, soft }) => (o += rect(i * 25 + 8, 0, 9, soft ? 120 : 400, 'b')));
    hits(p, 'kick').forEach(({ i, soft }) => {
      ['deep', 'paper', 'deep', 'a'].forEach((c, k) => (o += circ(i * 25 + 12, 400, (soft ? 50 : 112) * (1 - k * 0.25), c)));
    });
    hits(p, 'snare').forEach(({ i, soft }) => {
      const x = i * 25 + 12, k = soft ? 0.45 : 1;
      o += poly([`${x - 62 * k},0`, `${x + 62 * k},0`, `${x},${270 * k}`], 'deep');
    });
    return o;
  },
  // Cada acorde é um cacho de círculos na altura das notas; a bateria vira hastes no chão.
  acordes(p, s) {
    let o = bg('deep');
    const ch = chordsOf(s);
    hits(p, 'keys').forEach(({ i, v }, k) => ch[v % ch.length].m.forEach(m =>
      (o += circ(76 + i * 22, 318 - (m - 42) * 10, 76, k % 2 ? 'b' : 'a', 'fill-opacity=".45"'))));
    for (let i = 0; i < 16; i++) {
      const drum = [[p.kick[i], 130], [p.snare[i], 84], [p.ch[i] || p.oh[i], 24]].find(d => d[0]);
      const h = drum ? drum[1] * (drum[0] === SOFT ? 0.5 : 1) : 6;
      o += rect(i * 25 + 9, 400 - h, 7, h, 'paper');
    }
    return o;
  },
  // Cortes na diagonal em grupos de três, caixa = triângulo, baixo desliza por cima.
  cortes(p) {
    let o = bg('paper');
    hits(p, 'ch').forEach(({ i }) => { const x = i * 25 - 50; o += poly([`${x},400`, `${x + 20},400`, `${x + 150},0`, `${x + 130},0`], 'deep'); });
    hits(p, 'snare').forEach(({ i }) => { const x = i * 25 - 20; o += poly([`${x - 80},400`, `${x + 60},400`, `${x + 70},40`], 'b'); });
    hits(p, 'kick').forEach(({ i }) => (o += circ(i * 25 + 24, 352, 24, 'a')));
    return o + bassLine(p, 250, 'a', 22);
  },
  // Sol de 16 raios: bumbo = raio comprido, palmas e cowbell = raios menores.
  sol(p) {
    let o = bg('deep');
    const ray = (i, r, c) => {
      const pt = k => { const t = Math.PI * (1 + (i + k) / 16); return `${(200 + r * Math.cos(t)).toFixed(1)},${(400 + r * Math.sin(t)).toFixed(1)}`; };
      return poly(['200,400', pt(0.06), pt(0.94)], c);
    };
    for (let i = 0; i < 16; i++) {
      if (p.kick[i]) o += ray(i, 460, 'a');
      if (p.clap[i] || p.snare[i]) o += ray(i, 330, 'b');
      if (p.cow[i]) o += ray(i, 225, 'paper');
    }
    return o + circ(200, 400, 120, 'deep') + circ(200, 400, 100, 'a') + circ(200, 400, 52, 'b');
  },
  // Morros no fim da tarde: cada linha da bateria é um morro, e cada batida levanta o terreno.
  morros(p) {
    const hill = (row, base, amp, c, op = 1) => {
      const hs = hits(p, row);
      let d = 'M0 400';
      for (let x = 0; x <= 400; x += 8) {
        const up = hs.reduce((t, h) => t + amp * (h.soft ? 0.5 : 1) * Math.exp(-(((x - h.i * 25 - 12) / 30) ** 2)), 0);
        d += `L${x} ${(base - up).toFixed(1)}`;
      }
      return `<path d="${d}L400 400Z" ${F(c)} fill-opacity="${op}"/>`;
    };
    return bg('b') + circ(285, 120, 74, 'paper') + hill('keys', 235, 85, 'a') + hill('kick', 270, 60, 'deep', 0.45) + hill('snare', 325, 60, 'deep', 0.7) + hill('ch', 372, 26, 'deep');
  },
  // Quatro bumbos, quatro portas. Palmas acendem a porta, chimbal aberto é a luz entre elas.
  portas(p) {
    let o = bg('deep');
    const arch = (x, w, top, c) => `<path d="M${x} 372V${top + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${top + w / 2}V372Z" ${F(c)}/>`;
    hits(p, 'kick').forEach(({ i }) => {
      const x = i * 25 + 6;
      o += arch(x, 88, 96, 'a') + arch(x + 13, 62, 124, 'deep') + arch(x + 24, 40, 152, p.clap[i] || p.snare[i] ? 'b' : 'paper');
    });
    hits(p, 'oh').forEach(({ i }) => (o += circ(i * 25, 52, 22, 'b')));
    hits(p, 'ch').forEach(({ i, soft }) => (o += rect(i * 25 + 2, 376, 21, soft ? 10 : 24, 'paper')));
    return o;
  },
  // Sol de neon listrado sobre um chão quadriculado. Cada bumbo é uma faixa do sol; o chimbal acende as linhas
  // do chão; o synth pad faz o halo; as palmas são as linhas do horizonte.
  neon(p) {
    const cx = 200, cy = 168, R = 112, kicks = hits(p, 'kick').length, n = Math.min(7, Math.max(3, kicks >> 1));
    let o = bg('deep');
    if (hits(p, 'synthpad').length || hits(p, 'pad').length) o += circ(cx, cy, R + 22, 'b', 'fill-opacity="0.22"') + circ(cx, cy, R + 10, 'b', 'fill-opacity="0.3"');
    o += circ(cx, cy, R, 'a');
    for (let j = 0; j < n; j++) o += rect(0, cy + 8 + j * (R / n), 400, 2 + j * 2.6, 'deep'); // faixas cada vez mais largas
    const hz = 292;
    o += rect(0, hz - 3, 400, 4, 'b');
    for (let i = 0; i < 16; i++) {
      const on = p.ch[i] || p.oh[i], x = (i - 7.5) * 62 + 200;
      o += `<line x1="${200 + (i - 7.5) * 9}" y1="${hz}" x2="${x}" y2="400" stroke="var(--${on ? 'b' : 'paper'})" stroke-opacity="${on ? 0.9 : 0.25}" stroke-width="${p.oh[i] ? 4 : 2}"/>`;
    }
    const rows = 2 + Math.min(4, hits(p, 'clap').length + hits(p, 'snare').length);
    for (let j = 1; j <= rows; j++) o += rect(0, hz + 108 * (j / rows) ** 2 - 1, 400, 2, 'b');
    return o;
  },
  // Raio: a forma de onda do bumbo distorcido. Bumbo = pico alto, baixo reverso = pico médio, palmas = vale fundo.
  raio(p) {
    const on = (k, i) => isOn(k, p[k][i]);
    const amp = i => (on('kick', i) ? 150 : on('clap', i) ? 115 : on('rbass', i) ? 90 : on('oh', i) || on('ch', i) ? 45 : 14);
    const pts = d => Array.from({ length: 17 }, (_, i) => `${i * 25},${200 + d + (i % 2 ? 1 : -1) * amp(i % 16)}`).join(' ');
    let o = bg('deep');
    hits(p, 'kick').forEach(({ i }) => (o += rect(i * 25, 360, 25, 40, 'b')));
    o += `<polyline points="${pts(14)}" fill="none" stroke="var(--b)" stroke-width="5" stroke-linejoin="miter"/>`;
    o += `<polyline points="${pts(0)}" fill="none" stroke="var(--a)" stroke-width="16" stroke-linejoin="miter"/>`;
    hits(p, 'supersaw').forEach(({ i, v }) => (o += rect(i * 25 + 6, 52 - v * 2, 13, 13, 'paper')));
    return o;
  },
  // Saltos: cada bumbo é um pé no chão; cada baixo no contratempo, um pulo em arco; o lead, os pontinhos no alto.
  saltos(p) {
    let o = bg('deep') + rect(0, 330, 400, 6, 'paper');
    hits(p, 'kick').forEach(({ i }) => (o += rect(i * 25 + 2, 296, 22, 34, 'a')));
    hits(p, 'rbass').forEach(({ i, v }) => {
      const x = i * 25 + 12, top = 170 - v * 5;
      o += `<path d="M${x - 24} 296Q${x} ${top * 2 - 296} ${x + 24} 296" fill="none" stroke="var(--b)" stroke-width="7" stroke-linecap="round"/>` + circ(x, top + 10, 11, 'b');
    });
    hits(p, 'clap').forEach(({ i }) => (o += circ(i * 25 + 12, 372, 16, 'paper')));
    hits(p, 'lead').forEach(({ i, v }) => (o += rect(i * 25 + 7, 110 - v * 4, 11, 11, 'a')));
    return o;
  },
  // Prisma de neon sobre o horizonte: o bumbo risca linhas dentro dele, o chimbal acende as estrelas e o
  // baixo (synth ou rolante) faz o pulso no chão.
  prisma(p) {
    const H = 250, half = y => ((y - 60) / (H - 60)) * 125;
    let o = bg('deep');
    hits(p, 'ch').forEach(({ i }) => (o += circ((i * 97 + 31) % 400, 24 + ((i * 53) % 150), 2.6, 'paper')));
    o += `<polygon points="200,60 75,${H} 325,${H}" fill="var(--a)" fill-opacity=".12" stroke="var(--a)" stroke-width="7" stroke-linejoin="round"/>`;
    const n = Math.max(3, hits(p, 'kick').length);
    for (let j = 1; j <= n; j++) { const y = 60 + (H - 60) * (j / (n + 1)); o += rect(200 - half(y), y, half(y) * 2, 3, 'a'); }
    o += `<polygon points="200,${2 * H - 60} 75,${H} 325,${H}" fill="var(--a)" fill-opacity=".1"/>` + rect(0, H - 1, 400, 3, 'b');
    for (let i = 0; i < 16; i++) o += `<line x1="${200 + (i - 7.5) * 10}" y1="${H}" x2="${(i - 7.5) * 60 + 200}" y2="400" stroke="var(--b)" stroke-opacity=".35" stroke-width="2"/>`;
    [...hits(p, 'synthbass'), ...hits(p, 'rollbass'), ...hits(p, 'housebass'), ...hits(p, 'tekkbass')].forEach(({ i, v }) => (o += rect(i * 25 + 5, 396 - 10 - v * 2.4, 15, 10 + v * 2.4, 'b')));
    hits(p, 'snare').forEach(({ i }) => (o += circ(i * 25 + 12, H - 40, 10, 'paper')));
    return o;
  },
  // Azulejo de folhas, um quadro por passo: bumbo e caixa pintam a folha, e a caixa vira a direção dela.
  folhas(p) {
    let o = bg('deep');
    for (let i = 0; i < 16; i++) {
      const x = (i % 4) * 100, y = (i >> 2) * 100, snare = p.snare[i] || p.clap[i];
      const leaf = (k, c) => {
        const l = x + k, t = y + k, r = x + 100 - k, d = y + 100 - k;
        return snare ? `<path d="M${l} ${t}Q${r} ${t} ${r} ${d}Q${l} ${d} ${l} ${t}Z" ${F(c)}/>` : `<path d="M${l} ${d}Q${l} ${t} ${r} ${t}Q${r} ${d} ${l} ${d}Z" ${F(c)}/>`;
      };
      const main = snare ? 'b' : p.kick[i] ? 'a' : p.ch[i] ? 'paper' : 0;
      o += main ? leaf(0, main) + leaf(22, 'deep') + (p.ch[i] || p.kick[i] ? leaf(34, main) : '') : leaf(34, 'paper');
    }
    return o;
  },
};

// Desenho da capa do estilo número `i` da lista.
export function coverSVG(i, s) {
  const draw = ART[s.capa] || ART.modulos;
  return `<svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" style="${inkStyle(s)}" aria-hidden="true">${draw(coverPattern(i), s)}</svg>`;
}
