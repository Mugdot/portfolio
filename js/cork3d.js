/* VISUAL SCRIPT: a 3D cork board. The three lined papers pinned bottom-left are the scripts
   (A Deal With The Devil, Duplicity, 3y344n3y3, in content order). Hover one and it lifts off the
   cork; click it and its logline opens, with "Read more" going on to the script (or a coming-soon
   note). The board leans a little with the mouse. If 3D can't run, the paper sheets stay instead. */
import * as THREE from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";

const MD = window.MD || {};
const host = document.getElementById("cork");
const PAPERS = ["Paper_Long", "Paper_Medium", "Paper_Short"];   // left to right on the board
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

async function start() {
  const scripts = MD.scripts;
  if (!host || !scripts || !scripts.items.length) return;
  const canvas = host.querySelector("canvas");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff6ea, 0x3a2c20, 1.6));
  const key = new THREE.DirectionalLight(0xfff1dc, 1.6); key.position.set(-60, 90, 160); scene.add(key);
  const camera = new THREE.PerspectiveCamera(24, 1, 1, 4000);

  const loader = new THREE.TextureLoader();
  const tex = (url, sharp) => loader.loadAsync(url).then(t => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (sharp) { t.magFilter = THREE.NearestFilter; }
    return t;
  });
  const blank = "data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=";
  const manager = new THREE.LoadingManager();
  manager.setURLModifier(u => /\.(png|jpe?g|tga|bmp)$/i.test(u) ? blank : u);   // we bring our own textures
  const [fbx, atlas, polaroid] = await Promise.all([
    new FBXLoader(manager).loadAsync("assets/cork/board.fbx"),
    tex("assets/cork/board-atlas.webp"), tex("assets/cork/polaroid.webp"),
  ]);

  const matFor = name => {
    if (/pin/i.test(name)) return new THREE.MeshStandardMaterial({ color: 0xc8342b, roughness: 0.35, metalness: 0.05 });
    const map = /polaroid/i.test(name) ? polaroid : atlas;
    return new THREE.MeshStandardMaterial({ map, roughness: 0.85, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide });
  };
  fbx.traverse(o => {
    if (!o.isMesh) return;
    if (/wall|newspaper|^Paper_(Tape|Clip|Pin)$/i.test(o.name)) { o.visible = false; return; }   // no wall; the two printed posters (and what held them up) are taken down
    o.material = Array.isArray(o.material) ? o.material.map(m => matFor(m.name)) : matFor(o.material.name);
  });

  // centre the board at the origin
  const board = fbx.getObjectByName("CorkBoard");
  fbx.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(board), centre = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const rig = new THREE.Group(); scene.add(rig);
  fbx.position.sub(centre); rig.add(fbx);
  fbx.updateMatrixWorld(true);

  // the three script papers
  const papers = PAPERS.map((name, i) => {
    const mesh = fbx.getObjectByName(name);
    if (!mesh || !scripts.items[i]) return null;
    const p = mesh.parent, wp = mesh.getWorldPosition(new THREE.Vector3());
    const up = p.worldToLocal(wp.clone().add(new THREE.Vector3(0, 0, 1))).sub(p.worldToLocal(wp.clone()));
    return { i, mesh, home: mesh.position.clone(), q: mesh.quaternion.clone(), s: mesh.scale.clone(), up, axis: up.clone().normalize(), lift: 0, liftTo: 0 };
  }).filter(Boolean);
  if (!papers.length) throw new Error("script papers not found in the board model");

  const fit = () => {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, 0, Math.max((size.y * 0.56) / t, (size.x * 0.56) / (t * camera.aspect)));
    camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
  };
  fit(); new ResizeObserver(fit).observe(host);

  /* ---------- pointer: lean + hover + click ---------- */
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let hovered = null;
  const hit = e => {
    const b = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(papers.map(p => p.mesh), false)[0];
    return h ? papers.find(p => p.mesh === h.object) : null;
  };
  const setHover = p => {
    hovered = p;
    papers.forEach(q => { q.liftTo = q === p ? 1 : 0; });
    canvas.style.cursor = p ? "pointer" : "";
  };
  host.addEventListener("pointermove", e => {
    const b = host.getBoundingClientRect();
    lean.tx = ((e.clientX - b.left) / b.width) * 2 - 1;
    lean.ty = ((e.clientY - b.top) / b.height) * 2 - 1;
    setHover(hit(e));
  });
  host.addEventListener("pointerleave", () => { lean.tx = lean.ty = 0; setHover(null); });
  canvas.addEventListener("click", e => {
    const p = hit(e);
    if (p) scripts.showLogline(p.i, srBtns[p.i]);
  });

  // keyboard / screen-reader buttons, one per paper
  const sr = host.querySelector(".cork__sr");
  const srBtns = papers.map(p => {
    const b = document.createElement("button"); b.type = "button"; b.className = "sr-only";
    b.textContent = `Read the logline for ${scripts.items[p.i].title}`;
    b.addEventListener("focus", () => setHover(p)); b.addEventListener("blur", () => setHover(null));
    b.addEventListener("click", () => scripts.showLogline(p.i, b));
    sr.append(b); return b;
  });

  /* ---------- frame loop ---------- */
  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(host);
  const tilt = new THREE.Quaternion();
  renderer.setAnimationLoop(now => {
    if (!visible) return;
    const t = now / 1000;
    lean.x += (lean.tx - lean.x) * 0.07; lean.y += (lean.ty - lean.y) * 0.07;
    rig.rotation.y = lean.x * 0.12;
    rig.rotation.x = lean.y * 0.08;
    papers.forEach((p, k) => {
      p.lift += (p.liftTo - p.lift) * 0.16;
      const flutter = reduce ? 0 : Math.sin(t * 5 + k) * 0.012 * p.lift;
      p.mesh.position.copy(p.home).addScaledVector(p.up, p.lift * 2.4);
      tilt.setFromAxisAngle(p.axis, p.lift * (k % 2 ? 0.035 : -0.035) + flutter);
      p.mesh.quaternion.copy(p.q).premultiply(tilt);
      p.mesh.scale.copy(p.s).multiplyScalar(1 + p.lift * 0.04);
    });
    renderer.render(scene, camera);
  });

  host.classList.add("is-ready");
  const hint = host.querySelector(".cork__hint");
  if (hint) hint.textContent = "Click a script on the board to read its logline";
  document.getElementById("gallery")?.setAttribute("hidden", "");
}

start().catch(err => {
  console.warn("Cork board unavailable, keeping the paper sheets:", err);
  if (host) host.hidden = true;
});
