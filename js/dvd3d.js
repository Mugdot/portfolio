/* VIDEOS: two DVD cases stand side by side. Move the mouse and they lean a little (never far enough
   to see the back). Click a case and it comes forward and opens like a book, with a disc in each half;
   click a disc and it lifts, spins and the video opens in the player. The case model is a single closed
   shell, so it is cut along its seam here: the front cover becomes a lid hinged at the spine, and plain
   trays are added inside each half for the discs to sit on. If 3D can't run, the old tape list stays. */
import * as THREE from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const MD = window.MD || {}, data = window.PORTFOLIO || {};
const host = document.getElementById("dvds");
const vids = (data.videos || []).filter(v => v && v.file);
const byTitle = (re, not) => vids.find(v => re.test(v.title || "") && !(not && not.test(v.title || "")));

const CASES = [
  { name: "RSM corporate videos", cover: "assets/dvd/cover-rsm.jpg", plastic: 0xf2f2f0, tray: 0xe4e4e2,
    discs: [{ tex: "assets/dvd/disc-rsm-1.jpg", video: byTitle(/michelle/i) },
            { tex: "assets/dvd/disc-rsm-2.jpg", video: byTitle(/capital/i) }] },
  { name: "A Deal With The Devil", cover: "assets/dvd/cover-devil.jpg", plastic: 0x141518, tray: 0x1b1c20,
    discs: [{ tex: "assets/dvd/disc-trailer.jpg", label: "assets/dvd/label-trailer.png", video: byTitle(/deal with the devil/i) && byTitle(/trailer/i) },
            { tex: "assets/dvd/disc-film.jpg", label: "assets/dvd/label-film.png", video: byTitle(/deal with the devil/i, /trailer/i) }] },
];

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const tween = (ms, fn, e = ease) => new Promise(res => {
  if (reduce) { fn(1); return res(); }
  const t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / ms); fn(e(k)); k < 1 ? requestAnimationFrame(step) : res(); };
  requestAnimationFrame(step);
});
const lerp = (a, b, k) => a + (b - a) * k;

// model space (cm): length along x (±9.48), thickness along y (±0.7, front cover at +y), width along z (spine at -6.74)
const HINGE_Z = -6.45;          // the lid is cut off here, leaving the spine with the base
const DISC_Z = 0.25;            // disc centre across the width
const SPREAD = 9.6;             // closed cases sit this far either side of centre (world units)

/* Cut a non-indexed geometry with a plane function, keeping the part where fn(p) >= 0. */
function clip(geo, fn) {
  const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv;
  const groups = geo.groups.length ? geo.groups : [{ start: 0, count: P.count, materialIndex: 0 }];
  const pos = [], nor = [], uv = [], out = [];
  const V = i => ({ p: new THREE.Vector3().fromBufferAttribute(P, i), n: new THREE.Vector3().fromBufferAttribute(N, i), u: new THREE.Vector2().fromBufferAttribute(U, i) });
  const mix = (a, b, t) => ({ p: a.p.clone().lerp(b.p, t), n: a.n.clone().lerp(b.n, t).normalize(), u: a.u.clone().lerp(b.u, t) });
  for (const g of groups) {
    const start = pos.length / 3;
    for (let i = g.start; i < g.start + g.count; i += 3) {
      const tri = [V(i), V(i + 1), V(i + 2)], d = tri.map(v => fn(v.p)), poly = [];
      for (let k = 0; k < 3; k++) {
        const a = tri[k], b = tri[(k + 1) % 3], da = d[k], db = d[(k + 1) % 3];
        if (da >= 0) poly.push(a);
        if ((da >= 0) !== (db >= 0)) poly.push(mix(a, b, da / (da - db)));
      }
      for (let k = 1; k + 1 < poly.length; k++) for (const v of [poly[0], poly[k], poly[k + 1]]) {
        pos.push(v.p.x, v.p.y, v.p.z); nor.push(v.n.x, v.n.y, v.n.z); uv.push(v.u.x, v.u.y);
      }
    }
    const count = pos.length / 3 - start;
    if (count) out.push({ start, count, materialIndex: g.materialIndex });
  }
  const res = new THREE.BufferGeometry();
  res.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  res.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  res.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  out.forEach(g => res.addGroup(g.start, g.count, g.materialIndex));
  return res;
}
const bake = mesh => {
  let g = mesh.geometry.clone();
  if (g.index) g = g.toNonIndexed();
  return g.applyMatrix4(mesh.matrixWorld);
};

async function start() {
  if (!host || !vids.length) return;
  const canvas = host.querySelector("canvas");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight(0xfff4e8, 1.5); key.position.set(-14, 18, 30); scene.add(key);
  const rim = new THREE.DirectionalLight(0xdfe8ff, 0.5); rim.position.set(20, -6, 12); scene.add(rim);
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 400);

  const texLoader = new THREE.TextureLoader();
  const tex = url => texLoader.loadAsync(url).then(t => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
  });
  // the model points at its original game artwork; we use our own textures, so skip those files
  const blank = "data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=";
  const manager = new THREE.LoadingManager();
  manager.setURLModifier(u => /\.(png|jpe?g|tga|bmp)$/i.test(u) ? blank : u);
  const fbx = await new FBXLoader(manager).loadAsync("assets/dvd/case.fbx");
  fbx.updateMatrixWorld(true);
  const caseMesh = fbx.getObjectByName("Case"), discMesh = fbx.getObjectByName("Cylinder");
  if (!caseMesh || !discMesh) throw new Error("dvd model is missing parts");

  const shell = bake(caseMesh);
  const lidGeo = clip(clip(shell, p => p.y), p => p.z - HINGE_Z);
  const baseGeos = [clip(shell, p => -p.y), clip(clip(shell, p => p.y), p => HINGE_Z - p.z)];
  const discGeo = bake(discMesh); discGeo.translate(0, 0, -13.9);   // the model leaves the disc beside the case

  const covers = await Promise.all(CASES.map(c => tex(c.cover)));
  const discTex = await Promise.all(CASES.flatMap(c => c.discs.map(d => tex(d.tex))));
  const labelTex = await Promise.all(CASES.flatMap(c => c.discs.map(d => d.label ? tex(d.label) : null)));
  const discEdge = new THREE.MeshPhysicalMaterial({ color: 0xd9dde2, metalness: 1, roughness: 0.14,
    iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [180, 720] });
  const discHub = new THREE.MeshBasicMaterial({ visible: false });   // the centre hole: let the tray hub show through

  const toWorld = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));

  const rigs = CASES.map((c, ci) => {
    const plastic = new THREE.MeshPhysicalMaterial({ color: c.plastic, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35 });
    const art = new THREE.MeshPhysicalMaterial({ map: covers[ci], roughness: 0.55, clearcoat: 1, clearcoatRoughness: 0.1 });
    const mats = [plastic, art];
    const trayMat = new THREE.MeshStandardMaterial({ color: c.tray, roughness: 0.6 });

    const rig = new THREE.Group(), inner = new THREE.Group();
    inner.quaternion.copy(toWorld); rig.add(inner); scene.add(rig);
    baseGeos.forEach(g => inner.add(new THREE.Mesh(g, mats)));

    const pivot = new THREE.Group(); pivot.position.z = HINGE_Z; inner.add(pivot);
    const lid = new THREE.Group(); lid.position.z = -HINGE_Z; pivot.add(lid);
    lid.add(new THREE.Mesh(lidGeo, mats));

    // inside trays with a centre hub, one per half
    const tray = (parent, y, flip) => {
      const t = new THREE.Mesh(new THREE.BoxGeometry(18.4, 0.08, 12.7), trayMat);
      t.position.set(0, y, 0.15); parent.add(t);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.34, 40), trayMat);
      hub.position.set(0, y + (flip ? -0.17 : 0.17), DISC_Z); parent.add(hub);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.07, 8, 60), trayMat);
      ring.rotation.x = Math.PI / 2; ring.position.set(0, y + (flip ? -0.05 : 0.05), DISC_Z); parent.add(ring);
    };
    tray(inner, -0.56, false);
    tray(lid, 0.56, true);

    // discs: [0] sits in the lid (left when open), [1] in the base (right when open)
    const discs = c.discs.map((d, di) => {
      const holder = new THREE.Group(), spin = new THREE.Group();
      const art = new THREE.MeshPhysicalMaterial({ map: discTex[ci * 2 + di], roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.2 });
      const mesh = new THREE.Mesh(discGeo, [art, discEdge, discHub]);
      // a solid stand-in for clicks, so the centre hole still counts as the disc
      const hitbox = new THREE.Mesh(new THREE.CylinderGeometry(6.1, 6.1, 0.3, 32), new THREE.MeshBasicMaterial({ visible: false }));
      hitbox.userData = { rig: ci, disc: di };
      spin.add(mesh, hitbox); holder.add(spin);
      const inLid = di === 0;
      holder.position.set(0, inLid ? 0.44 : -0.44, DISC_Z);
      if (inLid) holder.rotation.x = Math.PI;          // label faces the inside of the lid
      (inLid ? lid : inner).add(holder);
      mesh.userData = { rig: ci, disc: di };
      // white word printed on the case under the disc (below = -x in the case's own space)
      const lt = labelTex[ci * 2 + di];
      if (lt) {
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.4),
          new THREE.MeshBasicMaterial({ map: lt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
        plate.quaternion.setFromRotationMatrix(inLid
          ? new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0))
          : new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)));
        plate.position.set(-7.75, inLid ? 0.505 : -0.505, DISC_Z);
        (inLid ? lid : inner).add(plate);
      }
      return { ...d, holder, spin, mesh, hitbox, dir: inLid ? -1 : 1, rest: holder.position.y, lift: 0, liftTo: 0, playing: false };
    });
    const pickables = [];
    rig.traverse(o => { if (o.isMesh && o.material.visible !== false) { o.userData.rig = ci; pickables.push(o); } });
    return { c, rig, inner, pivot, discs, pickables, open: 0, hover: 0, hoverTo: 0,
             x: (ci ? 1 : -1) * SPREAD, yaw: ci ? -0.34 : 0.34 };
  });
  rigs.forEach(r => { r.rig.position.x = r.x; });

  /* ---------- layout ---------- */
  let openIdx = -1, busy = false;
  const fit = () => {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const halfH = 13.6, halfW = 22.5, t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, 0, Math.max(halfH / t, halfW / (t * camera.aspect)));
    camera.updateProjectionMatrix();
  };
  fit(); new ResizeObserver(fit).observe(host);

  /* ---------- pointer lean ---------- */
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  host.addEventListener("pointermove", e => {
    const b = host.getBoundingClientRect();
    lean.tx = ((e.clientX - b.left) / b.width) * 2 - 1;
    lean.ty = ((e.clientY - b.top) / b.height) * 2 - 1;
    pick(e);
  });
  host.addEventListener("pointerleave", () => { lean.tx = lean.ty = 0; setHover(null); });

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let hovered = null;
  function hit(e) {
    const b = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const list = openIdx < 0 ? rigs.flatMap(r => r.pickables) : rigs[openIdx].discs.map(d => d.hitbox);
    const h = ray.intersectObjects(list, false)[0];
    if (!h) return null;
    return openIdx < 0 ? { rig: h.object.userData.rig } : { rig: openIdx, disc: h.object.userData.disc };
  }
  function setHover(h) {
    hovered = h;
    rigs.forEach((r, i) => {
      r.hoverTo = openIdx < 0 && h && h.rig === i ? 1 : 0;
      r.discs.forEach((d, di) => { if (!d.playing) d.liftTo = openIdx === i && h && h.disc === di ? 0.9 : 0; });
    });
    canvas.style.cursor = h && !busy ? "pointer" : "";
  }
  function pick(e) { if (!busy) setHover(hit(e)); }
  canvas.addEventListener("click", e => {
    if (busy) return;
    const h = hit(e);
    if (!h) return;
    if (openIdx < 0) openCase(h.rig);
    else if (h.disc != null) playDisc(rigs[openIdx].discs[h.disc]);
  });

  /* ---------- open / close ---------- */
  const back = host.querySelector(".dvds__back"), hint = host.querySelector(".dvds__hint");
  const say = t => { if (hint) hint.textContent = t; };
  async function openCase(i) {
    if (busy || openIdx >= 0) return;
    busy = true; openIdx = i; setHover(null);
    const r = rigs[i], o = rigs[1 - i];
    const from = { x: r.rig.position.x, ox: o.rig.position.x };
    // the open case is twice as wide, with the lid to the left of the spine: centre it
    await tween(1100, k => {
      r.open = k;
      r.rig.position.x = lerp(from.x, 6.5, k);
      r.rig.position.z = Math.sin(k * Math.PI) * 3 + k * 1.5;
      o.rig.position.x = lerp(from.ox, Math.sign(o.x) * 60, k);
    });
    busy = false; if (back) back.hidden = false;
    say("Pick a disc to play it");
    focusables(true);
  }
  async function closeCase() {
    if (busy || openIdx < 0) return;
    busy = true;
    const i = openIdx, r = rigs[i], o = rigs[1 - i];
    if (back) back.hidden = true;
    r.discs.forEach(d => { d.liftTo = 0; });
    const from = { x: r.rig.position.x, z: r.rig.position.z, ox: o.rig.position.x };
    await tween(1000, k => {
      r.open = 1 - k;
      r.rig.position.x = lerp(from.x, r.x, k);
      r.rig.position.z = lerp(from.z, 0, k);
      o.rig.position.x = lerp(from.ox, o.x, k);
    });
    openIdx = -1; busy = false;
    say("Click a case to open it");
    focusables(false);
  }
  async function playDisc(d) {
    if (busy || !d.video) return;
    busy = true; d.playing = true; d.liftTo = 3.2; setHover(null);
    const s0 = d.spin.rotation.y;
    await tween(700, k => { d.spin.rotation.y = s0 + k * Math.PI * 2; });
    busy = false;
    if (MD.openVideo) MD.openVideo(d.video);
    const lb = document.getElementById("lightbox");
    if (!lb) { d.playing = false; d.liftTo = 0; return; }
    const mo = new MutationObserver(() => {
      if (!lb.hidden) return;
      mo.disconnect(); d.playing = false; d.liftTo = 0;
    });
    mo.observe(lb, { attributes: true, attributeFilter: ["hidden"] });
  }
  if (back) back.addEventListener("click", closeCase);
  addEventListener("keydown", e => {
    if (e.key === "Escape" && openIdx >= 0 && document.getElementById("lightbox")?.hidden !== false) closeCase();
  });

  /* ---------- keyboard / screen-reader buttons ---------- */
  const sr = host.querySelector(".dvds__sr");
  const caseBtns = rigs.map((r, i) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "sr-only";
    b.textContent = `Open the ${r.c.name} DVD case`; b.addEventListener("click", () => openCase(i)); sr.append(b); return b;
  });
  const discBtns = rigs.flatMap((r, i) => r.discs.map(d => {
    const b = document.createElement("button"); b.type = "button"; b.className = "sr-only"; b.hidden = true;
    b.textContent = `Play ${d.video ? d.video.title : "disc"}`; b.dataset.rig = i;
    b.addEventListener("click", () => playDisc(d)); sr.append(b); return b;
  }));
  function focusables(open) {
    caseBtns.forEach(b => { b.hidden = open; });
    discBtns.forEach(b => { b.hidden = !open || +b.dataset.rig !== openIdx; });
  }

  /* ---------- frame loop ---------- */
  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(host);
  const t0 = performance.now();
  renderer.setAnimationLoop(now => {
    if (!visible) return;
    const t = (now - t0) / 1000;
    lean.x += (lean.tx - lean.x) * 0.08; lean.y += (lean.ty - lean.y) * 0.08;
    rigs.forEach((r, i) => {
      r.hover += (r.hoverTo - r.hover) * 0.15;
      const o = r.open;
      r.pivot.rotation.x = -Math.PI * ease(Math.min(1, o * 1.15));
      // leaning: a gentle angle at rest, never enough to show the back
      r.rig.rotation.y = lerp(r.yaw, 0, o) + lean.x * lerp(0.3, 0.16, o) + (reduce ? 0 : Math.sin(t * 0.6 + i * 2) * 0.025 * (1 - o));
      r.rig.rotation.x = lean.y * lerp(0.16, 0.1, o) + lerp(0, -0.05, o);
      r.rig.position.y = (reduce ? 0 : Math.sin(t * 0.8 + i * 1.7) * 0.18 * (1 - o)) + r.hover * 0.5;
      if (openIdx < 0 || openIdx !== i) r.rig.position.z = r.hover * 1.4;
      const s = 1 + r.hover * 0.03; r.rig.scale.setScalar(s);
      r.discs.forEach(d => {
        d.lift += (d.liftTo - d.lift) * 0.14;
        d.holder.position.y = d.rest + d.dir * d.lift;
      });
    });
    renderer.render(scene, camera);
  });

  host.classList.add("is-ready");
  say("Click a case to open it");
  document.getElementById("grid")?.setAttribute("hidden", "");
  document.getElementById("tabs")?.setAttribute("hidden", "");
  MD.dvds = { openCase, closeCase, rigs, camera };
}

start().catch(err => {
  console.warn("DVD shelf unavailable, keeping the tape list:", err);
  if (host) host.hidden = true;
});
