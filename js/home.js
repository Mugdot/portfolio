/* Home: a CRT on the floor of a dark room under one spotlight.
   1s after it appears the camera moves into the screen, the TV powers on,
   the logo plays and the menu takes over. */
import * as THREE from "three";
import { ColladaLoader } from "three/addons/loaders/ColladaLoader.js";

const { $, $$, sfx, sleep, fmt } = MD;
MD.fillSite(); MD.bindSound(); MD.grain(); MD.timecode();

const screenEl = $("#screen"), canvas = $("#gl"), loader = $("#loader"), pct = $("#loadPct");
const skipBtn = $("#skipBtn"), stopBtn = $("#stopBtn"), pressBtn = $("#pressPlay");
const staticFx = MD.noise($("#static"), { w: 220, h: 165, fps: 30 });
const reel = MD.data.showreel || {};
let run = 0;
const setState = s => (screenEl.dataset.state = s);

// browsers only allow sound after a click or key press
addEventListener("pointerdown", () => MD.unlockAudio(), { once: true });
addEventListener("keydown", () => MD.unlockAudio(), { once: true });

/* =====================================================================
   The TV picture (HTML), shown once the camera is inside the screen
   ===================================================================== */
async function tvOn(id, { flash = false } = {}) {
  screenEl.classList.add("is-on");
  if (flash) { screenEl.classList.add("is-flash"); sfx.powerOn(); }
  staticFx.start();
  setState("static");
  sfx.static(0.5);
  await sleep(flash ? 650 : 450); if (id !== run) return;
  screenEl.classList.remove("is-flash");
  setState("blue");
  await sleep(700); if (id !== run) return;
  if (!MD.audioReady() && !MD.muted) {
    // ask for one click so the jingle can play
    pressBtn.hidden = false; pressBtn.focus();
    await new Promise(res => pressBtn.addEventListener("click", res, { once: true }));
    if (id !== run) return;
    pressBtn.hidden = true;
    MD.unlockAudio();
  }
  setState("logo");
  sfx.jingle();
  await sleep(3700); if (id !== run) return;
  showMenu();
}

function showMenu() {
  stop3D();
  pressBtn.hidden = true;
  screenEl.classList.add("is-on");
  screenEl.classList.remove("is-flash");
  staticFx.start();
  setState("menu");
  openList("main");
  sessionStorage.setItem("md-seen", "1");
  MD.bgm.start();
  skipBtn.hidden = true;
  loader.classList.add("is-done");
  if (MD.audioReady()) sfx.humStart();
}
function skip() { run++; MD.unlockAudio(); showMenu(); }

/* ---------- menu ---------- */
const lists = { main: $("#menuMain"), archive: $("#menuArchive") };
let current = "main", sel = 0;
const items = () => $$("button, a", lists[current]);
function openList(name) {
  current = name;
  lists.main.hidden = name !== "main";
  lists.archive.hidden = name !== "archive";
  select(0, false);
}
function select(i, sound = true) {
  const its = items();
  sel = (i + its.length) % its.length;
  its.forEach((b, j) => b.classList.toggle("is-sel", j === sel));
  if (screenEl.dataset.state === "menu") its[sel].focus({ preventScroll: true });
  if (sound) sfx.blip(1040);
}
function activate(elm) {
  sfx.select();
  const act = elm.dataset.action;
  if (act === "play") return playReel();
  if (act === "archive") return openList("archive");
  if (act === "back") return openList("main");
  if (elm.hasAttribute("data-go")) {
    screenEl.classList.add("is-glitch");
    sfx.static(0.4);
    setTimeout(() => { location.href = elm.getAttribute("href"); }, 380);
  }
}
Object.values(lists).forEach(list => {
  list.addEventListener("pointerover", e => {
    const b = e.target.closest("button, a"); if (!b) return;
    const i = items().indexOf(b);
    if (i > -1 && i !== sel) select(i);
  });
  list.addEventListener("click", e => {
    const b = e.target.closest("button, a"); if (!b) return;
    e.preventDefault(); activate(b);
  });
});
addEventListener("keydown", e => {
  const st = screenEl.dataset.state;
  if (st === "menu") {
    if (e.key === "ArrowDown") { e.preventDefault(); select(sel + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); select(sel - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(items()[sel]); }
    else if ((e.key === "Escape" || e.key === "Backspace") && current === "archive") { e.preventDefault(); sfx.select(); openList("main"); }
  } else if (st === "reel") {
    if (e.key === "Escape") stopReel();
    else if (e.key === " ") { e.preventDefault(); toggleReel(); }
  }
});

/* ---------- showreel ---------- */
const video = $("#reelVideo"), reelEmpty = $("#reelEmpty"), reelOsd = $("#reelOsd"), reelTime = $("#reelTime"), reelBar = $("#reelBar");
function playReel() {
  setState("reel");
  stopBtn.hidden = false;
  if (reel.file) {
    reelEmpty.hidden = true;
    if (!video.src) { video.src = reel.file; if (reel.poster) video.poster = reel.poster; }
    video.currentTime = 0;
    video.play().catch(() => {});
    sfx.humStop();
  } else {
    reelEmpty.hidden = false;
    screenEl.classList.add("is-nosig");
    reelOsd.textContent = "STOP ■";
    sfx.static(0.5);
  }
  stopBtn.focus();
}
function toggleReel() { if (reel.file) video.paused ? video.play() : video.pause(); }
function stopReel() {
  if (screenEl.dataset.state !== "reel") return;
  video.pause();
  screenEl.classList.remove("is-nosig");
  stopBtn.hidden = true;
  setState("menu"); select(0, false);
  if (MD.audioReady()) sfx.humStart();
}
video.addEventListener("play", () => (reelOsd.textContent = "PLAY ▶"));
video.addEventListener("pause", () => (reelOsd.textContent = "PAUSE ❚❚"));
video.addEventListener("timeupdate", () => {
  reelTime.textContent = `${fmt(video.currentTime)} / ${fmt(video.duration)}`;
  reelBar.style.width = `${(video.currentTime / video.duration) * 100 || 0}%`;
});
video.addEventListener("ended", stopReel);
video.controls = true;   // the browser's own player controls, nothing drawn over the footage
skipBtn.addEventListener("click", skip);
stopBtn.addEventListener("click", stopReel);

/* =====================================================================
   The dark room (three.js)
   ===================================================================== */
let renderer = null, scene, camera, rafId = 0, running = false;
let tvScreenMat = null, screenGlow = null, beam = null, dust = null, spot = null;
const staticCanvas = document.createElement("canvas");
staticCanvas.width = 220; staticCanvas.height = 165;
const staticCtx = staticCanvas.getContext("2d");
const staticImg = staticCtx.createImageData(220, 165);
let staticTex = null;

const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function concreteTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#7a7a78"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { // blotches
    const r = Math.random() * 26 + 4, x = Math.random() * 512, y = Math.random() * 512, v = 100 + Math.random() * 40 | 0;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, `rgba(${v},${v},${v - 2},.08)`); grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const d = g.getImageData(0, 0, 512, 512); // fine grain
  for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - 0.5) * 26; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeBeam(from, to, angle) {
  const len = from.distanceTo(to);
  const radius = Math.tan(angle) * len;
  const geo = new THREE.ConeGeometry(radius, len, 96, 1, true);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { apex: { value: from.clone() }, len: { value: len }, strength: { value: 0 } },
    vertexShader: `varying vec3 vPos; varying vec3 vN;
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vPos = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 apex; uniform float len; uniform float strength; varying vec3 vPos; varying vec3 vN;
      void main(){
        float t = clamp(distance(vPos, apex) / len, 0.0, 1.0);
        float edge = pow(abs(dot(vN, normalize(cameraPosition - vPos))), 2.0);
        float a = edge * mix(0.55, 0.12, t) * strength;
        gl_FragColor = vec4(vec3(1.0, 0.95, 0.88) * a, a);
      }`
  });
  const cone = new THREE.Mesh(geo, mat);
  cone.position.copy(from).add(to).multiplyScalar(0.5);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), from.clone().sub(to).normalize());
  return cone;
}

function makeDust(center, radius, height) {
  const n = 420, pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * radius;
    pos[i * 3] = center.x + Math.cos(a) * r; pos[i * 3 + 1] = Math.random() * height; pos[i * 3 + 2] = center.z + Math.sin(a) * r;
    seed[i] = Math.random() * 100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const sprite = document.createElement("canvas"); sprite.width = sprite.height = 32;
  const sg = sprite.getContext("2d"), grd = sg.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(1, "rgba(255,255,255,0)");
  sg.fillStyle = grd; sg.fillRect(0, 0, 32, 32);
  const mat = new THREE.PointsMaterial({ size: 0.55, map: new THREE.CanvasTexture(sprite), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xfff1e0 });
  const pts = new THREE.Points(geo, mat);
  pts.userData = { seed, base: pos.slice(), height };
  return pts;
}

function start3D() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch { return skip(); }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x000000, 0.0022);
  camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 1, 4000);

  const conc = concreteTexture(); conc.repeat.set(14, 14);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshStandardMaterial({ color: 0x9a9a98, map: conc, roughness: 0.93, metalness: 0 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const conc2 = concreteTexture(); conc2.repeat.set(10, 3);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(2400, 700), new THREE.MeshStandardMaterial({ color: 0x6d6d6c, map: conc2, roughness: 0.96 }));
  wall.position.set(0, 350, -170); wall.receiveShadow = true; scene.add(wall);

  scene.add(new THREE.HemisphereLight(0x8a9bb0, 0x000000, 0.035));

  const lightPos = new THREE.Vector3(0, 230, 140), lightTarget = new THREE.Vector3(0, 0, -6);
  const angle = 0.38;
  spot = new THREE.SpotLight(0xffecd6, 0, 0, angle, 0.55, 2);
  spot.position.copy(lightPos); spot.target.position.copy(lightTarget);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.bias = -0.0002; spot.shadow.normalBias = 0.04;
  spot.shadow.camera.near = 60; spot.shadow.camera.far = 600;
  scene.add(spot, spot.target);

  beam = makeBeam(lightPos, lightTarget, angle * 0.92);
  scene.add(beam);
  dust = makeDust(lightTarget, 70, 220);
  scene.add(dust);

  // the screen's own glow once it powers on
  screenGlow = new THREE.PointLight(0x9fb4ff, 0, 160, 2);
  scene.add(screenGlow);

  staticTex = new THREE.CanvasTexture(staticCanvas);
  staticTex.colorSpace = THREE.SRGBColorSpace;

  const manager = new THREE.LoadingManager();
  manager.onProgress = (_, loaded, total) => { pct.textContent = `${Math.round((loaded / total) * 100)}%`; };
  const tl = new THREE.TextureLoader(manager);
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const tex = (name, srgb) => {
    const t = tl.load(`assets/tv/${name}.jpg`);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    return t;
  };
  const mats = {};
  for (const m of ["TVfront", "TVback", "TVScreen"]) {
    const orm = tex(`${m}_orm`);
    mats[m] = new THREE.MeshStandardMaterial({
      map: tex(`${m}_albedo`, true), normalMap: tex(`${m}_normal`),
      aoMap: orm, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1
    });
  }
  tvScreenMat = mats.TVScreen;
  tvScreenMat.emissive = new THREE.Color(0xffffff);
  tvScreenMat.emissiveMap = staticTex;
  tvScreenMat.emissiveIntensity = 0;

  let tv = null;
  new ColladaLoader(manager).load("assets/tv/tv.dae", collada => {
    tv = collada.scene;
    tv.traverse(o => {
      if (!o.isMesh) return;
      // no manufacturer branding on the set
      if (o.name === "Logo" || o.parent?.name === "Logo") { o.visible = false; return; }
      const name = (Array.isArray(o.material) ? o.material[0] : o.material)?.name || "";
      o.material = mats[["TVScreen", "TVback", "TVfront"].find(k => name.includes(k))] || mats.TVfront;
      o.castShadow = true; o.receiveShadow = true;
    });
    scene.add(tv);
  }, undefined, () => skip());

  manager.onLoad = () => { if (tv) setupShot(tv); };
  manager.onError = () => {};

  addEventListener("resize", onResize);
}

function onResize() {
  if (!renderer) return;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight, false);
}

let shot = null;
function setupShot(tv) {
  // stand the TV on the floor, centered under the light
  tv.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(tv);
  const c = box.getCenter(new THREE.Vector3());
  tv.position.x -= c.x; tv.position.z -= c.z; tv.position.y -= box.min.y;
  tv.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(tv);
  const tvSize = box.getSize(new THREE.Vector3());

  // the screen, measured while the set is still square to the camera
  const scr = tv.getObjectByName("Screen");
  const sBox = new THREE.Box3().setFromObject(scr);
  const sSize = sBox.getSize(new THREE.Vector3());
  const sCenterLocal = tv.worldToLocal(new THREE.Vector3((sBox.min.x + sBox.max.x) / 2, (sBox.min.y + sBox.max.y) / 2, sBox.max.z));

  // turn it a little, like it was dropped there
  tv.rotation.y = -0.22;
  tv.updateMatrixWorld(true);
  const sCenter = tv.localToWorld(sCenterLocal.clone());
  const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(tv.quaternion);
  // low and in front, so it lights the floor without a hotspot on the glass
  screenGlow.position.copy(sCenter).addScaledVector(normal, 30); screenGlow.position.y = 4;

  shot = { tvSize, sSize, sCenter, normal };
  frameShot();

  canvas.classList.add("is-visible");
  loader.classList.add("is-done");
  running = true;
  loop(performance.now());
  intro();
}

function frameShot() {
  const { tvSize, sSize, sCenter, normal } = shot;
  const aspect = innerWidth / innerHeight;
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  // wide shot: the TV and the pool of light, framed for this window
  const look = new THREE.Vector3(0, tvSize.y * 0.42, 0);
  const dist = Math.max(aspect < 1 ? 120 : 230, (tvSize.x * (aspect < 1 ? 1.5 : 2.3)) / (2 * tanHalf * aspect));
  shot.startLook = look;
  shot.startPos = new THREE.Vector3(dist * 0.16, tvSize.y * 0.95 + dist * 0.12, dist);
  // close-up: the tube fills the whole window (the visible opening is ~80% of the screen mesh)
  const openW = sSize.x * 0.7, openH = sSize.y * 0.7;
  const d = Math.min(openH / 2 / tanHalf, openW / 2 / (tanHalf * aspect)) * 0.97;
  shot.endLook = sCenter.clone();
  shot.endPos = sCenter.clone().addScaledVector(normal, d);
  if (!shot.moving) { camera.position.copy(shot.startPos); camera.lookAt(look); }
}

async function intro() {
  const id = run;
  // the light clicks on
  for (const v of [0.35, 0, 1]) { spot.intensity = 210000 * v; beam.material.uniforms.strength.value = 0.09 * v; await sleep(70 + Math.random() * 60); }
  dust.material.opacity = 0.45;
  if (MD.audioReady()) sfx.clunk();
  await sleep(1000);
  if (id !== run) return;
  await zoomIn(id);
  if (id !== run) return;
  // hand over from the 3D tube to the full-window picture
  tvOn(id);
  await sleep(400);
  stop3D();
}

function zoomIn(id) {
  return new Promise(resolve => {
    const t0 = performance.now(), dur = 2600;
    shot.moving = true;
    const look = new THREE.Vector3();
    let powered = false;
    const step = now => {
      if (id !== run) return resolve();
      const t = Math.min(1, (now - t0) / dur), e = ease(t);
      camera.position.lerpVectors(shot.startPos, shot.endPos, e);
      look.lerpVectors(shot.startLook, shot.endLook, e);
      camera.lookAt(look);
      if (t > 0.55) {
        const p = Math.min(1, (t - 0.55) / 0.35);
        tvScreenMat.emissiveIntensity = 0.9 * p;
        if (!powered) { powered = true; sfx.powerOn(); }
      }
      if (t < 1) requestAnimationFrame(step); else resolve();
    };
    requestAnimationFrame(step);
  });
}

function drawStatic() {
  const d = staticImg.data;
  for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255 | 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
  staticCtx.putImageData(staticImg, 0, 0);
  staticTex.needsUpdate = true;
}

function loop(now) {
  if (!running) return;
  rafId = requestAnimationFrame(loop);
  const { seed, base, height } = dust.userData, p = dust.geometry.attributes.position.array, s = now / 1000;
  for (let i = 0; i < seed.length; i++) {
    p[i * 3] = base[i * 3] + Math.sin(s * 0.2 + seed[i]) * 2;
    p[i * 3 + 1] = (base[i * 3 + 1] + s * 1.2 + Math.sin(s * 0.3 + seed[i]) * 2) % height;
    p[i * 3 + 2] = base[i * 3 + 2] + Math.cos(s * 0.17 + seed[i]) * 2;
  }
  dust.geometry.attributes.position.needsUpdate = true;
  if (tvScreenMat.emissiveIntensity > 0) drawStatic();
  if (!shot.moving) { // tiny handheld drift while we wait
    camera.position.set(shot.startPos.x + Math.sin(s * 0.5) * 0.8, shot.startPos.y + Math.sin(s * 0.7) * 0.5, shot.startPos.z);
    camera.lookAt(shot.startLook);
  }
  renderer.render(scene, camera);
}

function stop3D() {
  if (!renderer) return;
  running = false;
  cancelAnimationFrame(rafId);
  removeEventListener("resize", onResize);
  canvas.style.display = "none";
  renderer.dispose();
  renderer = null;
}

/* ---------- go ---------- */
// The intro plays on every visit and every reload. Only "◀ MENU" from another page
// (which links to index.html#menu) goes straight to the menu.
const navType = (performance.getEntriesByType("navigation")[0] || {}).type;
const returning = location.hash === "#menu" && navType !== "reload";
if (location.hash) history.replaceState(null, "", location.pathname + location.search);
if (returning || MD.reduceMotion) showMenu();
else start3D();

addEventListener("resize", () => { if (shot && !shot.moving && renderer) frameShot(); });
