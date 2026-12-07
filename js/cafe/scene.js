// Cena do café: luz, câmera, animação e cliques. Quem mostra e esconde é js/cafe/index.js.
import { T } from './three.js';
import { state, style, isOn, played, onMesa, on } from '../state.js';
import { isPlaying } from '../audio/sequencer.js';
import { inks } from '../ui/covers.js';
import { buildLight, mirrorFloor } from './light.js';
import { createLens } from './lens.js';
import { graniteDetail } from './textures.js';
import { createWalker } from './walk.js';
import { mergeStatic } from './merge.js';
import { createParticles } from './particles.js';
import { buildCovers } from './capas.js';
import { buildRoom, sway, swayAmp } from './room.js';
import { buildBar, TOP } from './bar.js';
import { buildShelf } from './shelf.js';

const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
let lite = false; // computador sem placa de vídeo: quase uma foto, para não atrapalhar o som
const still = () => lite || matchMedia('(prefers-reduced-motion:reduce)').matches;

export function createScene(canvas, { onPick, onHover, onDeck, onWalk, onCover, onCoverPick }) {
  let merged = null;
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // sombras calculadas só quando algo muda de lugar

  const scene = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, 0.05, 60);
  scene.background = new T.Color('#c9cccd');
  buildLight(scene, renderer);

  const room = buildRoom(scene), bar = buildBar(scene), shelf = buildShelf(scene);
  const shadows = () => (renderer.shadowMap.needsUpdate = true);
  const egg = buildCovers(scene, shadows);
  shelf.ready.then(shadows);
  const lens = createLens(renderer), mirror = mirrorFloor(room.floor, scene, graniteDetail());
  mirror.on = true;

  // ---- câmera: pose atual + leve olhar seguindo o ponteiro
  const V = (...a) => new T.Vector3(...a), pose = { p: V(), l: V() };
  let trip = null, look = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
  // Câmera seguindo o mouse (padrão). Desligada (tecla M), a câmera fica parada e o ponteiro fica livre pela tela.
  let follow = true;
  const UP = new T.Vector3(0, 1, 0), dir = new T.Vector3(), side = new T.Vector3();
  // Câmeras. Ambiente: na ponta do balcão, olhando o salão. Balcão: no lugar do DJ, de perto. Frente: do salão,
  // de frente para o balcão e a parede de discos. Livre: gira, aproxima e desloca com o mouse (ou o dedo).
  // Em tela em pé, todas sobem e recuam um pouco para caber mais.
  let shot = 'ambiente';
  const SHOTS = {
    ambiente: { wide: [[2.85, 1.75, 0.7], [-5, 0.95, -2]], tall: [[3.0, 1.85, 0.75], [-4.2, 0.85, -1.6]] },
    balcao: { wide: [[1.95, 1.62, -1.05], [-0.25, 1.02, 0.3]], tall: [[2.15, 1.85, -1.2], [-0.1, 0.95, 0.35]] },
    frente: { wide: [[0.1, 1.7, 4.4], [0.1, 1.3, -1.4]], tall: [[0.2, 1.9, 6.6], [0.2, 1.3, -1.4]] },
  };
  // Câmera livre: órbita em volta de um ponto (alvo), com distância, giro e inclinação.
  const orbit = { yaw: 0, pitch: 0.2, dist: 6, target: V() };
  const fromPose = () => {
    const d = pose.p.clone().sub(pose.l);
    orbit.target.copy(pose.l); orbit.dist = Math.min(14, Math.max(0.6, d.length()));
    orbit.yaw = Math.atan2(d.x, d.z); orbit.pitch = Math.asin(Math.max(-1, Math.min(1, d.y / d.length())));
  };
  const toPose = () => {
    const c = Math.cos(orbit.pitch), t = orbit.target;
    pose.l.copy(t);
    pose.p.set(t.x + Math.sin(orbit.yaw) * c * orbit.dist, t.y + Math.sin(orbit.pitch) * orbit.dist, t.z + Math.cos(orbit.yaw) * c * orbit.dist);
    // Fica dentro do salão: não atravessa vidro, paredes, forro nem o andar de cima do mezanino.
    const p = pose.p;
    p.x = Math.max(-10.1, Math.min(7.3, p.x)); p.z = Math.max(-5.9, Math.min(8.7, p.z));
    p.y = Math.max(0.2, Math.min(p.x < -2.8 && p.z < -0.8 ? 3.15 : 6.7, p.y));
  };
  const homePose = () => {
    if (shot === 'livre') return { p: pose.p.clone(), l: pose.l.clone() };
    if (shot === 'cliente') { const o = { p: V(), l: V() }; walker.pose(o); return o; }
    const [p, l] = SHOTS[shot][cam.aspect < 0.9 ? 'tall' : 'wide'];
    return { p: V(...p), l: V(...l) };
  };
  const deckX = 0.68, deckZ = 0.06; // centro da jog da esquerda (vista do salão) da controladora
  const go = (to, ms, via) => new Promise(done => {
    if (still() || !ms) { pose.p.copy(to.p); pose.l.copy(to.l); trip = null; return done(); }
    trip = { t0: performance.now(), ms, p0: pose.p.clone(), l0: pose.l.clone(), to, via, done };
  });
  const arrive = () => { pose.p.set(4.4, 2.5, 1.6); pose.l.set(-4, 0.7, -1.2); return go(homePose(), 3200); };
  // Mergulho no disco: sobe em cima do prato e desce até o selo encher a tela.
  const dive = async () => {
    aim = { x: 0, y: 0 };
    await go({ p: V(deckX, TOP + 0.75, 0.5), l: V(deckX, TOP + 0.07, deckZ) }, 1100);
    await go({ p: V(deckX, TOP + 0.3, deckZ + 0.01), l: V(deckX, TOP + 0.06, deckZ + 0.001) }, 600);
  };

  // ---- disco: sai da capa, voa até o prato
  let flight = null;
  const dress = (mesh, i) => { mesh.material[1].map = shelf.label(i); mesh.material[1].needsUpdate = true; };
  const setRecord = i => { dress(bar.decks[0].rec, i); bar.decks[0].rec.visible = true; };
  const play = i => new Promise(done => {
    if (still()) { setRecord(i); return done(); }
    flight?.done(false);
    dress(shelf.fly, i);
    shelf.fly.visible = true;
    flight = { t0: performance.now(), from: shelf.covers[i].getWorldPosition(V()), i, done };
  });
  bar.decks[1].rec.material[1].map = shelf.label(5);
  const spark = createParticles(scene, { disc: V(deckX, TOP + 0.1, deckZ), cups: bar.cups, cones: room.cones });
  // O que se mexe, muda de cor ou recebe clique fica de fora da junção dos objetos parados.
  const keep = o => o && (o.userData.keep = true);
  bar.decks.forEach(d => [d.plate, d.rec, d.light, d.arm].forEach(keep));
  bar.leds.forEach(l => keep(l.m));
  shelf.covers.forEach(keep); keep(shelf.fly);
  [...shelf.hits, ...bar.hits, ...egg.hits].forEach(o => { keep(o); keep(o.parent !== scene && o.userData.egg ? o.parent : null); });
  merged = new URLSearchParams(location.search).has('semjuntar') ? null : mergeStatic(scene); // ?semjuntar desliga, para comparar
  const tint = () => { const k = inks(style()); spark.ink(k.a, k.b, k.deep); };
  on('style', tint);
  tint();
  // Sem placa de vídeo (o navegador desenha no processador): começa direto no modo leve.
  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
  if (/swiftshader|llvmpipe|basic render|software/i.test(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '')) {
    lite = true; mirror.on = false; spark.show(false);
  }
  const landing = V(deckX, TOP + 0.087, deckZ);

  // ---- ponteiro
  const ray = new T.Raycaster(), pt = new T.Vector2(), hits = [...shelf.hits, ...bar.hits, ...egg.hits];
  let hover = null, down = null;
  const pick = e => {
    const r = canvas.getBoundingClientRect();
    pt.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pt, cam);
    const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; }; // capa ainda carregando não conta
    return ray.intersectObjects(hits, false).find(h => shown(h.object))?.object.userData || null;
  };
  // Câmera livre: arrastar gira, botão direito (ou Shift) desloca, roda aproxima. Toque: um dedo gira.
  let drag = null;
  const walker = createWalker(canvas);
  canvas.addEventListener('contextmenu', e => shot === 'livre' && e.preventDefault());
  canvas.addEventListener('pointermove', e => {
    if (shot === 'cliente' && drag && !trip && !walker.usesPointer(e.pointerId)) {
      walker.look(e.clientX - drag.x, e.clientY - drag.y);
      drag.x = e.clientX; drag.y = e.clientY;
      return;
    }
    if (shot === 'livre' && drag && !trip) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      if (drag.pan) {
        const k = orbit.dist * 0.0016, right = V(Math.cos(orbit.yaw), 0, -Math.sin(orbit.yaw));
        orbit.target.addScaledVector(right, -dx * k);
        orbit.target.y = Math.max(0.1, Math.min(6.5, orbit.target.y + dy * k));
      } else {
        orbit.yaw -= dx * 0.006;
        orbit.pitch = Math.max(-0.35, Math.min(1.45, orbit.pitch + dy * 0.005));
      }
      toPose();
      return;
    }
    if (trip) return;
    aim = follow ? { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 } : { x: 0, y: 0 };
    const h = pick(e);
    if (h !== hover) {
      hover = h; canvas.style.cursor = h ? 'pointer' : '';
      onHover(h && 'i' in h ? h.i : null);
      onCover?.(h && 'cover' in h ? egg.item(h.cover) : null);
    }
  });
  canvas.addEventListener('pointerleave', () => { hover = null; aim = { x: 0, y: 0 }; onHover(null); });
  canvas.addEventListener('pointerdown', e => {
    down = [e.clientX, e.clientY];
    if (shot === 'cliente') drag = { x: e.clientX, y: e.clientY };
    if (shot === 'livre') { drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey }; try { canvas.setPointerCapture(e.pointerId); } catch { /* o ponteiro já saiu */ } }
  });
  addEventListener('pointerup', () => (drag = null));
  canvas.addEventListener('wheel', e => {
    if (shot !== 'livre') return;
    e.preventDefault();
    orbit.dist = Math.min(14, Math.max(0.6, orbit.dist * Math.exp(e.deltaY * 0.001)));
    toPose();
  }, { passive: false });
  canvas.addEventListener('pointerup', e => {
    if (!down || trip || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 12) return;
    const h = pick(e);
    if (h && 'i' in h) onPick(h.i); else if (h?.deck) onDeck();
    else if (h?.egg) { const c = egg.next(); if (c) onCoverPick?.(c); }
    else if (h && 'cover' in h) onCoverPick?.(egg.item(h.cover));
  });

  // ---- a batida mexe na cena
  let kick = 0, level = 0, boost = 0;
  on('step', s => {
    if (s < 0) return;
    const hit = k => onMesa(k) && isOn(k, played(k, s));
    const boom = hit('kick') || hit('bass'), now = 0.35 * boom + 0.3 * (hit('snare') || hit('clap')) + 0.15 * (hit('ch') || hit('oh'));
    if (boom) kick = 1;
    level = Math.max(level, 0.3 + now);
    if (running && now && !flight && !still()) spark.beat(now, boom);
  });

  const off = new T.Color('#1c1d1f');
  let walkState = '';
  let running = false, last = 0, began = 0, ratio = lite ? 0.5 : Math.min(devicePixelRatio, 1.75);
  const BEST = ratio, FLOOR = Math.min(BEST, 0.85); // nunca desce abaixo disto: abaixo a imagem fica borrada
  let win = { t: 0, n: 0 }; // janela de 2 s para medir a média, em vez de reagir a cada engasgo
  function frame(now) {
    if (!running) return;
    if (lite) setTimeout(() => requestAnimationFrame(frame), 1500); else requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016), playing = isPlaying();
    // Computador sem fôlego: baixa a resolução aos poucos.
    last = now;
    // Qualidade automática: a cada 2 s olha a média. Abaixo de ~22 quadros por segundo, baixa um pouco a resolução
    // (até FLOOR); acima de ~45, volta a subir. Os primeiros segundos (carregando) não contam, nem a aba escondida.
    if (now - began > 3000 && !lite && !document.hidden) {
      if (!win.t) win = { t: now, n: 0 };
      win.n++;
      if (now - win.t > 2000) {
        const fps = (win.n * 1000) / (now - win.t);
        win = { t: 0, n: 0 };
        if (fps < 22 && ratio > FLOOR) { ratio = Math.max(FLOOR, ratio * 0.85); fit(); }
        else if (fps > 45 && ratio < BEST) { ratio = Math.min(BEST, ratio / 0.85); fit(); }
      }
    }
    tick(now, dt, playing);
    draw();
  }
  function draw() { mirror.render(renderer, cam); lens.render(scene, cam, performance.now()); }

  function tick(now, dt, playing) {
    if (shot === 'cliente' && !trip) {
      walker.aim(look.x, look.y);
      walker.update(dt, still()); walker.pose(pose);
      const w = walker.seated ? 'sentado' : walker.nearBench ? 'perto' : '';
      if (w !== walkState) { walkState = w; onWalk?.(w); }
    }
    if (trip) {
      const k = Math.min(1, (now - trip.t0) / trip.ms), e = ease(Math.max(0, k));
      pose.p.lerpVectors(trip.p0, trip.to.p, e); pose.l.lerpVectors(trip.l0, trip.to.l, e);
      if (k === 1) { const d = trip.done; trip = null; d(); }
    }
    const soft = 1 - Math.exp(-dt * 4), free = still() || shot === 'livre' || shot === 'cliente' ? 0 : 1;
    look.x += ((trip ? 0 : aim.x) - look.x) * soft; look.y += ((trip ? 0 : aim.y) - look.y) * soft;
    const reach = Math.min(1, pose.p.distanceTo(pose.l) / 6) * free;
    cam.position.copy(pose.p).add(V(look.x * 0.75 * reach, -look.y * 0.3 * reach, 0));
    // Nas câmeras fixas a cabeça também vira para onde o mouse está (até ~17° para os lados e ~9° para cima e baixo).
    const turn = shot === 'livre' || shot === 'cliente' ? 0 : 1;
    dir.copy(pose.l).sub(pose.p);
    if (turn) {
      dir.applyAxisAngle(UP, -look.x * 0.3);
      side.crossVectors(dir, UP).normalize();
      dir.applyAxisAngle(side, -look.y * 0.15);
    }
    cam.lookAt(pose.p.x + dir.x + look.x * 0.5 * reach, pose.p.y + dir.y - look.y * 0.22 * reach, pose.p.z + dir.z);

    boost *= Math.exp(-dt * 1.2);
    const spin = (playing ? dt * 3.49 : 0) + boost * dt; // 33⅓ rpm; boost = a jog acelerando ao entrar
    bar.decks[0].plate.rotation.y -= spin;
    bar.decks.forEach((d, i) => {
      const to = !i && playing && !flight ? -0.62 : 0;
      d.arm.rotation.y += (to - d.arm.rotation.y) * (1 - Math.exp(-dt * 5));
      d.light.material.color.set(!i && playing ? '#5ff7e6' : '#123b38'); // anel de LED da jog
    });
    shelf.covers.forEach(c => {
      const u = c.userData, to = u === hover ? 1 : u.i === state.si ? 0.45 : 0;
      u.lift += (to - u.lift) * (1 - Math.exp(-dt * 10));
      // A capa apontada (ou a do gênero atual) acende; ela continua apoiada no degrau.
      const face = c.material[4];
      if (face.map && face.emissiveMap !== face.map) { face.emissiveMap = face.map; face.needsUpdate = true; }
      face.emissiveIntensity = u.lift * 0.45;
    });
    if (flight) {
      const k = Math.min(1, (now - flight.t0) / 1250), e = ease(k), f = shelf.fly;
      f.position.lerpVectors(flight.from, landing, e);
      f.position.y += Math.sin(Math.PI * e) * 0.32 + (1 - e) * 0.05;
      f.rotation.set((1 - e) * 1.45, 0, 0);
      if (k === 1) { f.visible = false; setRecord(flight.i); const d = flight.done; flight = null; d(true); }
    }
    // Caixas e luzes do mixer seguem a batida.
    kick *= Math.exp(-dt * 9); level *= Math.exp(-dt * 6);
    room.cones.forEach(c => c.scale.set(1 + kick * 0.05, 1 + kick * 0.5, 1 + kick * 0.05));
    bar.leds.forEach(l => l.m.material.color.copy(playing && level * 7 > l.i ? l.on : off));
    sway.value = now / 1000;
    swayAmp.value = still() ? 0 : 1;
    egg.update(dt);
    if (!lite) spark.update(now, dt);
  }

  // Resolução do desenho, do reflexo e das partículas.
  function fit() {
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight, false);
    lens.size(innerWidth * ratio, innerHeight * ratio);
    mirror.size(innerWidth * ratio, innerHeight * ratio);
    spark.size(innerHeight * ratio * 1.2);
  }
  function resize() {
    cam.aspect = innerWidth / innerHeight;
    cam.fov = cam.aspect < 1 ? 62 : 50;
    cam.updateProjectionMatrix();
    fit();
    if (!trip && running) { const h = homePose(); pose.p.copy(h.p); pose.l.copy(h.l); }
  }
  addEventListener('resize', () => running && resize());

  return {
    // Prepara os materiais em segundo plano, para a tela não travar ao abrir.
    ready: shelf.ready.then(() => { renderer.setRenderTarget(lens.rt); const p = renderer.compileAsync(scene, cam); renderer.setRenderTarget(null); return p; }), arrive, dive, play, setRecord, refresh: shelf.refresh, busy: () => !!trip,
    run() { running = true; resize(); shadows(); last = began = performance.now(); win = { t: 0, n: 0 }; requestAnimationFrame(frame); },
    pause() { running = false; },
    spinUp() { boost = 40; },
    shot: () => shot,
    get follow() { return follow; },
    setFollow(v) { follow = v; if (!v) aim = { x: 0, y: 0 }; },
    seat() { walker.toggleSeat(); },
    setShot(name) {
      if (name === shot || !(SHOTS[name] || name === 'livre' || name === 'cliente')) return;
      shot = name;
      walker.enable(name === 'cliente');
      if (walkState) { walkState = ''; onWalk?.(''); }
      if (name === 'cliente') walker.start(); // entra pela porta da frente
      if (name === 'livre') { trip = null; fromPose(); return; } // começa de onde a câmera está
      if (running) go(homePose(), 1300); else { const h = homePose(); pose.p.copy(h.p); pose.l.copy(h.l); }
    },
    render() { tick(performance.now(), 0.016, isPlaying()); draw(); },
    pose, scene, egg, walker, merged: () => merged, // usados nos testes
  };
}
