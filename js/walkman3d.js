/* MUSIC: a real 3D Walkman. It lies tilted on the desk; click it and it straightens up and switches on,
   showing the first music video (CRY). The ◀ ▶ ▲ ▼ ring, BACK and OPTION buttons on the player skip
   through the thumbnails, and the centre ►II button (or the screen) zooms into the screen and plays the
   video. The model's own texture is used untouched, so the SONY and WALKMAN logos stay as they are;
   only the screen shows our picture. If 3D can't run, the player hides and the grid below still works. */
import * as THREE from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const MD = window.MD || {}, data = window.PORTFOLIO || {};
const host = document.getElementById("walkman");
const items = (data.audio || []).filter(a => a && a.video);
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const tween = (ms, fn, e = ease) => new Promise(res => {
  if (reduce) { fn(1); return res(); }
  const t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / ms); fn(e(k)); k < 1 ? requestAnimationFrame(step) : res(); };
  requestAnimationFrame(step);
});

// where things are on the player's face texture (assets/walkman/diffuse.png, 454 × 946 px)
const TEX_W = 454, TEX_H = 946;
const RING = { x: 252, y: 704, inner: 58, outer: 134 };
const BACK = { x: 144, y: 621, r: 44 }, OPTION = { x: 359, y: 621, r: 44 };   // measured by clicking the model
// the part of the screen texture (576 × 1280) that shows on the glass: v 0.208 → 0.807
const SCR_W = 576, SCR_H = 1280, SCR = { x: 0, y: Math.round((1 - 0.807) * SCR_H), w: SCR_W, h: Math.round(0.599 * SCR_H) };

async function start() {
  if (!host || !items.length) return;
  const view = host.querySelector(".walkman__view"), canvas = host.querySelector("canvas"), hint = host.querySelector(".walkman__hint");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200);
  const key = new THREE.SpotLight(0xfff1dc, 60, 0, 0.6, 0.6, 1.6); key.position.set(-3, 6, 7); scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0x8fa6ff, 0.8); rim.position.set(5, -2, -3); scene.add(rim);

  // load the model; its image paths point at the artist's machine, so send them to our copies
  const blank = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
  const manager = new THREE.LoadingManager();
  manager.setURLModifier(u => /diffuse/i.test(u) ? "assets/walkman/diffuse.png" : /normal/i.test(u) ? "assets/walkman/normal.png" : /\.(png|jpe?g)$/i.test(u) ? blank : u);
  const fbx = await new FBXLoader(manager).loadAsync("assets/walkman/walkman.fbx");
  const mesh = fbx.getObjectByName("Listen!");               // the model has two players; keep this one
  if (!mesh) throw new Error("Walkman mesh not found");
  const geo = mesh.geometry;

  // body: the original texture, sharp and untouched (logos and printed labels stay as they are)
  const tl = new THREE.TextureLoader();
  const [diffuse, normal] = await Promise.all([tl.loadAsync("assets/walkman/diffuse.png"), tl.loadAsync("assets/walkman/normal.png")]);
  diffuse.colorSpace = THREE.SRGBColorSpace; diffuse.anisotropy = normal.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const body = new THREE.MeshStandardMaterial({ map: diffuse, normalMap: normal, roughness: 0.42, metalness: 0.1 });

  // screen: a canvas we draw on
  const scr = document.createElement("canvas"); scr.width = SCR_W; scr.height = SCR_H;
  const g = scr.getContext("2d");
  const scrTex = new THREE.CanvasTexture(scr); scrTex.colorSpace = THREE.SRGBColorSpace; scrTex.anisotropy = body.map.anisotropy;
  const glass = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: scrTex, emissiveIntensity: 0, roughness: 0.12, metalness: 0 });
  mesh.material = [].concat(mesh.material).map(m => (/listen/i.test(m.name) ? glass : body));

  // turn the player so its face looks at us and its top points up, worked out from the screen's own layout
  const uv = geo.attributes.uv, P = geo.attributes.position, index = geo.index;
  const sg = geo.groups.find(gr => [].concat(mesh.material)[gr.materialIndex] === glass && gr.count >= 6);
  const vi = k => (index ? index.getX(k) : k);
  const [a, b, c] = [0, 1, 2].map(j => vi(sg.start + j));
  const p0 = new THREE.Vector3().fromBufferAttribute(P, a), e1 = new THREE.Vector3().fromBufferAttribute(P, b).sub(p0), e2 = new THREE.Vector3().fromBufferAttribute(P, c).sub(p0);
  const du1 = uv.getX(b) - uv.getX(a), dv1 = uv.getY(b) - uv.getY(a), du2 = uv.getX(c) - uv.getX(a), dv2 = uv.getY(c) - uv.getY(a);
  const r = 1 / (du1 * dv2 - du2 * dv1);
  const T = e1.clone().multiplyScalar(dv2).addScaledVector(e2, -dv1).multiplyScalar(r).normalize();
  const B0 = e2.clone().multiplyScalar(du1).addScaledVector(e1, -du2).multiplyScalar(r);
  const N = new THREE.Vector3().crossVectors(T, B0).normalize(), B = new THREE.Vector3().crossVectors(N, T).normalize();
  const basis = new THREE.Matrix4().makeBasis(T, B, N).invert();
  geo.applyMatrix4(basis);
  geo.computeBoundingBox();
  const centre = geo.boundingBox.getCenter(new THREE.Vector3()); geo.translate(-centre.x, -centre.y, -centre.z); geo.computeBoundingBox();
  const size = geo.boundingBox.getSize(new THREE.Vector3());
  mesh.position.set(0, 0, 0); mesh.rotation.set(0, 0, 0); mesh.scale.setScalar(1);
  const pivot = new THREE.Group(); pivot.add(mesh); scene.add(pivot);
  key.target.position.set(0, 0, 0);

  // poses: lying tilted on the desk, and straightened up facing you
  const straight = new THREE.Quaternion();
  const tilted = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.95, 0.5, 0.55));
  pivot.quaternion.copy(tilted);
  const fitDist = () => (size.y * 0.57) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) + size.z;
  const camHome = new THREE.Vector3();

  function resize() {
    const w = view.clientWidth, h = view.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    camHome.set(0, 0, fitDist()); if (!zoomed) camera.position.copy(camHome);
  }

  // ---- screen drawing
  const imgs = items.map(it => { if (!it.thumb) return null; const im = new Image(); im.src = it.thumb; im.onload = () => on && draw(); return im; });
  const fontsReady = document.fonts ? Promise.all(["40px VT323", "700 52px 'Space Grotesk'"].map(f => document.fonts.load(f))).catch(() => {}) : Promise.resolve();
  let on = false, idx = 0, slide = 0, slideFrom = 0, flash = 0;
  const fitText = (text, font, size, max) => { let s = size; do { g.font = font.replace("{s}", s); s -= 2; } while (g.measureText(text).width > max && s > 16); };
  function drawCard(i, dx) {
    const it = items[i], x = SCR.x + 24 + dx, w = SCR.w - 48, th = Math.round(w * 9 / 16), ty = SCR.y + 92;
    g.fillStyle = "#000"; g.fillRect(x, ty, w, th);
    const im = imgs[i];
    if (im && im.complete && im.naturalWidth) {
      const k = Math.max(w / im.naturalWidth, th / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k;
      g.save(); g.beginPath(); g.rect(x, ty, w, th); g.clip(); g.drawImage(im, x + (w - iw) / 2, ty + (th - ih) / 2, iw, ih); g.restore();
    }
    g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 2; g.strokeRect(x + 1, ty + 1, w - 2, th - 2);
    // the play badge over the thumbnail
    g.fillStyle = "rgba(0,0,0,.55)"; g.beginPath(); g.arc(x + w / 2, ty + th / 2, 46, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x + w / 2 - 14, ty + th / 2 - 22); g.lineTo(x + w / 2 + 24, ty + th / 2); g.lineTo(x + w / 2 - 14, ty + th / 2 + 22); g.closePath(); g.fill();
    g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = "#f4f6ff";
    fitText(it.title || "Untitled", "700 {s}px 'Space Grotesk', sans-serif", 72, w);
    g.fillText(it.title || "Untitled", x, ty + th + 84);
    const sub = [it.subtitle, it.category].filter(Boolean).join(" · ").toUpperCase();
    g.fillStyle = "#c9bfae"; fitText(sub, "{s}px VT323, monospace", 54, w); g.fillText(sub, x, ty + th + 140);
  }
  function draw() {
    g.fillStyle = "#000"; g.fillRect(0, 0, SCR_W, SCR_H);
    if (on) {
      const grd = g.createLinearGradient(0, SCR.y, 0, SCR.y + SCR.h); grd.addColorStop(0, "#141a2e"); grd.addColorStop(1, "#07080d");
      g.fillStyle = grd; g.fillRect(SCR.x, SCR.y, SCR.w, SCR.h);
      // header
      g.fillStyle = "#1d2a5c"; g.fillRect(SCR.x, SCR.y, SCR.w, 64);
      g.font = "46px VT323, monospace"; g.textBaseline = "middle"; g.fillStyle = "#e8ecff";
      g.textAlign = "left"; g.fillText("♪ MUSIC VIDEOS", SCR.x + 22, SCR.y + 34);
      g.textAlign = "right"; g.fillText(`${String(idx + 1).padStart(2, "0")}/${String(items.length).padStart(2, "0")}`, SCR.x + SCR.w - 22, SCR.y + 34);
      // the card, sliding when you skip
      g.save(); g.beginPath(); g.rect(SCR.x, SCR.y + 64, SCR.w, SCR.h - 64); g.clip();
      if (slide) { drawCard(slideFrom, slide * SCR.w); drawCard(idx, slide * SCR.w - Math.sign(slide) * SCR.w); }
      else drawCard(idx, 0);
      g.restore();
      // position dots and controls hint
      const dy = SCR.y + SCR.h - 118, gap = 30, x0 = SCR.x + SCR.w / 2 - (items.length - 1) * gap / 2;
      items.forEach((_, i) => { g.fillStyle = i === idx ? "#5ff2d2" : "rgba(255,255,255,.25)"; g.beginPath(); g.arc(x0 + i * gap, dy, i === idx ? 8 : 6, 0, Math.PI * 2); g.fill(); });
      g.font = "46px VT323, monospace"; g.textAlign = "center"; g.fillStyle = "rgba(232,236,255,.75)";
      g.fillText("◀ ▶  SKIP      ►II  WATCH", SCR.x + SCR.w / 2, SCR.y + SCR.h - 58);
    }
    if (flash) { g.fillStyle = `rgba(235,242,255,${flash})`; g.fillRect(SCR.x, SCR.y, SCR.w, SCR.h); }
    scrTex.needsUpdate = true;
  }

  // ---- actions
  let busy = false, zoomed = false;
  const setHint = t => { if (hint) hint.textContent = t; };
  async function wake() {
    if (on || busy) return; busy = true;
    MD.sfx && MD.sfx.blip(660);
    const q0 = pivot.quaternion.clone();
    await tween(900, t => pivot.quaternion.slerpQuaternions(q0, straight, t));
    await fontsReady;
    on = true; glass.emissiveIntensity = 1;
    await tween(380, t => { flash = 1 - t; draw(); }, x => x);
    flash = 0; draw();
    setHint("Skip with ◀ ▶ on the player · press the centre ►II button to watch");
    host.classList.add("is-on"); busy = false;
  }
  let slideTok = 0;
  async function skip(dir) {
    if (!on || zoomed) return;
    MD.sfx && MD.sfx.blip(dir > 0 ? 1180 : 980);
    slideFrom = idx; idx = (idx + dir + items.length) % items.length;
    const tok = ++slideTok;                                // a quick second press just starts the next slide
    await tween(260, t => { if (tok === slideTok) { slide = -dir * t; draw(); } });
    if (tok === slideTok) { slide = 0; draw(); }
  }
  async function play() {
    if (!on || busy || zoomed) return; busy = true;
    MD.sfx && MD.sfx.blip(1400);
    // zoom into the screen until it fills the view, then the video takes over
    const from = camera.position.clone(), to = new THREE.Vector3(0, screenCentreY, size.z / 2 + size.y * 0.55);
    zoomed = true;
    await tween(650, t => camera.position.lerpVectors(from, to, t));
    const it = items[idx];
    if (MD.openVideo) MD.openVideo({ file: it.video, thumb: it.thumb, title: [it.title, it.subtitle].filter(Boolean).join(" - "), description: it.description });
    const lb = document.getElementById("lightbox");
    const back = async () => { await tween(600, t => camera.position.lerpVectors(to, camHome, t)); zoomed = false; busy = false; };
    if (lb && !lb.hidden) new MutationObserver((_, mo) => { if (lb.hidden) { mo.disconnect(); back(); } }).observe(lb, { attributes: true, attributeFilter: ["hidden"] });
    else back();
  }

  // centre of the screen glass, in the model's straightened space
  let screenCentreY = 0;
  { const bb = new THREE.Box3(); const v = new THREE.Vector3();
    for (let k = sg.start; k < sg.start + sg.count; k++) bb.expandByPoint(v.fromBufferAttribute(P, vi(k)));
    screenCentreY = bb.getCenter(v).y; }

  // ---- clicking the player
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const hitAt = e => {
    const rc = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObject(mesh, false)[0] || null;
  };
  const control = hit => {
    if (!hit) return null;
    const mats = [].concat(mesh.material);
    if (mats[hit.face.materialIndex] === glass) return "play";
    const n = hit.face.normal.clone().transformDirection(mesh.matrixWorld);
    if (n.z < 0.6 || !hit.uv) return null;                     // only the front face has buttons
    const x = hit.uv.x * TEX_W, y = (1 - hit.uv.y) * TEX_H;
    if (Math.hypot(x - BACK.x, y - BACK.y) < BACK.r) return "prev";
    if (Math.hypot(x - OPTION.x, y - OPTION.y) < OPTION.r) return "next";
    const d = Math.hypot(x - RING.x, y - RING.y);
    if (d < RING.inner) return "play";
    if (d < RING.outer) { const ang = Math.atan2(y - RING.y, x - RING.x); return Math.abs(ang) < Math.PI / 4 || ang > Math.PI / 4 && ang < 3 * Math.PI / 4 ? "next" : "prev"; }   // right / down → next, left / up → back
    return null;
  };
  canvas.addEventListener("pointermove", e => {
    const hit = hitAt(e);
    canvas.style.cursor = hit && (!on || control(hit)) ? "pointer" : "";
  });
  canvas.addEventListener("click", e => {
    const hit = hitAt(e);
    if (!hit) return;
    if (!on) return wake();
    const c = control(hit);
    if (c) press(c);
  });
  function press(c) {
    if (c === "play") return play();
    if (!on) return wake();
    skip(c === "next" ? 1 : -1);
  }
  // keyboard / screen-reader buttons
  host.querySelectorAll("[data-wm]").forEach(btn => btn.addEventListener("click", async () => { if (!on) await wake(); press(btn.dataset.wm); }));

  // ---- loop (only while on screen)
  let visible = true, t0 = performance.now();
  new IntersectionObserver(es => (visible = es[0].isIntersecting)).observe(view);
  new ResizeObserver(resize).observe(view);
  resize(); draw();
  const loop = now => {
    requestAnimationFrame(loop);
    if (!visible) return;
    const t = (now - t0) / 1000;
    pivot.position.y = Math.sin(t * 1.2) * size.y * (on ? 0.006 : 0.012);
    if (!on && !busy) pivot.rotation.z += Math.sin(t * 0.8) * 0.0006;
    renderer.render(scene, camera);
  };
  requestAnimationFrame(loop);
  host.classList.add("is-ready");
  MD.walkman = { wake, skip, play, get index() { return idx; } };
}

start().catch(err => {
  console.warn("3D Walkman unavailable", err);
  if (host) host.hidden = true;
});
