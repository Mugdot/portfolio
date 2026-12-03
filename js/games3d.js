/* Games: a handheld console you can turn (drag) and switch on (click).
   Clicking zooms onto its screen, which becomes the game-select menu. */
import * as THREE from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const { $, $$, el, sfx } = MD;
const games = (MD.data.games || []).filter(g => g && g.title);
const wrap = $("#gb"), canvas = $("#gbCanvas"), hint = $("#gbHint"), loading = $("#gbLoading");
const lcd = $("#lcd"), exitBtn = $("#gbExit"), list = $("#gameList");
const SCREEN_MATERIAL = "Material.008";   // the dark green glass in the model

/* ---------- renderer / scene ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;

const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 100);
const key = new THREE.DirectionalLight(0xfff1e0, 2.4); key.position.set(-3, 5, 4);
const rim = new THREE.DirectionalLight(0x6f8cff, 2.2); rim.position.set(4, 2, -5);
const fill = new THREE.HemisphereLight(0xbfd0ff, 0x1a1208, 0.5);
scene.add(key, rim, fill);

const controls = new OrbitControls(camera, canvas);
controls.enableZoom = false;
controls.enablePan = false;
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.rotateSpeed = 0.9;
controls.autoRotate = !MD.reduceMotion;
controls.autoRotateSpeed = 1.4;
controls.addEventListener("start", () => { controls.autoRotate = false; hint.classList.add("is-faded"); });

function resize() {
  const w = wrap.clientWidth, h = wrap.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(wrap);
resize();

/* ---------- model ---------- */
const pivot = new THREE.Group();
scene.add(pivot);
let screen = null;          // { center, normal, w, h } in world space
let model = null;

new FBXLoader().load("assets/handheld/handheld.fbx", obj => {
  // plastic + glass materials instead of the exported Phong ones
  obj.traverse(o => {
    if (!o.isMesh) return;
    const conv = m => new THREE.MeshStandardMaterial({
      name: m.name, color: m.color, roughness: m.name === SCREEN_MATERIAL ? 0.12 : 0.42, metalness: 0,
      envMapIntensity: m.name === SCREEN_MATERIAL ? 1.4 : 1
    });
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
  });

  // center and size it to ~2 units
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const s = 2 / Math.max(size.x, size.y, size.z);
  obj.position.sub(center).multiplyScalar(s);
  obj.scale.setScalar(s);
  pivot.add(obj);
  pivot.updateMatrixWorld(true);
  model = obj;

  screen = measureScreen(obj);
  if (screen) {
    // stand it upright: the console's long axis (from its vertices) becomes "up", the screen faces the viewer
    const axis = longAxis(obj, screen.normal);
    if (axis.dot(new THREE.Vector3().subVectors(screen.center, new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3()))) < 0) axis.negate();
    const right = new THREE.Vector3().crossVectors(axis, screen.normal).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, axis, screen.normal)).invert();
    pivot.quaternion.copy(q);
    pivot.updateMatrixWorld(true);
    screen = measureScreen(obj);
  }
  // start on a 3/4 view of the front
  const front = screen ? screen.normal.clone() : new THREE.Vector3(0, 0, 1);
  const side = new THREE.Vector3().crossVectors(front, new THREE.Vector3(0, 1, 0)).normalize();
  home.pos = front.clone().multiplyScalar(5.2).addScaledVector(side, 1.4).add(new THREE.Vector3(0, 0.8, 0));
  camera.position.copy(home.pos);
  controls.target.set(0, 0, 0);
  controls.update();

  loading.hidden = true;
  wrap.classList.add("is-ready");
}, undefined, () => { loading.textContent = "COULDN'T LOAD THE CONSOLE"; });

// longest direction of the whole model, kept in the screen's plane (power iteration on the covariance)
function longAxis(root, normal) {
  const pts = [];
  root.traverse(o => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / 3000));
    for (let i = 0; i < p.count; i += step) pts.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).projectOnPlane(normal));
  });
  const m = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(pts.length);
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const p of pts) { const d = [p.x - m.x, p.y - m.y, p.z - m.z]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] += d[i] * d[j]; }
  let v = new THREE.Vector3(0, 1, 0).projectOnPlane(normal).normalize();
  for (let k = 0; k < 40; k++) {
    v = new THREE.Vector3(C[0][0] * v.x + C[0][1] * v.y + C[0][2] * v.z, C[1][0] * v.x + C[1][1] * v.y + C[1][2] * v.z, C[2][0] * v.x + C[2][1] * v.y + C[2][2] * v.z).normalize();
  }
  return v.projectOnPlane(normal).normalize();
}

// find the screen's centre, facing direction and size from its triangles
function measureScreen(root) {
  let found = null;
  root.traverse(o => {
    if (found || !o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const mi = mats.findIndex(m => m.name === SCREEN_MATERIAL);
    if (mi < 0) return;
    const g = o.geometry, pos = g.attributes.position, idx = g.index;
    const ranges = g.groups.length ? g.groups.filter(gr => gr.materialIndex === mi) : [{ start: 0, count: idx ? idx.count : pos.count }];
    const pts = [], n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const v = i => new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(o.matrixWorld);
    for (const r of ranges) for (let i = r.start; i < r.start + r.count; i += 3) {
      a.copy(v(i)); b.copy(v(i + 1)); c.copy(v(i + 2));
      n.add(new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a))); // area-weighted
      pts.push(a.clone(), b.clone(), c.clone());
    }
    if (!pts.length) return;
    const normal = n.normalize();
    const ctr = new THREE.Box3().setFromPoints(pts).getCenter(new THREE.Vector3());
    if (normal.dot(ctr) < 0) normal.negate();   // face outwards
    // extents in the screen plane
    const up = new THREE.Vector3(0, 1, 0).projectOnPlane(normal).normalize();
    if (up.lengthSq() < 0.1) up.set(0, 0, -1).projectOnPlane(normal).normalize();
    const right = new THREE.Vector3().crossVectors(up, normal).normalize();
    let minU = Infinity, maxU = -Infinity, minR = Infinity, maxR = -Infinity;
    for (const p of pts) {
      const d = p.clone().sub(ctr);
      const u = d.dot(up), rr = d.dot(right);
      minU = Math.min(minU, u); maxU = Math.max(maxU, u); minR = Math.min(minR, rr); maxR = Math.max(maxR, rr);
    }
    const center = ctr.clone().addScaledVector(up, (minU + maxU) / 2).addScaledVector(right, (minR + maxR) / 2);
    found = { center, normal, up, w: maxR - minR, h: maxU - minU };
  });
  return found;
}

/* ---------- click to switch on ---------- */
const home = { pos: new THREE.Vector3(0, 0.8, 5.2) };
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let downAt = null, zoomed = false, moving = false;
canvas.addEventListener("pointerdown", e => { downAt = { x: e.clientX, y: e.clientY }; MD.unlockAudio(); });
canvas.addEventListener("pointerup", e => {
  if (!downAt || zoomed || moving || !model) return;
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
  downAt = null;
  if (moved > 6) return;
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (ray.intersectObject(model, true).length) zoomIn();
});
canvas.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && !zoomed) { e.preventDefault(); zoomIn(); } });
canvas.tabIndex = 0;

const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function fly(toPos, toTarget, toUp, ms) {
  moving = true;
  const p0 = camera.position.clone(), t0 = controls.target.clone(), u0 = camera.up.clone(), start = performance.now();
  return new Promise(res => {
    const step = now => {
      const k = ease(Math.min(1, (now - start) / ms));
      camera.position.lerpVectors(p0, toPos, k);
      controls.target.lerpVectors(t0, toTarget, k);
      camera.up.lerpVectors(u0, toUp, k).normalize();
      camera.lookAt(controls.target);
      if (k < 1) requestAnimationFrame(step); else { moving = false; res(); }
    };
    requestAnimationFrame(step);
  });
}

let saved = null;
async function zoomIn() {
  if (!screen || zoomed) return;
  zoomed = true;
  sfx.select();
  controls.enabled = false; controls.autoRotate = false;
  hint.classList.add("is-faded");
  saved = { pos: camera.position.clone(), target: controls.target.clone() };
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const d = Math.min((screen.h / 2) / tanHalf, (screen.w / 2) / (tanHalf * camera.aspect)) * 0.92;
  await fly(screen.center.clone().addScaledVector(screen.normal, d), screen.center.clone(), screen.up.clone(), 1300);
  sfx.powerOn();
  lcd.hidden = false;
  requestAnimationFrame(() => lcd.classList.add("is-on"));
  exitBtn.hidden = false;
  showMenu();
}
async function zoomOut() {
  if (!zoomed || moving) return;
  sfx.select();
  lcd.classList.remove("is-on");
  exitBtn.hidden = true;
  await new Promise(r => setTimeout(r, 200));
  lcd.hidden = true;
  await fly(saved.pos, saved.target, new THREE.Vector3(0, 1, 0), 1100);
  controls.enabled = true;
  zoomed = false;
  canvas.focus({ preventScroll: true });
}
exitBtn.addEventListener("click", zoomOut);

/* ---------- the game-select screen ---------- */
let sel = 0, view = "menu";
games.forEach((g, i) => list.append(el("li", {}, el("button", {
  type: "button", role: "menuitem", text: g.title,
  onpointerover: () => select(i), onclick: () => { select(i, false); openGame(i); }
}))));
if (!games.length) list.append(el("li", { class: "lcd-screen__empty", text: "NO GAMES YET" }));
const btns = () => $$("button", list);
function select(i, sound = true) {
  const b = btns(); if (!b.length) return;
  const n = (i + b.length) % b.length;
  if (n !== sel && sound) sfx.blip(1320);
  sel = n;
  b.forEach((x, j) => x.classList.toggle("is-sel", j === sel));
  b[sel].focus({ preventScroll: true });
}
function showMenu() {
  view = "menu";
  $("#lcdMenu").hidden = false; $("#lcdGame").hidden = true;
  select(sel, false);
}
/* ---------- playable games (embedded) ---------- */
const gameBox = $("#gbGame"), frame = $("#gbFrame");
function playEmbed(g) {
  view = "playing";
  sfx.select();
  frame.title = g.title;
  frame.src = g.embed;
  gameBox.hidden = false;
  exitBtn.hidden = true;
  MD.bgm.hold(true);                       // the game has its own sound
  frame.addEventListener("load", () => frame.focus(), { once: true });
}
function stopEmbed() {
  if (view !== "playing") return;
  if (document.fullscreenElement) document.exitFullscreen();
  frame.removeAttribute("src");            // stops the game and its audio
  gameBox.hidden = true;
  exitBtn.hidden = false;
  MD.bgm.hold(false);
  showMenu();
}
$("#gameBack").addEventListener("click", stopEmbed);
$("#gameFull").addEventListener("click", () => (frame.requestFullscreen ? frame.requestFullscreen() : null));

function openGame(i) {
  const g = games[i]; if (!g) return;
  if (g.embed) return playEmbed(g);
  view = "game";
  sfx.select();
  $("#gTitle").textContent = g.title;
  $("#gMeta").textContent = [g.role, g.platform, g.year].filter(Boolean).join(" · ").toUpperCase();
  $("#gDesc").textContent = g.description || "COMING SOON";
  const link = $("#gLink");
  if (g.link) { link.href = g.link; link.hidden = false; } else link.hidden = true;
  $("#lcdMenu").hidden = true; $("#lcdGame").hidden = false;
  (g.link ? link : exitBtn).focus({ preventScroll: true });
}
addEventListener("keydown", e => {
  if (!zoomed || moving) return;
  const k = e.key.toLowerCase();
  if (view === "playing") { if (k === "escape") stopEmbed(); return; }   // keys inside the game stay in the game
  if (view === "menu") {
    if (k === "arrowdown") { e.preventDefault(); select(sel + 1); }
    else if (k === "arrowup") { e.preventDefault(); select(sel - 1); }
    else if (k === "enter" || k === "z") { e.preventDefault(); openGame(sel); }
    else if (k === "escape" || k === "x" || k === "backspace") { e.preventDefault(); zoomOut(); }
  } else if (k === "escape" || k === "x" || k === "backspace") { e.preventDefault(); sfx.select(); showMenu(); }
});

/* ---------- render only while on screen ---------- */
let visible = true;
new IntersectionObserver(([en]) => (visible = en.isIntersecting)).observe(wrap);
renderer.setAnimationLoop(() => {
  if (!visible) return;
  if (!moving && !zoomed) controls.update();
  renderer.render(scene, camera);
});
