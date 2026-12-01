// Cena do café: luz, câmera, animação e cliques. Quem mostra e esconde é js/cafe/index.js.
import { T, box } from './three.js';
import { state, isOn, played, onMesa, stepDur, on } from '../state.js';
import { isPlaying } from '../audio/sequencer.js';
import { buildRoom } from './room.js';
import { buildBar, TOP } from './bar.js';
import { buildShelf } from './shelf.js';

const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
let lite = false; // computador sem placa de vídeo: quase uma foto, para não atrapalhar o som
const still = () => lite || matchMedia('(prefers-reduced-motion:reduce)').matches;

// Reflexos: uma salinha de luz (janela grande à esquerda, forro claro) vira o mapa de ambiente.
function environment(renderer) {
  const s = new T.Scene(), put = (w, h, d, x, y, z, color) => {
    const m = new T.Mesh(box(w, h, d), new T.MeshBasicMaterial({ color }));
    m.position.set(x, y, z); s.add(m);
  };
  s.background = new T.Color('#8f9190');
  put(0.2, 6, 14, -8, 3, 0, new T.Color(5, 5.3, 5.6)); put(14, 0.2, 10, 0, 6, 0, '#d8d8d6');
  put(16, 0.2, 16, 0, -2, 0, '#57585a'); put(3, 0.2, 1, 3, 5.5, 1, new T.Color(6, 5.6, 5));
  const p = new T.PMREMGenerator(renderer), t = p.fromScene(s, 0.03).texture;
  p.dispose();
  return t;
}

export function createScene(canvas, { onPick, onHover, onDeck }) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // sombras calculadas só quando algo muda de lugar
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;

  const scene = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, 0.05, 60);
  scene.background = new T.Color('#c9cccd');
  scene.environment = environment(renderer);
  scene.environmentIntensity = 0.55;
  scene.add(new T.HemisphereLight('#f4f7fa', '#77746f', 0.75));
  const sun = new T.DirectionalLight('#fff6e8', 2.1);
  sun.position.set(-7.5, 8, 7.5); sun.target.position.set(-1, 0.6, -1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 7, top: 8, bottom: -7, near: 1, far: 30 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 5;
  scene.add(sun, sun.target);

  const room = buildRoom(scene), bar = buildBar(scene), shelf = buildShelf(scene);
  const shadows = () => (renderer.shadowMap.needsUpdate = true);
  shelf.ready.then(shadows);

  // ---- câmera: pose atual + leve olhar seguindo o ponteiro
  const V = (...a) => new T.Vector3(...a), pose = { p: V(), l: V() };
  let trip = null, look = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
  // Em tela em pé a câmera recua para caber o balcão.
  const homePose = () => {
    const a = cam.aspect, back = a < 1.35 ? (1.35 - a) * 5.2 : 0;
    return { p: V(a < 0.9 ? -0.5 : -1.9, 1.72 + back * 0.06, 5 + back), l: V(a < 0.9 ? -0.6 : -0.95, 1.3, -1) };
  };
  const deckX = -1.67;
  const go = (to, ms, via) => new Promise(done => {
    if (still() || !ms) { pose.p.copy(to.p); pose.l.copy(to.l); trip = null; return done(); }
    trip = { t0: performance.now(), ms, p0: pose.p.clone(), l0: pose.l.clone(), to, via, done };
  });
  const arrive = () => { pose.p.set(-6.2, 2.0, 9.6); pose.l.set(-2.6, 1.5, -1.5); return go(homePose(), 3600); };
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
    flight = { t0: performance.now(), from: shelf.covers[i].userData.home.clone(), i, done };
  });
  bar.decks[1].rec.material[1].map = shelf.label(5);
  const landing = V(deckX, TOP + 0.142, 0.02);

  // ---- ponteiro
  const ray = new T.Raycaster(), pt = new T.Vector2(), hits = [...shelf.hits, ...bar.hits];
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
    if (h && 'i' in h) onPick(h.i); else if (h?.deck) onDeck();
  });

  // ---- a batida mexe na cena
  let kick = 0, level = 0;
  on('step', s => {
    if (s < 0) return;
    const hit = k => onMesa(k) && isOn(k, played(k, s));
    if (hit('kick') || hit('bass')) kick = 1;
    level = Math.max(level, 0.3 + 0.35 * hit('kick') + 0.3 * (hit('snare') || hit('clap')) + 0.15 * (hit('ch') || hit('oh')));
  });

  const off = new T.Color('#1c1d1f');
  let running = false, last = 0, beat = 0, slow = 0, ratio = Math.min(devicePixelRatio, 1.75);
  function frame(now) {
    if (!running) return;
    if (lite) setTimeout(() => requestAnimationFrame(frame), 1500); else requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016), playing = isPlaying();
    // Computador sem fôlego: baixa a resolução aos poucos.
    slow = now - last > 34 ? slow + Math.min(12, (now - last) / 34) : Math.max(0, slow - 1);
    last = now;
    if (slow > 25 && ratio > 0.4) { ratio = Math.max(0.4, ratio * 0.75); slow = 0; renderer.setPixelRatio(ratio); }
    else if (slow > 50 && !lite) { lite = true; if (trip) trip.ms = 1; if (flight) flight.t0 = 0; }
    tick(now, dt, playing);
    renderer.render(scene, cam);
  }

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
      c.position.set(u.home.x, u.home.y + u.lift * 0.035, u.home.z + u.lift * 0.09);
      c.rotation.x = -0.14 + u.lift * 0.14;
    });
    if (flight) {
      const k = Math.min(1, (now - flight.t0) / 1250), e = ease(k), f = shelf.fly;
      f.position.lerpVectors(flight.from, landing, e);
      f.position.y += Math.sin(Math.PI * e) * 0.32 + (1 - e) * 0.05;
      f.rotation.set((1 - e) * 1.45, 0, 0);
      if (k === 1) { f.visible = false; setRecord(flight.i); const d = flight.done; flight = null; d(true); }
    }
    // DJ e clientes balançam a cabeça no tempo; caixas e luzes do mixer seguem o bumbo.
    if (playing) beat += dt / (stepDur() * 4);
    const nod = playing ? Math.abs(Math.sin(beat * Math.PI)) : 0;
    [bar.dj, ...room.people].forEach((p, i) => {
      p.head.rotation.x += (p.tilt + nod * (i ? 0.07 : 0.15) - p.head.rotation.x) * (1 - Math.exp(-dt * 14));
      p.body.rotation.z = playing ? Math.sin(beat * Math.PI + i) * 0.012 : 0;
    });
    kick *= Math.exp(-dt * 9); level *= Math.exp(-dt * 6);
    room.cones.forEach(c => c.scale.set(1 + kick * 0.05, 1 + kick * 0.5, 1 + kick * 0.05));
    bar.leds.forEach(l => l.m.material.color.copy(playing && level * 7 > l.i ? l.on : off));
    bar.steam.forEach(s => {
      const u = s.userData, k = (now / 4200 + u.ph) % 1;
      s.position.set(u.x + Math.sin(k * 5 + u.ph * 9) * 0.012, u.y + k * 0.24, u.z);
      s.scale.setScalar(0.04 + k * 0.1);
      s.material.opacity = Math.sin(k * Math.PI) * 0.22;
    });
  }

  function resize() {
    cam.aspect = innerWidth / innerHeight;
    cam.fov = cam.aspect < 1 ? 46 : 44;
    cam.updateProjectionMatrix();
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight, false);
    if (!trip && running) { const h = homePose(); pose.p.copy(h.p); pose.l.copy(h.l); }
  }
  addEventListener('resize', () => running && resize());

  return {
    // Prepara os materiais em segundo plano, para a tela não travar ao abrir.
    ready: shelf.ready.then(() => renderer.compileAsync(scene, cam)), arrive, dive, play, setRecord, refresh: shelf.refresh, busy: () => !!trip,
    run() { running = true; resize(); shadows(); last = performance.now(); requestAnimationFrame(frame); },
    pause() { running = false; },
    render() { tick(performance.now(), 0.016, isPlaying()); renderer.render(scene, cam); },
    pose,
  };
}
