// Cena do café: luz, câmera, animação e cliques. Quem mostra e esconde é js/cafe/index.js.
import { T } from './three.js';
import { state, style, isOn, played, onMesa, on } from '../state.js';
import { isPlaying } from '../audio/sequencer.js';
import { inks } from '../ui/covers.js';
import { buildLight, mirrorFloor } from './light.js';
import { createLens } from './lens.js';
import { graniteDetail } from './textures.js';
import { createParticles } from './particles.js';
import { buildEaster } from './easter.js';
import { buildRoom, sway, swayAmp } from './room.js';
import { buildBar, TOP } from './bar.js';
import { buildShelf } from './shelf.js';

const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
let lite = false; // computador sem placa de vídeo: quase uma foto, para não atrapalhar o som
const still = () => lite || matchMedia('(prefers-reduced-motion:reduce)').matches;

export function createScene(canvas, { onPick, onHover, onDeck }) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // sombras calculadas só quando algo muda de lugar

  const scene = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, 0.05, 60);
  scene.background = new T.Color('#c9cccd');
  buildLight(scene, renderer);

  const room = buildRoom(scene), bar = buildBar(scene), shelf = buildShelf(scene);
  const shadows = () => (renderer.shadowMap.needsUpdate = true);
  const egg = buildEaster(scene, shadows);
  shelf.ready.then(shadows);
  const lens = createLens(renderer), mirror = mirrorFloor(room.floor, scene, graniteDetail());
  mirror.on = true;

  // ---- câmera: pose atual + leve olhar seguindo o ponteiro
  const V = (...a) => new T.Vector3(...a), pose = { p: V(), l: V() };
  let trip = null, look = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
  // Duas câmeras. Ambiente: na ponta do balcão, olhando ao longo dele, com os toca-discos na frente e o salão
  // (mezanino, caixas, mármore) ao fundo. Balcão: atrás dele, no lugar do DJ, olhando de perto os toca-discos e o
  // expositor de discos. Em tela em pé, as duas sobem e recuam um pouco para caber mais.
  let shot = 'ambiente';
  const SHOTS = {
    ambiente: { wide: [[2.85, 1.75, 0.7], [-5, 0.95, -2]], tall: [[3.0, 1.85, 0.75], [-4.2, 0.85, -1.6]] },
    balcao: { wide: [[1.95, 1.62, -1.05], [-0.25, 1.02, 0.3]], tall: [[2.15, 1.85, -1.2], [-0.1, 0.95, 0.35]] },
  };
  const homePose = () => {
    const [p, l] = SHOTS[shot][cam.aspect < 0.9 ? 'tall' : 'wide'];
    return { p: V(...p), l: V(...l) };
  };
  const deckX = 0.6; // centro do prato do primeiro toca-discos
  const go = (to, ms, via) => new Promise(done => {
    if (still() || !ms) { pose.p.copy(to.p); pose.l.copy(to.l); trip = null; return done(); }
    trip = { t0: performance.now(), ms, p0: pose.p.clone(), l0: pose.l.clone(), to, via, done };
  });
  const arrive = () => { pose.p.set(4.4, 2.5, 1.6); pose.l.set(-4, 0.7, -1.2); return go(homePose(), 3200); };
  // Mergulho no disco: sobe em cima do prato e desce até o selo encher a tela.
  const dive = async () => {
    aim = { x: 0, y: 0 };
    await go({ p: V(deckX, TOP + 0.75, 0.5), l: V(deckX, TOP + 0.12, 0.02) }, 1500);
    await go({ p: V(deckX, TOP + 0.21, 0.03), l: V(deckX, TOP + 0.1, 0.021) }, 900);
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
  const spark = createParticles(scene, { disc: V(deckX, TOP + 0.15, 0.02), cups: bar.cups, cones: room.cones });
  const tint = () => { const k = inks(style()); spark.ink(k.a, k.b, k.deep); };
  on('style', tint);
  tint();
  // Sem placa de vídeo (o navegador desenha no processador): começa direto no modo leve.
  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
  if (/swiftshader|llvmpipe|basic render|software/i.test(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '')) {
    lite = true; mirror.on = false; spark.show(false);
  }
  const landing = V(deckX, TOP + 0.142, 0.02);

  // ---- ponteiro
  const ray = new T.Raycaster(), pt = new T.Vector2(), hits = [...shelf.hits, ...bar.hits, ...egg.hits];
  let hover = null, down = null;
  const pick = e => {
    const r = canvas.getBoundingClientRect();
    pt.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pt, cam);
    return ray.intersectObjects(hits, false)[0]?.object.userData || null;
  };
  canvas.addEventListener('pointermove', e => {
    if (trip) return;
    aim = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 };
    const h = pick(e);
    if (h !== hover) { hover = h; canvas.style.cursor = h ? 'pointer' : ''; onHover(h && 'i' in h ? h.i : null); }
  });
  canvas.addEventListener('pointerleave', () => { hover = null; aim = { x: 0, y: 0 }; onHover(null); });
  canvas.addEventListener('pointerdown', e => (down = [e.clientX, e.clientY]));
  canvas.addEventListener('pointerup', e => {
    if (!down || trip || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 12) return;
    const h = pick(e);
    if (h && 'i' in h) onPick(h.i); else if (h?.deck) onDeck(); else if (h?.egg) egg.next();
  });

  // ---- a batida mexe na cena
  let kick = 0, level = 0;
  on('step', s => {
    if (s < 0) return;
    const hit = k => onMesa(k) && isOn(k, played(k, s));
    const boom = hit('kick') || hit('bass'), now = 0.35 * boom + 0.3 * (hit('snare') || hit('clap')) + 0.15 * (hit('ch') || hit('oh'));
    if (boom) kick = 1;
    level = Math.max(level, 0.3 + now);
    if (running && now && !flight && !still()) spark.beat(now, boom);
  });

  const off = new T.Color('#1c1d1f');
  let running = false, last = 0, began = 0, slow = 0, ratio = lite ? 0.5 : Math.min(devicePixelRatio, 1.75);
  function frame(now) {
    if (!running) return;
    if (lite) setTimeout(() => requestAnimationFrame(frame), 1500); else requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016), playing = isPlaying();
    // Computador sem fôlego: baixa a resolução aos poucos.
    slow = now - last > 34 ? slow + Math.min(12, (now - last) / 34) : Math.max(0, slow - 1);
    last = now;
    if (now - began < 2500) slow = 0; // os primeiros quadros sempre engasgam
    if (slow > 25 && mirror.on) { mirror.on = false; slow = 0; } // primeiro abre mão do reflexo, depois da resolução
    else if (slow > 25 && ratio > 0.4) { ratio = Math.max(0.4, ratio * 0.75); slow = 0; fit(); }
    else if (slow > 50 && !lite) { lite = true; spark.show(false); if (trip) trip.ms = 1; if (flight) flight.t0 = 0; }
    tick(now, dt, playing);
    draw();
  }
  function draw() { mirror.render(renderer, cam); lens.render(scene, cam, performance.now()); }

  function tick(now, dt, playing) {
    if (trip) {
      const k = Math.min(1, (now - trip.t0) / trip.ms), e = ease(Math.max(0, k));
      pose.p.lerpVectors(trip.p0, trip.to.p, e); pose.l.lerpVectors(trip.l0, trip.to.l, e);
      if (k === 1) { const d = trip.done; trip = null; d(); }
    }
    const soft = 1 - Math.exp(-dt * 4), free = still() ? 0 : 1;
    look.x += ((trip ? 0 : aim.x) - look.x) * soft; look.y += ((trip ? 0 : aim.y) - look.y) * soft;
    const reach = Math.min(1, pose.p.distanceTo(pose.l) / 6) * free;
    cam.position.copy(pose.p).add(V(look.x * 0.75 * reach, -look.y * 0.3 * reach, 0));
    cam.lookAt(pose.l.x + look.x * 0.5 * reach, pose.l.y - look.y * 0.22 * reach, pose.l.z);

    const spin = playing ? dt * 3.49 : 0; // 33⅓ rpm
    bar.decks[0].plate.rotation.y -= spin;
    bar.decks.forEach((d, i) => {
      const to = !i && playing && !flight ? -0.62 : 0;
      d.arm.rotation.y += (to - d.arm.rotation.y) * (1 - Math.exp(-dt * 5));
      d.light.material.color.set(!i && playing ? '#ff4a2e' : '#4a1a12');
    });
    shelf.covers.forEach(c => {
      const u = c.userData, to = u === hover ? 1 : u.i === state.si ? 0.55 : 0;
      u.lift += (to - u.lift) * (1 - Math.exp(-dt * 10));
      // Disco apontado (ou o do gênero atual) sobe um pouco no expositor.
      c.position.set(u.home.x, u.home.y + u.lift * 0.09, u.home.z + u.lift * 0.05);
      c.rotation.x = -0.08 + u.lift * 0.08;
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
    run() { running = true; resize(); shadows(); last = began = performance.now(); requestAnimationFrame(frame); },
    pause() { running = false; },
    shot: () => shot,
    setShot(name) { if (!SHOTS[name] || name === shot) return; shot = name; if (running) go(homePose(), 1300); else { const h = homePose(); pose.p.copy(h.p); pose.l.copy(h.l); } },
    render() { tick(performance.now(), 0.016, isPlaying()); draw(); },
    pose, scene, egg, // usados nos testes
  };
}
