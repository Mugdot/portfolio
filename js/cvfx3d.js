/* Full CV in real 3D. The CV is captured as a picture (html2canvas) and placed on a 3D sheet exactly
   where it sits on the page, at its real size (no zooming out). The top A4 page is cut off the sheet,
   the rest drops away, and that page is either crumpled (random crease folds, like real paper) and
   tossed into a 3D bin, or folded into thirds and sealed in an envelope.
   pages.js calls MD.cv3d.begin(); if anything here fails it plays a simpler CSS version instead. */
import * as THREE from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";

// snapshot libraries: html-to-image draws the CV with the browser's own renderer (exact fonts, rings,
// gradients); html2canvas is only a backup if that fails
const H2I = "https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.js";
const H2C = "https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js";
const scripts = {};
const loadScript = (src, glob) => window[glob] ? Promise.resolve(window[glob])
  : (scripts[src] ||= new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = src; s.onload = () => res(window[glob]); s.onerror = rej;
      document.head.append(s);
    }));
const loadH2C = () => Promise.all([loadScript(H2I, "htmlToImage"), embedFonts()]).catch(() => loadScript(H2C, "html2canvas"));
// the site's web fonts (Google Fonts), inlined so the snapshot uses the real typefaces
let fontCSS = null;
const toDataURL = url => fetch(url).then(r => r.blob()).then(b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); }));
function embedFonts() {
  return (fontCSS ||= (async () => {
    const links = [...document.querySelectorAll('link[rel="stylesheet"][href*="fonts.googleapis"]')];
    let out = "";
    for (const l of links) {
      const css = await (await fetch(l.href)).text();
      // keep only the basic Latin faces (the others are for alphabets the CV doesn't use)
      const blocks = css.split(/(?=\/\*)/).filter(b => /\/\* latin \*\//.test(b));
      for (const b of blocks) {
        const m = b.match(/url\((https:[^)]+)\)/);
        out += m ? b.replace(m[1], await toDataURL(m[1])) : b;
      }
    }
    return out;
  })().catch(() => ""));
}
async function snapshot(el, scale) {
  try {
    const lib = await loadScript(H2I, "htmlToImage");
    await document.fonts.ready;
    const fontEmbedCSS = await embedFonts();
    const c = await lib.toCanvas(el, { pixelRatio: scale, cacheBust: false, skipAutoScale: true, fontEmbedCSS });
    if (c.width > 0) return c;
  } catch (e) { console.warn("html-to-image failed, trying html2canvas", e); }
  const h2c = await loadScript(H2C, "html2canvas");
  return h2c(el, { backgroundColor: null, scale, logging: false });
}

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = t => 1 - Math.pow(1 - t, 3);
const tween = (ms, fn, e = ease) => new Promise(res => {
  if (reduce) { fn(1); return res(); }
  const t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / ms); fn(e(k)); k < 1 ? requestAnimationFrame(step) : res(); };
  requestAnimationFrame(step);
});
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

function paperBackTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#efe9da"; g.fillRect(0, 0, 256, 256);
  const d = g.getImageData(0, 0, 256, 256);
  for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - 0.5) * 12; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function sealTexture(text) {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(100, 90, 10, 128, 128, 128);
  grd.addColorStop(0, "#e0504b"); grd.addColorStop(0.6, "#b3201c"); grd.addColorStop(1, "#7a0f0c");
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "rgba(0,0,0,.25)"; g.lineWidth = 14; g.beginPath(); g.arc(128, 128, 98, 0, Math.PI * 2); g.stroke();
  g.font = "800 96px 'Space Grotesk', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = "rgba(255,150,140,.55)"; g.fillText(text, 130, 134);
  g.fillStyle = "#6f0d0a"; g.fillText(text, 126, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.center.set(0.5, 0.5); t.rotation = Math.PI / 2;   // the cylinder's cap is turned; this stands the initials upright
  return t;
}
const PAPER_SELF = 0.58;
const sheetMesh = (w, h, segX, segY, canvas, maxAniso) => {
  const geo = new THREE.PlaneGeometry(w, h, segX, segY);
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = maxAniso;
  const back = paperBackTexture(); back.repeat.set(w / 256, h / 256);
  // part of the colour is self-lit and part comes from the lights, so a flat sheet facing you shows the
  // CV's exact colours, and folds and creases still shade naturally
  const front = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: PAPER_SELF, roughness: 1, metalness: 0, side: THREE.FrontSide, transparent: true });
  const rear = new THREE.MeshStandardMaterial({ map: back, emissiveMap: back, emissive: 0xffffff, emissiveIntensity: PAPER_SELF, roughness: 1, metalness: 0, side: THREE.BackSide, transparent: true });
  const g = new THREE.Group(); g.add(new THREE.Mesh(geo, front), new THREE.Mesh(geo, rear));
  g.userData = { geo, mats: [front, rear], tex };
  return g;
};

async function begin(stage, cv, initials = "AH") {
  const rect = cv.getBoundingClientRect(), sRect = stage.getBoundingClientRect();
  const shot = await snapshot(cv, Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)));
  const w = rect.width, h = rect.height, k = shot.width / w;

  // cut: the top A4 page, and whatever is below it
  const pageH = Math.min(h, Math.round(w * 1.4142));
  const pageC = document.createElement("canvas"); pageC.width = shot.width; pageC.height = Math.round(pageH * k);
  pageC.getContext("2d").drawImage(shot, 0, 0);
  let restC = null;
  if (h - pageH > 4) { restC = document.createElement("canvas"); restC.width = shot.width; restC.height = Math.round((h - pageH) * k); restC.getContext("2d").drawImage(shot, 0, -pageH * k); }

  // a canvas over the stage (a little wider so an envelope can be slightly bigger than the page)
  const PAD = 60;
  const canvas = document.createElement("canvas");
  canvas.className = "cv3d"; canvas.style.left = `${-PAD}px`;
  stage.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;                 // keep the CV's real colours
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 20000);
  // neutral white light (no tinted lights, so the CV's colours don't shift); with the paper's self-lit
  // part this adds up to exactly 1 for a flat sheet facing the camera
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb0aaa0, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 0.9); key.position.set(-500, 700, 900); scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.25); fill.position.set(0, -200, 1000); scene.add(fill);

  const S = { W: 0, H: 0, objects: [] };
  S.size = (wpx, hpx) => {
    if (S.H) { const dy = (hpx - S.H) / 2; S.objects.forEach(o => (o.position.y += dy)); }
    S.W = wpx; S.H = hpx;
    renderer.setSize(wpx, hpx, false);
    canvas.style.width = `${wpx}px`; canvas.style.height = `${hpx}px`;
    camera.aspect = wpx / hpx;
    camera.position.set(0, 0, (hpx / 2) / Math.tan(THREE.MathUtils.degToRad(15)));
    camera.far = camera.position.z * 4;
    camera.updateProjectionMatrix();
  };
  // stage pixel (x from the stage's left edge, y from its top) → world
  const px = (x, y) => new THREE.Vector3(x + PAD - S.W / 2, S.H / 2 - y, 0);
  S.size(sRect.width + PAD * 2, Math.max(h, 560));

  const aniso = renderer.capabilities.getMaxAnisotropy();
  const ox = rect.left - sRect.left, oy = rect.top - sRect.top;
  const page = sheetMesh(w, pageH, 70, Math.round(150 * pageH / w), pageC, aniso);   // fine rows so the creases bend smoothly
  page.position.copy(px(ox + w / 2, oy + pageH / 2)); scene.add(page); S.objects.push(page);
  let rest = null;
  if (restC) { rest = sheetMesh(w, h - pageH, 1, 1, restC, aniso); rest.position.copy(px(ox + w / 2, oy + pageH + (h - pageH) / 2)); scene.add(rest); S.objects.push(rest); }

  const geo = page.userData.geo, pos = geo.attributes.position, n = pos.count;
  let alive = true;
  const loop = () => { if (!alive) return; renderer.render(scene, camera); requestAnimationFrame(loop); };
  loop();
  stage.style.minHeight = `${S.H}px`;
  cv.style.visibility = "hidden";

  const ctx = {
    pageH, pageW: w, pageTop: oy, pageLeft: ox,
    fit(hpx) { stage.style.minHeight = `${hpx}px`; S.size(S.W, hpx); },

    /* the cut: everything below the first page drops away */
    async cut() {
      if (!rest) return;
      const y0 = rest.position.y;
      await tween(650, t => {
        rest.position.y = y0 - 260 * t * t; rest.rotation.z = -0.08 * t; rest.rotation.x = 0.5 * t;
        rest.userData.mats.forEach(m => (m.opacity = 1 - t));
      }, t => t);
      rest.visible = false;
    },

    /* NO: crumple in place. The sheet wraps round a sphere that shrinks from flat to a 150px ball
       (edges curling away, so the CV stays on the outside), while creases fixed to the paper itself
       deepen as it closes up. Everything is smooth, so there are no jagged steps or patchy shading. */
    async crumple() {
      const P = pos.array, P0 = P.slice(), RB = 75;
      // smooth value noise on the paper, and sharp-but-smooth "ridged" creases built from it
      const R = rng(7), perm = new Float32Array(512); for (let i = 0; i < 512; i++) perm[i] = R();
      const h = (x, y) => perm[((x * 73856093) ^ (y * 19349663)) & 511];
      const vnoise = (x, y) => {
        const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
        const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
        const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
        return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
      };
      const ridge = (x, y) => { const r = 1 - Math.abs(vnoise(x, y) * 2 - 1); return r * r; };
      const crease = new Float32Array(n), lump = new Float32Array(n), sArr = new Float32Array(n), th = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = P0[i * 3], y = P0[i * 3 + 1];
        // a twist in the coordinates so the creases run in every direction, not along a grid
        const qx = x * 0.8 + y * 0.35, qy = -x * 0.3 + y * 0.85;
        crease[i] = ridge(qx / 130, qy / 130) * 0.5 + ridge(qx / 62 + 3.1, qy / 62 + 7.7) * 0.32 + ridge(qx / 29 + 9.4, qy / 29 + 1.3) * 0.18 - 0.4;
        lump[i] = vnoise(x / 260 + 5, y / 260 + 2) - 0.5;
        sArr[i] = Math.hypot(x, y); th[i] = Math.atan2(y, x);
      }
      const PHI = Math.PI * 0.94;
      const shape = k => {                         // k: 0 flat → 1 a tight ball
        const invR = (k * k) / RB, Rk = invR > 1e-6 ? 1 / invR : 0;
        const amp = 20 + (RB * 0.62 - 20) * k;     // crease depth grows as it closes
        let cz = 0;
        for (let i = 0; i < n; i++) {
          const d = crease[i] * amp * Math.min(1, k * 3) + lump[i] * RB * 0.45 * k;
          if (!Rk) { P[i * 3] = P0[i * 3]; P[i * 3 + 1] = P0[i * 3 + 1]; P[i * 3 + 2] = d; continue; }
          const phi = PHI * Math.tanh((sArr[i] * invR) / PHI), sp = Math.sin(phi), cp = Math.cos(phi), r = Rk + d;
          P[i * 3] = r * sp * Math.cos(th[i]);
          P[i * 3 + 1] = r * sp * Math.sin(th[i]);
          P[i * 3 + 2] = r * cp - Rk;               // front pole stays put; the sheet wraps away from you
        }
        pos.needsUpdate = true; geo.computeVertexNormals();
        return Rk;
      };
      const r0 = page.rotation.z;
      let Rk = 0;
      await tween(380, t => shape(0.12 * t));                                 // first wrinkles
      await tween(950, t => { Rk = shape(0.12 + 0.88 * t); page.rotation.z = r0 + 0.35 * t; }, t => 1 - Math.pow(1 - t, 2.2));
      // recentre the mesh on the ball so it moves and spins around its middle
      for (let i = 0; i < n; i++) P[i * 3 + 2] += Rk;
      pos.needsUpdate = true; geo.computeBoundingSphere();
      page.position.z -= Rk;
    },

    /* move the ball (no scaling) to stage pixel (x, y) */
    async moveTo(x, y, ms = 700) {
      const from = page.position.clone(), to = px(x, y), r0 = page.rotation.clone();
      await tween(ms, t => { page.position.lerpVectors(from, to, t); page.rotation.set(r0.x + t * 0.6, r0.y + t * 0.9, r0.z); });
    },

    /* your 3D bin, standing at stage pixel (x, bottom y) */
    async bin(x, bottomY, height = 230) {
      const loader = new FBXLoader(), tl = new THREE.TextureLoader();
      const obj = await new Promise((res, rej) => loader.load("assets/bin/bin.fbx", res, undefined, rej));
      const color = tl.load("assets/bin/bin_color.jpg"); color.colorSpace = THREE.SRGBColorSpace;
      const orm = tl.load("assets/bin/bin_orm.jpg"), normal = tl.load("assets/bin/bin_normal.jpg");
      const mat = new THREE.MeshStandardMaterial({ map: color, normalMap: normal, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, side: THREE.DoubleSide });
      obj.traverse(o => { if (o.isMesh) o.material = mat; });
      mat.envMapIntensity = 1; mat.emissive = new THREE.Color(0xffffff); mat.emissiveMap = color; mat.emissiveIntensity = 0.25;
      const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3());
      obj.scale.setScalar(height / size.y);
      const b2 = new THREE.Box3().setFromObject(obj), c2 = b2.getCenter(new THREE.Vector3());
      obj.position.sub(new THREE.Vector3(c2.x, b2.min.y, c2.z));
      const holder = new THREE.Group(); holder.add(obj);
      holder.rotation.x = 0.18;                                  // tip it slightly toward us so you can see in
      const p = px(x, bottomY); holder.position.copy(p).add(new THREE.Vector3(0, -40, 0));
      scene.add(holder); S.objects.push(holder);
      ctx.binInfo = { holder, height };
      await tween(500, t => (holder.position.y = p.y - 40 * (1 - t)), easeOut);   // rises into place
    },

    /* toss the ball in an arc and drop it inside the bin */
    async toss() {
      const B = ctx.binInfo; if (!B) return;
      const open = B.holder.position.clone().add(new THREE.Vector3(0, B.height * 0.95, 0));
      const from = page.position.clone(), over = open.clone().add(new THREE.Vector3(0, 50, 0)), r0 = page.rotation.clone();
      await tween(820, t => {
        page.position.lerpVectors(from, over, t);
        page.position.y += Math.sin(t * Math.PI) * 220;
        page.rotation.set(r0.x + t * 4.5, r0.y + t * 2.5, r0.z - t * 5);
      }, t => t);
      const dropFrom = page.position.clone();
      await tween(320, t => { page.position.y = dropFrom.y - (B.height * 0.75) * t * t; }, t => t);   // falls in, hidden by the bin's walls
      page.visible = false;
      const h0 = B.holder.rotation.z;
      await tween(420, t => (B.holder.rotation.z = h0 + Math.sin(t * Math.PI * 3) * 0.05 * (1 - t)), t => t);   // wobble
    },

    /* YES: fold the page into thirds, in place. Each fold rolls the paper round a small cylinder at
       the crease (a soft, rounded crease like real paper, no jagged edge), and the second fold wraps
       a little wider so it sits on top of the first instead of cutting through it. */
    async foldThirds() {
      const P = pos.array, H3 = pageH / 3, c1 = pageH / 2 - H3, c2 = -pageH / 2 + H3;
      const foldOnce = async (c, dir, r, ms, settle) => {
        const P0 = P.slice();
        await tween(ms, t => {
          const th = Math.PI * settle * t;
          for (let i = 0; i < n; i++) {
            const y = P0[i * 3 + 1], zn = P0[i * 3 + 2], s = (y - c) * dir;   // how far past the crease, along the paper
            if (s <= 0) continue;
            let along, up, phi;
            if (s <= r * th) { phi = s / r; along = r * Math.sin(phi); up = r * (1 - Math.cos(phi)); }
            else { phi = th; const rem = s - r * th; along = r * Math.sin(th) + rem * Math.cos(th); up = r * (1 - Math.cos(th)) + rem * Math.sin(th); }
            // keep any offset the point already had off the paper's surface, turned with the paper
            P[i * 3 + 1] = c + dir * along - dir * zn * Math.sin(phi);
            P[i * 3 + 2] = up + zn * Math.cos(phi);
          }
          page.rotation.x = -0.14 * Math.sin(Math.PI * t);   // the sheet tips toward you as it's folded, like it's held in hands
          pos.needsUpdate = true; geo.computeVertexNormals();
        });
      };
      await foldOnce(c1, 1, 4, 850, 1);          // top third rolls down over the middle
      await new Promise(r => setTimeout(r, reduce ? 0 : 120));
      await foldOnce(c2, -1, 8, 850, 0.993);     // bottom third rolls up over that, springing open a touch
      ctx.letter = { w, h: H3 };
    },

    /* pick the folded letter up: move it so its middle is at stage pixel (x, y), at a smaller size */
    async moveLetterTo(x, y, scale = 1) {
      const from = page.position.clone(), to = px(x, y), s0 = page.scale.x;
      await tween(800, t => { page.position.lerpVectors(from, to, t); page.scale.setScalar(s0 + (scale - s0) * t); page.rotation.z = -0.05 * Math.sin(Math.PI * t); });
      ctx.letterScale = scale;
    },

    /* a real envelope: the flap opens up, the folded letter lifts, then slides down into the pocket
       (behind the front, so it really goes in), the flap folds over and the wax seal presses on */
    async envelope() {
      const k = ctx.letterScale || 1, LW = ctx.letter.w * k, LH = ctx.letter.h * k, EW = Math.round(LW * 1.06), EH = Math.round(LH * 1.26);
      const env = new THREE.Group(); env.position.copy(page.position); scene.add(env); S.objects.push(env);
      const tex = draw => { const c = document.createElement("canvas"); c.width = 1024; c.height = Math.round(1024 * EH / EW); draw(c.getContext("2d"), c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
      const grain = (g, w, h, base, amt = 10) => {
        g.fillStyle = base; g.fillRect(0, 0, w, h);
        const d = g.getImageData(0, 0, w, h);
        for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - 0.5) * amt; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; }
        g.putImageData(d, 0, 0);
      };
      const VT = 0.44;   // how far down the pocket's V reaches
      const backTex = tex((g, w, h) => {
        grain(g, w, h, "#ddd0b4");
        const sh = g.createLinearGradient(0, 0, 0, h * 0.5); sh.addColorStop(0, "rgba(60,40,20,.28)"); sh.addColorStop(1, "rgba(60,40,20,0)");
        g.fillStyle = sh; g.fillRect(0, 0, w, h * 0.5);                 // the shadowy inside, seen through the open top
      });
      const pocketTex = tex((g, w, h) => {
        grain(g, w, h, "#efe5cf");
        const tipY = h * VT, mid = h * 0.58;
        // the side flaps and the bottom flap, with soft shading along their folds
        g.strokeStyle = "rgba(120,95,60,.35)"; g.lineWidth = 2;
        g.beginPath(); g.moveTo(0, h); g.lineTo(w * 0.5, mid); g.lineTo(w, h); g.stroke();
        g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 0.42, mid - h * 0.02); g.moveTo(w, 0); g.lineTo(w * 0.58, mid - h * 0.02); g.stroke();
        const bottom = g.createLinearGradient(0, mid, 0, h); bottom.addColorStop(0, "rgba(255,255,255,.18)"); bottom.addColorStop(1, "rgba(0,0,0,.05)");
        g.fillStyle = bottom; g.beginPath(); g.moveTo(0, h); g.lineTo(w * 0.5, mid); g.lineTo(w, h); g.closePath(); g.fill();
        // a thin shadow just under the V edge
        g.strokeStyle = "rgba(90,70,40,.25)"; g.lineWidth = 6;
        g.beginPath(); g.moveTo(0, 3); g.lineTo(w * 0.5, tipY + 3); g.lineTo(w, 3); g.stroke();
      });
      const flapOut = tex((g, w, h) => {
        grain(g, w, h, "#ebe0c8");
        const sh = g.createLinearGradient(0, 0, 0, h * 0.6); sh.addColorStop(0, "rgba(0,0,0,.06)"); sh.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = sh; g.fillRect(0, 0, w, h);
      });
      const flapIn = tex((g, w, h) => {                               // a dark red tissue liner, like a good envelope
        grain(g, w, h, "#6d1f24", 14);
        g.strokeStyle = "rgba(255,210,170,.08)"; g.lineWidth = 2;
        for (let x = -h; x < w; x += 18) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h, h); g.stroke(); }
      });
      const uvRect = (geo, ox, oy) => {                               // ShapeGeometry UVs → 0..1 across the envelope
        const p = geo.attributes.position, uv = geo.attributes.uv;
        for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + EW / 2) / EW, (p.getY(i) - oy + EH / 2) / EH);
        uv.needsUpdate = true;
      };
      const M = (map, side = THREE.FrontSide) => new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: PAPER_SELF, roughness: 1, metalness: 0, side, transparent: true, opacity: 0 });
      const mats = [];
      const add = (geo, m, z) => { const mesh = new THREE.Mesh(geo, m); mesh.position.z = z; mats.push(m); return mesh; };

      // shadow, back, pocket
      const shC = document.createElement("canvas"); shC.width = shC.height = 128;
      { const g = shC.getContext("2d"), r = g.createRadialGradient(64, 64, 10, 64, 64, 64); r.addColorStop(0, "rgba(0,0,0,.55)"); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
      const shadowM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shC), transparent: true, opacity: 0, depthWrite: false });
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(EW * 1.15, EH * 1.25), shadowM); shadow.position.set(10, -16, -14);
      const back = add(new THREE.PlaneGeometry(EW, EH), M(backTex), -4);
      const ps = new THREE.Shape();
      ps.moveTo(-EW / 2, EH / 2); ps.lineTo(0, EH / 2 - EH * VT); ps.lineTo(EW / 2, EH / 2); ps.lineTo(EW / 2, -EH / 2); ps.lineTo(-EW / 2, -EH / 2); ps.closePath();
      const pgeo = new THREE.ShapeGeometry(ps); uvRect(pgeo, 0, 0);
      const pocket = add(pgeo, M(pocketTex), 22);
      // flap: outside and lining, hinged on the top edge, with a rounded tip
      const FH = EH * 0.56, fs = new THREE.Shape();
      fs.moveTo(-EW / 2, 0); fs.lineTo(EW / 2, 0); fs.lineTo(16, -FH + 14); fs.quadraticCurveTo(0, -FH - 3, -16, -FH + 14); fs.closePath();
      const fgeo = new THREE.ShapeGeometry(fs), fgeo2 = fgeo.clone();
      { const p = fgeo.attributes.position, uv = fgeo.attributes.uv, uv2 = fgeo2.attributes.uv; for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + EW / 2) / EW, v = 1 + p.getY(i) / EH; uv.setXY(i, u, v); uv2.setXY(i, u, v); } }
      const flapOutside = add(fgeo, M(flapOut, THREE.FrontSide), 0), flapInside = add(fgeo2, M(flapIn, THREE.BackSide), 0);
      const hinge = new THREE.Group(); hinge.add(flapOutside, flapInside); hinge.position.set(0, EH / 2, -3); hinge.rotation.x = -Math.PI;   // open: standing up behind
      env.add(shadow, back, pocket, hinge);
      // the wax seal
      const seal = new THREE.Mesh(new THREE.CylinderGeometry(22, 24, 6, 48), [
        new THREE.MeshStandardMaterial({ color: 0x8e1410, roughness: 0.4, metalness: 0.05 }),
        new THREE.MeshStandardMaterial({ map: sealTexture(initials), roughness: 0.35, metalness: 0.05 }),
        new THREE.MeshStandardMaterial({ color: 0x8e1410 })]);
      seal.rotation.x = Math.PI / 2; seal.position.set(0, EH / 2 - FH + 24, 30); seal.scale.setScalar(0.001);
      env.add(seal);

      // 1) the envelope appears, flap open, while the letter lifts up out of the way
      env.attach(page);
      const l0 = page.position.clone(), lUp = new THREE.Vector3(0, EH * 0.98, 60), lAbove = new THREE.Vector3(0, EH * 0.98, 2), lIn = new THREE.Vector3(0, -EH * 0.05, 2);
      await tween(600, t => {
        mats.forEach(m => (m.opacity = t)); shadowM.opacity = t;
        page.position.lerpVectors(l0, lUp, t); page.rotation.z = 0.04 * Math.sin(Math.PI * t);
      });
      mats.forEach(m => (m.transparent = false)); 
      // 2) line it up behind the pocket's front, then slide it down inside
      await tween(260, t => page.position.lerpVectors(lUp, lAbove, t));
      await tween(650, t => page.position.lerpVectors(lAbove, lIn, t), t => 1 - Math.pow(1 - t, 3));
      // 3) flap folds over, over the top of the letter, and lies flat on the front
      await tween(620, t => { hinge.rotation.x = -Math.PI * (1 - t); hinge.position.z = -3 + 27 * t + 30 * Math.sin(Math.PI * t); });
      hinge.position.z = 24;
      // 4) seal pressed on
      await tween(380, t => seal.scale.setScalar(t < 0.6 ? 0.001 + t / 0.6 * 1.2 : 1.2 - (t - 0.6) / 0.4 * 0.2), t => t);
      const y0 = env.position.y; await tween(160, t => (env.position.y = y0 - 3 * Math.sin(Math.PI * t)), t => t);
      ctx.env = env; ctx.envSize = { w: EW, h: EH };
    },

    /* after sealing, the envelope settles to a smaller size at stage pixel (x, y) so the message form fits beside it */
    async settle(x, y, width) {
      const env = ctx.env; if (!env) return;
      const from = env.position.clone(), to = px(x, y), s0 = env.scale.x, s1 = width / ctx.envSize.w;
      await tween(700, t => { env.position.lerpVectors(from, to, t); env.scale.setScalar(s0 + (s1 - s0) * t); env.rotation.z = -0.04 * Math.sin(Math.PI * t); });
    },

    async send() {
      const env = ctx.env; if (!env) return;
      const from = env.position.clone();
      await tween(250, t => { env.position.x = from.x + 30 * t; env.rotation.z = 0.06 * t; }, easeOut);
      const mid = env.position.clone();
      await tween(950, t => { env.position.x = mid.x - (S.W + 900) * t; env.position.y = mid.y + 60 * t; env.rotation.z = 0.06 - 0.35 * t; }, t => t * t);
    },

    dispose() {
      alive = false;
      renderer.dispose();
      canvas.remove();
      stage.style.minHeight = "";
      cv.style.visibility = "";
    }
  };
  return ctx;
}

MD.cv3d = { begin, preload: loadH2C };
dispatchEvent(new Event("cv3d-ready"));
