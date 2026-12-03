// Bancos de sons. Três tipos de campo:
//   syn  ajusta os sons sintetizados (mesmos parâmetros dos estilos, ver js/data/styles/_modelo.js)
//   f    samples da web: linha -> lista de servidores, cada um com seus formatos, tentados em ordem
//   vol  ajuste de volume por linha (1 = normal)
//   cut  duração máxima de cada linha em segundos (bateria gravada tem cauda longa)
//   note nota MIDI em que o sample foi gravado: o bumbo é afinado no tom do estilo e os instrumentos
//        de nota tocam a melodia (os outros sons não mudam de afinação)
//   end  linhas em que o fim do sample cai no fim da nota (baixo reverso: o som cresce até a batida)
// Linhas que faltarem em `f` continuam sintetizadas. O 808 baixo é sempre sintetizado (afinação e glide).
// Atenção: as maiúsculas no caminho importam ('TR-808', não 'tr-808').
const gh = repo => [`https://cdn.jsdelivr.net/gh/${repo.replace('#', '@')}/`, `https://raw.githubusercontent.com/${repo.replace('#', '/')}/`];
const files = (hosts, path, exts) => hosts.map(h => exts.map(e => h + encodeURI(path) + e));
const each = (map, fn) => Object.fromEntries(Object.entries(map).map(([row, v]) => [row, fn(v)]));

// Baterias eletrônicas: smpldsnds/drum-machines (o README diz domínio público).
const DM = ['https://smpldsnds.github.io/drum-machines/', ...gh('smpldsnds/drum-machines#main')];
const machine = (dir, map) => each(map, v => files(DM, dir + v, ['.ogg', '.m4a']));

// Bateria de jazz ao vivo: Virtuosity Drums (Versilian Studios e Karoryfer Samples), CC0.
const VD = gh('sfzinstruments/virtuosity_drums#master');
const live = map => each(map, v => files(VD, 'Samples/' + v, ['']));
// Palmas reais: VCSL (Versilian Studios), CC0.
const claps = files(gh('sgossner/VCSL#master'), 'Idiophones/Struck Idiophones/Claps/Clap_rr1.wav', ['']);
const cowbell = 'perc/close/cowbell/Cowbell1_Normal_v2_rr1_Close.wav';

// Freesound: só sons CC0 (domínio público), tocados direto do servidor deles, que libera o acesso de outros sites.
// O número é o da página do som: freesound.org/s/415871 (OGG, e MP3 se o navegador não abrir OGG).
const FS = 'https://cdn.freesound.org/previews/';
const fs = id => [[FS + id + '-hq.ogg', FS + id + '-hq.mp3']];

const LIVE_VOL = { kick: 1.8, snare: 1.6, clap: 1.4, ch: 1.4, oh: 1.2 }; // bateria gravada é curta e soa mais baixa

export const BANKS = [
  { id: 'synth', nome: 'Sintetizado' },
  // Punch de pista: bumbo com clique, caixa e chimbal de ruído. Sintetizado, sem samples.
  { id: 'house', nome: 'House 909', syn: { kp: 51, kd: 0.34, ks: 5.2, kc: 0.5, st: 1900, hn: 1 } },
  {
    // Bumbo do microfone "mid", tocado mais leve: macio, como no jazz.
    id: 'jazz', nome: 'Jazz ao vivo', vol: { ...LIVE_VOL, kick: 1.3 }, cut: { kick: 0.5, snare: 0.6, ch: 0.25, oh: 0.6 },
    f: {
      ...live({
        kick: 'mid/kick/mid_kick_snoff_vl2_rr1.flac', snare: 'lofi/snare/lofi_snare_center_vl9.flac',
        ch: 'lofi/hh/lofi_hh_closed_vl3_rr1.flac', oh: 'lofi/hh/lofi_hh_half_vl2_rr1.flac', cow: cowbell,
      }),
      clap: claps,
    },
  },
  {
    // Bumbo do microfone "mid": redondo e limpo. O do microfone lo-fi tinha ruído de médios e chiado na cauda.
    id: 'lofi', nome: 'Lo-fi macio', vol: { ...LIVE_VOL, kick: 1.3 }, cut: { kick: 0.4, snare: 0.35, ch: 0.16, oh: 0.45 },
    f: {
      ...live({
        kick: 'mid/kick/mid_kick_snoff_vl3_rr1.flac', snare: 'lofi/snare/lofi_snare_muted_vl9.flac',
        ch: 'lofi/hh/lofi_hh_closed_vl2_rr1.flac', oh: 'lofi/hh/lofi_hh_half_vl2_rr1.flac', cow: cowbell,
      }),
      clap: claps,
    },
  },
  {
    // Bumbo captado pelo microfone da caixa: tem mais ataque, o "boom" seco do boom bap.
    id: 'boombap', nome: 'Boom bap', vol: { ...LIVE_VOL, kick: 1.3 }, cut: { kick: 0.35, snare: 0.4, ch: 0.2, oh: 0.5 },
    f: {
      ...live({
        kick: 'snaremic/kick/snaremic_kick_snoff_vl3_rr1.flac', snare: 'lofi/snare/lofi_snare_rimshot_vl8.flac',
        ch: 'lofi/hh/lofi_hh_closed_vl4_rr1.flac', oh: 'lofi/hh/lofi_hh_half_vl3_rr1.flac', cow: cowbell,
      }),
      clap: claps,
    },
  },
  {
    id: 'tr808', nome: 'TR-808',
    f: machine('TR-808/', { kick: 'kick/bd5050', snare: 'snare/sd5050', clap: 'clap/cp', ch: 'hihat-close/ch', oh: 'hihat-open/oh50', cow: 'cowbell/cb' }),
  },
  {
    id: 'lm2', nome: 'LM-2',
    f: machine('LM-2/', { kick: 'kick', snare: 'snare-m', clap: 'clap', ch: 'hhclosed', oh: 'hhopen', cow: 'cowbell' }),
  },
  {
    id: 'rz1', nome: 'Casio RZ-1',
    f: machine('Casio-RZ1/', { kick: 'kick', snare: 'snare', clap: 'clap', ch: 'hihat-closed', oh: 'hihat-open', cow: 'cowbell' }),
  },
  {
    // Bumbo de hardstyle de verdade (harddancewarrior, "Hardstyle Kick 249"): a cauda distorcida soa em Fá e é
    // afinada no tom do estilo. Palmas distorcidas (gunnbladez).
    id: 'hardraw', nome: 'Hardstyle', note: { kick: 28.9 }, cut: { kick: 0.42, clap: 0.4 },
    f: { kick: fs('415/415871_8216985'), clap: fs('353/353320_1603602') },
  },
  {
    // Jumpstyle dos anos 2000: bumbo de jump (smokum, "JUMP-038"), baixo reverso (zgump), stab de rave de um
    // Roland JX-3P no lead (modularsamples, acorde de Dó), palmas e chimbal aberto de 909 (ani_music, GRD-music-).
    id: 'jump2000', nome: 'Jump 2000', note: { kick: 34, rbass: 35, lead: 72 }, end: ['rbass'],
    cut: { kick: 0.4, clap: 0.35, oh: 0.3 }, vol: { lead: 0.8 },
    f: {
      kick: fs('111/111816_1301491'), rbass: fs('85/85057_377011'), lead: fs('307/307131_2050105'),
      clap: fs('165/165326_3008343'), oh: fs('414/414971_8070456'),
    },
  },
  {
    // Synthwave: LinnDrum (LM-2, domínio público) com a caixa de reverb cortado dos anos 80 (HenryRichard) e um
    // tom com reverb enorme (jannevse).
    id: 'synthwave', nome: 'Synthwave 80', cut: { snare: 0.5, tom: 0.9 }, vol: { snare: 1.1 },
    f: {
      ...machine('LM-2/', { kick: 'kick', clap: 'clap', ch: 'hhclosed', oh: 'hhopen', cow: 'cowbell' }),
      snare: fs('451/451654_8282364'), tom: fs('614/614412_5819399'),
    },
  },
  {
    // Drift phonk / funk brasileiro (CAT-FOX_ALEX): bumbo grande, caixa pisada e o cowbell distorcido do phonk
    // (em Lá). Palmas em camadas (aulix24) e um "hey" grave na linha de voz (metrostock99).
    id: 'phonk', nome: 'Drift phonk', cut: { kick: 0.55, cow: 0.6, clap: 0.35 }, vol: { cow: 0.9 },
    f: {
      kick: fs('860/860394_17675683'), snare: fs('829/829814_17675683'), cow: fs('849/849607_17675683'),
      clap: fs('858/858298_13691143'), vox: fs('345/345083_1256155'),
    },
  },
];
