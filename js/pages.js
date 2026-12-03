/* Archive pages: fills Videos / Music / Experience / Games from content.js */
(() => {
  "use strict";
  const { $, $$, el, fmt, data } = MD;
  MD.fillSite(); MD.bindSound(); MD.grain(); MD.timecode();
  MD.bgm.start();
  const page = document.body.dataset.page;
  const site = data.site || {};

  (site.socials || []).forEach(s => $("#footLinks").prepend(el("a", { href: s.url, target: "_blank", rel: "noopener", text: `${s.label.toUpperCase()} ↗` })));

  const empty = () => {
    const box = $("#empty");
    box.hidden = false;
    const cv = $("canvas", box);
    if (cv && !MD.reduceMotion) MD.noise(cv, { w: 140, h: 70, fps: 20 }).start();
  };

  /* ---------- TV-style video player (Videos and Music pages) ---------- */
  const lb = $("#lightbox"), lbVideo = $("#lbVideo");
  let lastFocus = null;
  function open(v) {
    if (!lb) return;
    lastFocus = document.activeElement;
    lbVideo.src = v.file;
    if (v.thumb) lbVideo.poster = v.thumb; else lbVideo.removeAttribute("poster");
    $("#lbTitle").textContent = v.title || "";
    $("#lbDesc").textContent = v.description || "";
    lb.hidden = false; document.body.style.overflow = "hidden";
    lbVideo.play().catch(() => {});
    $("#lbClose").focus();
  }
  MD.openVideo = open;   // the 3D Walkman on the Music page plays through this too
  function close() {
    lbVideo.pause(); lbVideo.removeAttribute("src"); lbVideo.load();
    lb.hidden = true; document.body.style.overflow = "";
    lastFocus && lastFocus.focus();
  }
  if (lb) {
    $("#lbClose").addEventListener("click", close);
    lb.addEventListener("click", e => { if (e.target === lb) close(); });
    addEventListener("keydown", e => { if (e.key === "Escape" && !lb.hidden) close(); });
  }

  /* ---------- image viewer (Photoshop and Visual Script pages) ---------- */
  const viewer = $("#viewer");
  let viewerFrom = null;
  function view(item) {
    viewerFrom = document.activeElement;
    const img = $("#viewerImg"), fig = $(".viewer__fig");
    img.src = item.image;
    img.alt = item.title || "";
    // box: true → every image opens in the same square frame (bg behind it, optional zoom, crisp pixel art)
    fig.classList.toggle("is-box", !!item.box);
    fig.style.setProperty("--vbg", item.bg || "#0d0e12");
    fig.style.setProperty("--zoom", item.zoom || 1);
    img.classList.toggle("is-pixel", !!item.pixel);
    $("#viewerCap").textContent = [item.title, item.description].filter(Boolean).join(" — ");
    viewer.hidden = false; document.body.style.overflow = "hidden";
    $("#viewerClose").focus();
  }
  function unview() { viewer.hidden = true; document.body.style.overflow = ""; viewerFrom && viewerFrom.focus(); }
  if (viewer) {
    $("#viewerClose").addEventListener("click", unview);
    viewer.addEventListener("click", e => { if (e.target === viewer) unview(); });
    addEventListener("keydown", e => { if (e.key === "Escape" && !viewer.hidden) unview(); });
  }

  /* ---------- PHOTOSHOP ---------- */
  if (page === "photoshop") {
    const items = (data.photoshop || []).filter(x => x && x.image);
    items.forEach((x, i) => $("#gallery").append(el("figure", { class: "print", style: `--tilt:${((i * 37) % 5) - 2}deg;animation-delay:${i * 60}ms` },
      el("button", { type: "button", "data-sfx": true, "aria-label": `View ${x.title || "design"}`, onclick: () => view(x) },
        el("img", { src: x.image, alt: x.title || "", loading: "lazy" })),
      el("figcaption", {}, el("span", { class: "hand", text: x.title || "" }), x.description && el("small", { text: x.description })))));
    if (!items.length) empty();
  }

  /* ---------- VISUAL SCRIPT ---------- */
  if (page === "visual-script") {
    const items = (data.visualScript || []).filter(x => x && (x.title || x.pdf));
    const inProd = x => !x.pdf;
    const tilts = [-1.6, 1.2, -0.6, 1.8, -1.1, 0.7];

    // one sheet of lined paper per script
    items.forEach((x, i) => {
      const n = String(i + 1).padStart(2, "0");
      // dark tab across the top (site style), then lined paper where every line of text gets its own rule
      $("#gallery").append(el("button", {
        class: `vsheet${inProd(x) ? " is-prod" : ""}`, type: "button", "data-sfx": true,
        style: `--tilt:${tilts[i % tilts.length]}deg`, "aria-label": `Open ${x.title}`, onclick: e => openSheet(x, n, e.currentTarget)
      },
        el("span", { class: "vsheet__tab" },
          el("span", { class: "vsheet__no", text: `No. ${n}` }),
          el("span", { class: `vsheet__status${inProd(x) ? " is-prod" : ""}`, text: (x.status || "In production").toUpperCase() })),
        el("span", { class: "vsheet__paper" },
          el("span", { class: "vsheet__title", text: x.title }),
          el("span", { class: "vsheet__row is-faint", text: x.pdf ? "INT. RECEPTION — DAY" : "FADE IN:" }),
          el("span", { class: "vsheet__row is-faint", text: x.pdf ? `${x.pages || ""} pages` : "logline inside" }),
          el("span", { class: "vsheet__open", text: "OPEN ▸" }))));
    });
    if (!items.length) empty();

    // the opened page: unfolds in the middle of the screen
    const pv = el("div", { class: "paperview", role: "dialog", "aria-modal": "true", hidden: true },
      el("div", { class: "paperview__sheet" },
        el("div", { class: "paperview__bar" },
          el("span", { class: "paperview__title" }),
          el("a", { class: "paperview__tab", target: "_blank", rel: "noopener", text: "OPEN IN NEW TAB ↗" }),
          el("button", { class: "hud__btn paperview__close", type: "button", text: "✕ CLOSE", onclick: () => closeSheet() })),
        el("div", { class: "paperview__body" })));
    document.body.append(pv);
    let from = null;
    function openSheet(x, n, btn) {
      from = btn;
      $(".paperview__title", pv).textContent = `No. ${n} — ${x.title}`;
      const tab = $(".paperview__tab", pv), body = $(".paperview__body", pv);
      body.replaceChildren();
      if (x.pdf) {
        tab.hidden = false; tab.href = x.pdf;
        if (x.pages) {
          // the script's pages, stacked like paper (rendered from the PDF so it reads on every device)
          const dir = x.pdf.replace(/\.pdf$/i, "");
          body.append(el("div", { class: "paperview__pages" },
            Array.from({ length: x.pages }, (_, k) => el("img", { src: `${dir}/page-${String(k + 1).padStart(2, "0")}.jpg`, alt: `Page ${k + 1}`, loading: k < 2 ? "eager" : "lazy" }))));
        } else {
          body.append(el("iframe", { class: "paperview__pdf", src: `${x.pdf}#view=FitH&toolbar=1`, title: `${x.title} script` }));
        }
      } else {
        tab.hidden = true;
        body.append(el("div", { class: "pvpage" },
          el("span", { class: "vsheet__status is-prod", text: (x.status || "In production").toUpperCase() }),
          el("div", { class: "pvpage__lines" },
            el("span", { class: "pvpage__title", text: x.title }),
            el("span", { class: "pvpage__label", text: "LOGLINE" }),
            el("span", { class: "pvpage__logline", text: x.logline || "Script in progress. Check back soon." }))));
      }
      pv.hidden = false; document.body.style.overflow = "hidden";
      pv.classList.remove("is-open"); void pv.offsetWidth; pv.classList.add("is-open");
      $(".paperview__close", pv).focus();
    }
    function closeSheet() {
      if (pv.hidden) return;
      pv.hidden = true; document.body.style.overflow = "";
      $(".paperview__body", pv).replaceChildren();
      from && from.focus();
    }
    pv.addEventListener("click", e => { if (e.target === pv) closeSheet(); });
    addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });
  }

  /* ---------- UPCOMING: 3D cartridges ---------- */
  if (page === "upcoming") {
    const items = (data.upcoming || []).filter(x => x && (x.title || x.image));
    const face = (cls, ...kids) => el("div", { class: `cf cf--${cls}` }, ...kids);
    items.forEach((x, i) => {
      // fit: "contain" shows the whole image on `bg`; pixel: true keeps pixel art sharp when scaled
      const label = x.image
        ? el("img", {
            src: x.image, alt: "", class: x.pixel ? "is-pixel" : null,
            style: `object-fit:${x.fit || "cover"};${x.bg ? `background:${x.bg};` : ""}${x.fit === "contain" ? "padding:6%;" : ""}`
          })
        : el("div", { class: "cf__blank" }, el("span", { text: "LABEL ART" }), el("small", { text: "your image goes here" }));
      const cart = el("div", { class: "cart3d", tabindex: "0", role: x.image ? "button" : null, "aria-label": `${x.title || "Project"} cartridge` },
        el("div", { class: "cart3d__float" },
          el("div", { class: "cart3d__body" },
            face("front",
              el("div", { class: "cf__recess" }, el("div", { class: "cf__label" }, label, el("i", { class: "cf__gloss" }))),
              el("i", { class: "cf__ridges cf__ridges--l" }), el("i", { class: "cf__ridges cf__ridges--r" }),
              el("i", { class: "cf__arrow" }), el("i", { class: "cf__sheen" })),
            face("back", el("i", { class: "cf__screw" }), el("i", { class: "cf__screw cf__screw--r" }),
              el("span", { class: "cf__mold", text: `${(site.name || "").toUpperCase()}\nCARTRIDGE Nº ${String(i + 1).padStart(2, "0")}` })),
            face("left"), face("right"), face("top"), face("bottom", el("i", { class: "cf__pins" })))),
        el("div", { class: "cart3d__shadow" }));

      // turn it toward the mouse; drift back to a 3/4 view when the mouse leaves
      // each cartridge rests at its own angle (tilt back, turn, lean) so they don't all face the same way
      const poses = [[10, -22, -3], [7, 20, 2], [12, -8, 1], [5, 28, -2], [9, -30, 3], [8, 12, -4], [11, -16, 2]];
      const [prx, pry, prz] = poses[i % poses.length];
      const rest = () => {
        cart.style.setProperty("--rx", `${prx}deg`); cart.style.setProperty("--ry", `${pry}deg`); cart.style.setProperty("--rz", `${prz}deg`);
        cart.style.setProperty("--sx", `${50 + pry * 1.2}%`);
      };
      rest();
      cart.addEventListener("pointermove", e => {
        const r = cart.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width * 2 - 1, ny = (e.clientY - r.top) / r.height * 2 - 1;
        cart.style.setProperty("--ry", `${nx * 38}deg`);
        cart.style.setProperty("--rx", `${-ny * 22}deg`);
        cart.style.setProperty("--rz", "0deg");
        cart.style.setProperty("--sx", `${50 + nx * 45}%`);
      });
      cart.addEventListener("pointerleave", rest);
      if (x.image) {
        const open = () => view({ image: x.image, title: x.title, description: x.description, box: true, bg: x.bg, pixel: x.pixel, zoom: x.zoom });
        cart.addEventListener("click", open);
        cart.addEventListener("keydown", e => { if (e.key === "Enter") open(); });
      }

      $("#carts3d").append(el("article", { class: "proj", style: `--delay:${i * -1.3}s` }, cart,
        el("div", { class: "proj__info" },
          el("span", { class: "proj__status", text: (x.status || "In development").toUpperCase() }),
          el("h3", { class: "glitch", "data-text": x.title || "Untitled", style: `--g:${(i * 1.7) % 5}s`, text: x.title || "Untitled" }),
          x.description && el("p", { text: x.description }))));
    });
    if (!items.length) empty();
  }


  /* ---------- VIDEOS ---------- */
  if (page === "videos") {
    const videos = (data.videos || []).filter(v => v && (v.file || v.title));
    const featured = videos.find(v => v.featured && v.file);
    const rest = videos.filter(v => v !== featured);

    if (featured) {
      $("#featured").hidden = false;
      $("#featuredMedia").append(el("video", { src: featured.file, poster: featured.thumb, controls: true, preload: "metadata", playsinline: true }));
      $("#featuredTitle").textContent = featured.title || "Untitled";
      $("#featuredDesc").textContent = featured.description || "";
      [["TYPE", featured.category], ["YEAR", featured.year]].forEach(([k, v]) => v && $("#featuredMeta").append(el("dt", { text: k }), el("dd", { text: v })));
    }

    const grid = $("#grid");
    const render = cat => {
      grid.replaceChildren();
      rest.filter(v => cat === "ALL" || v.category === cat).forEach((v, i) => {
        if (!v.file) return grid.append(soonCase(v, i));
        const dur = el("span", { class: "vcase__dur", hidden: true });
        const thumb = v.thumb ? el("img", { src: v.thumb, alt: "", loading: "lazy" })
                              : el("video", { src: `${v.file}#t=0.5`, muted: true, preload: "metadata", playsinline: true });
        const probe = thumb.tagName === "VIDEO" ? thumb : el("video", { src: v.file, preload: "metadata", muted: true });
        probe.addEventListener("loadedmetadata", () => { dur.textContent = fmt(probe.duration); dur.hidden = false; }, { once: true });
        grid.append(el("button", { class: "vcase", type: "button", style: `animation-delay:${i * 60}ms`, "data-sfx": true, "aria-label": `Play ${v.title || "video"}`, onclick: () => open(v) },
          el("div", { class: "vcase__thumb" }, thumb, el("span", { class: "vcase__play", text: "PLAY ▶" }), dur),
          el("div", { class: "vcase__label" },
            el("span", { class: "hand", text: v.title || "Untitled" }),
            el("span", { class: "mono", text: ["SP", v.year, v.category].filter(Boolean).join(" · ").toUpperCase() }))
        ));
      });
    };
    function soonCase(v, i) {
      const cv = el("canvas");
      if (!MD.reduceMotion) MD.noise(cv, { w: 96, h: 54, fps: 12 }).start();
      return el("div", { class: "vcase vcase--soon", style: `animation-delay:${i * 60}ms` },
        el("div", { class: "vcase__thumb" }, cv, el("span", { class: "vcase__soon", text: "COMING SOON" })),
        el("div", { class: "vcase__label" },
          el("span", { class: "hand", text: v.title || "Untitled" }),
          el("span", { class: "mono", text: [v.category, v.year].filter(Boolean).join(" · ").toUpperCase() || "SP" })));
    }
    const cats = ["ALL", ...new Set(rest.map(v => v.category).filter(Boolean))];
    if (cats.length > 2) {
      cats.forEach((c, i) => $("#tabs").append(el("button", {
        class: "tab", type: "button", role: "tab", "aria-selected": String(i === 0), text: c.toUpperCase(), "data-sfx": true,
        onclick: e => { $$(".tab").forEach(b => b.setAttribute("aria-selected", String(b === e.currentTarget))); render(c); }
      })));
    }
    if (rest.length) render("ALL");
    if (!videos.length) empty();
  }

  /* ---------- MUSIC ---------- */
  if (page === "music") {
    const all = (data.audio || []).filter(a => a && (a.file || a.video || a.title));
    const tracks = all.filter(a => a.file), soon = all.filter(a => !a.file);
    // music videos (and "coming soon" entries): a card each with a clean still from the video
    const soonItem = (t, n) => {
      const sub = [t.subtitle, t.category, t.year].filter(Boolean).join(" · ");
      const info = el("div", { class: "mv__info" },
        el("span", { class: "mv__n", text: String(n).padStart(2, "0") }),
        el("h3", { class: "mv__title", text: t.title || "Untitled" }),
        sub && el("span", { class: "mv__sub", text: sub.toUpperCase() }));
      if (!t.video) {
        const cv = el("canvas");
        if (!MD.reduceMotion) MD.noise(cv, { w: 96, h: 54, fps: 12 }).start();
        return el("li", { class: "mv is-soon" }, el("div", { class: "mv__card" },
          el("div", { class: "mv__thumb" }, cv, el("span", { class: "mv__soon", text: "COMING SOON" })), info));
      }
      const len = el("span", { class: "mv__len", hidden: true });
      const probe = el("video", { src: t.video, preload: "metadata", muted: true });
      probe.addEventListener("loadedmetadata", () => { len.textContent = fmt(probe.duration); len.hidden = false; }, { once: true });
      return el("li", { class: "mv" }, el("button", {
        class: "mv__card", type: "button", "data-sfx": true, "aria-label": `Watch ${t.title}`,
        onclick: () => open({ file: t.video, thumb: t.thumb, title: [t.title, t.subtitle].filter(Boolean).join(" — "), description: t.description })
      },
        el("div", { class: "mv__thumb" },
          t.thumb ? el("img", { src: t.thumb, alt: "", loading: "lazy" }) : el("video", { src: `${t.video}#t=1`, muted: true, preload: "metadata" }),
          el("span", { class: "mv__play", text: "▶" }), len),
        info, el("span", { class: "mv__watch", text: "▶ WATCH" })));
    };
    if (!all.length) { empty(); return; }
    if (soon.length) {
      $("#soonList").hidden = false;
      soon.forEach((t, i) => $("#soonList").append(soonItem(t, i + 1)));
    }
    if (!tracks.length) return;
    const deck = $("#deck"), audio = $("#audioEl"), seek = $("#seek"), vol = $("#vol"), playBtn = $("#playBtn");
    deck.hidden = false;
    let idx = 0;
    const fill = r => r.style.setProperty("--p", `${(r.value - r.min) / (r.max - r.min) * 100}%`);

    tracks.forEach((t, i) => {
      const d = el("span", { class: "d", text: "—" });
      const probe = el("audio", { src: t.file, preload: "metadata" });
      probe.addEventListener("loadedmetadata", () => (d.textContent = fmt(probe.duration)), { once: true });
      $("#playlist").append(el("li", {}, el("button", { type: "button", "data-sfx": true, onclick: () => { load(i); play(); } },
        el("span", { class: "n", text: String(i + 1).padStart(2, "0") }),
        el("span", { class: "t", text: t.title || "Untitled" }, (t.category || t.year) && el("small", { text: [t.category, t.year].filter(Boolean).join(" · ") })),
        d)));
    });
    if (tracks.length < 2) { $("#prevBtn").hidden = true; $("#nextBtn").hidden = true; }

    function load(i) {
      idx = (i + tracks.length) % tracks.length;
      const t = tracks[idx];
      audio.src = t.file;
      $("#trackNo").textContent = `TRACK ${String(idx + 1).padStart(2, "0")}`;
      $("#trackTag").textContent = (t.category || "").toUpperCase();
      $("#trackTitle").textContent = t.title || "Untitled";
      $("#cTitle").textContent = t.title || "Untitled";
      $("#trackDesc").textContent = t.description || "";
      $$("#playlist li:not(.is-soon)").forEach((li, j) => li.classList.toggle("is-current", j === idx));
      seek.value = 0; fill(seek); $("#timeCur").textContent = "0:00";
    }
    function play() { setupViz(); audio.play().catch(() => {}); }
    playBtn.addEventListener("click", () => { MD.sfx.blip(520); audio.paused ? play() : audio.pause(); });
    $("#prevBtn").addEventListener("click", () => { load(audio.currentTime > 3 ? idx : idx - 1); play(); });
    $("#nextBtn").addEventListener("click", () => { load(idx + 1); play(); });
    audio.addEventListener("play", () => { deck.classList.add("is-playing"); playBtn.textContent = "❚❚"; playBtn.setAttribute("aria-label", "Pause"); });
    audio.addEventListener("pause", () => { deck.classList.remove("is-playing"); playBtn.textContent = "▶"; playBtn.setAttribute("aria-label", "Play"); });
    audio.addEventListener("ended", () => { if (idx < tracks.length - 1) { load(idx + 1); play(); } });
    audio.addEventListener("loadedmetadata", () => ($("#timeDur").textContent = fmt(audio.duration)));
    audio.addEventListener("timeupdate", () => {
      if (!audio.duration) return;
      $("#timeCur").textContent = fmt(audio.currentTime);
      if (!seek.matches(":active")) { seek.value = audio.currentTime / audio.duration * 1000; fill(seek); }
    });
    seek.addEventListener("input", () => { fill(seek); if (audio.duration) audio.currentTime = seek.value / 1000 * audio.duration; });
    vol.addEventListener("input", () => { audio.volume = vol.value; fill(vol); });
    audio.volume = vol.value; fill(vol); fill(seek);
    load(0);

    // pixel VU meter (real levels when served over http, idle pattern otherwise)
    const cv = $("#vu"), c = cv.getContext("2d");
    let an = null, buf = null;
    function setupViz() {
      if (an || !location.protocol.startsWith("http")) return;
      try {
        const ac = new (window.AudioContext || window.webkitAudioContext)();
        const src = ac.createMediaElementSource(audio);
        an = ac.createAnalyser(); an.fftSize = 128; an.smoothingTimeConstant = .75;
        src.connect(an); an.connect(ac.destination);
        buf = new Uint8Array(an.frequencyBinCount);
        audio.addEventListener("play", () => ac.state === "suspended" && ac.resume());
      } catch { an = null; }
    }
    const bars = 30, peaks = new Array(bars).fill(0);
    (function draw(t) {
      c.clearRect(0, 0, cv.width, cv.height);
      if (an && !audio.paused) an.getByteFrequencyData(buf);
      const bw = cv.width / bars;
      for (let i = 0; i < bars; i++) {
        let v = an && buf && !audio.paused ? buf[Math.floor(i / bars * buf.length * .8)] / 255
              : audio.paused ? 0.04 : 0.3 + 0.25 * Math.sin(t / 180 + i * .7);
        const h = Math.max(2, Math.round(v * cv.height / 4) * 4);
        peaks[i] = Math.max(peaks[i] - 0.6, h);
        for (let y = 0; y < h; y += 4) {
          c.fillStyle = y > cv.height * .75 ? "#ff5a3c" : y > cv.height * .5 ? "#ffd23d" : "#5ff2d4";
          c.fillRect(i * bw + 1, cv.height - y - 3, bw - 2, 3);
        }
        c.fillStyle = "#b8fff0"; c.fillRect(i * bw + 1, cv.height - peaks[i] - 3, bw - 2, 1);
      }
      requestAnimationFrame(draw);
    })(0);
  }

  /* ---------- EXPERIENCE ---------- */
  if (page === "experience") {
    const xp = data.experience || [], edu = data.education || [], awards = data.awards || [];
    const skills = (site.skills || []).map(s => (typeof s === "string" ? s : s.name));
    const counter = i => String((i + 1) * 137 % 10000).padStart(4, "0");
    const points = list => list && list.length ? el("ul", { class: "points" }, list.map(p => el("li", { text: p }))) : null;
    const linkOf = x => x.link && el("a", { class: "xlink", href: x.link.url, target: "_blank", rel: "noopener", text: `${x.link.label} ↗` });

    // --- Experience tab: two sliders, WORK and EDUCATION, each clicked through on its own
    function deck(host, label, slides) {
      if (!slides.length) return;
      let at = 0;
      const track = el("div", { class: "xdeck__track" }, slides.map((s, i) => el("article", { class: "xdeck__slide", "aria-roledescription": "slide", "aria-label": `${i + 1} of ${slides.length}` }, s)));
      const count = el("span", { class: "xdeck__count" });
      const dots = el("div", { class: "xdeck__dots" }, slides.map((_, i) => el("button", { type: "button", class: "xdeck__dot", "aria-label": `Go to ${i + 1}`, onclick: () => go(i) })));
      const prev = el("button", { type: "button", class: "xdeck__arrow", "aria-label": `Previous ${label.toLowerCase()}`, text: "◀", "data-sfx": true, onclick: () => go(at - 1) });
      const next = el("button", { type: "button", class: "xdeck__arrow", "aria-label": `Next ${label.toLowerCase()}`, text: "▶", "data-sfx": true, onclick: () => go(at + 1) });
      const viewport = el("div", { class: "xdeck__viewport" }, track);
      host.append(
        el("div", { class: "xdeck__head" }, el("h2", { class: "xdeck__label", text: label }), count, el("div", { class: "xdeck__nav" }, prev, next)),
        viewport, dots);
      function go(i) {
        at = Math.max(0, Math.min(slides.length - 1, i));
        track.style.transform = `translateX(${-at * 100}%)`;
        count.textContent = `${String(at + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
        $$(".xdeck__dot", dots).forEach((d, j) => d.setAttribute("aria-current", String(j === at)));
        $$(".xdeck__slide", track).forEach((s, j) => { s.classList.toggle("is-on", j === at); s.inert = j !== at; });
        prev.disabled = at === 0; next.disabled = at === slides.length - 1;
      }
      // swipe / drag
      let x0 = null;
      viewport.addEventListener("pointerdown", e => { x0 = e.clientX; });
      viewport.addEventListener("pointerup", e => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) go(at + (dx < 0 ? 1 : -1)); });
      host.addEventListener("keydown", e => { if (e.key === "ArrowRight") go(at + 1); if (e.key === "ArrowLeft") go(at - 1); });
      go(0);
    }
    deck($("#workDeck"), "WORK", xp.map((x, i) => [
      el("span", { class: "slide__no", text: String(i + 1).padStart(2, "0") }),
      el("span", { class: "slide__period", text: x.period || "" }),
      el("h3", { class: "slide__title", text: x.role || "" }),
      el("p", { class: "slide__org", text: x.org || "" }),
      x.description && el("p", { class: "slide__text", text: x.description }),
      points(x.points), linkOf(x)
    ]));
    deck($("#eduDeck"), "EDUCATION", edu.map((e, i) => [
      el("span", { class: "slide__no", text: String(i + 1).padStart(2, "0") }),
      el("span", { class: "slide__period", text: e.period || "" }),
      el("h3", { class: "slide__title", text: e.school || "" }),
      el("p", { class: "slide__org", text: e.level || "" }),
      points(e.details)
    ]));
    // --- Skills, Tool knowledge, Awards: plain lists in the sidebar
    const vault = $("#vault");
    const tools = site.tools || [];
    const block = (title, list) => el("section", { class: "kit" }, el("h2", { class: "kit__head", text: title }), list);
    // each section opens the same node map, in its own colours (theme-skills / theme-tools / theme-awards)
    const awardItems = awards.map(a => { const m = a.match(/^(.*?)\s*[—-]\s*([\d/]+)\s*$/) || [null, a, ""]; return { label: m[1], tag: m[2] }; });
    const maps = {
      skills: { title: "SKILLS", count: `${skills.length} skills`, items: skills.map(s => ({ label: s })) },
      tools: { title: "TOOLS", count: `${tools.length} tools`, items: tools.map(t => ({ label: t })) },
      awards: { title: "AWARDS", count: `${awards.length} awards`, items: awardItems }
    };
    const openBtn = kind => el("button", { class: `kit__open theme-${kind}`, type: "button", "data-sfx": true, onclick: e => openNodes(e.currentTarget, kind) },
      el("span", { class: "kit__mini", "aria-hidden": "true" }, el("i"), el("i"), el("i")),
      el("span", {}, el("b", { text: maps[kind].count }), el("small", { text: `VIEW ${maps[kind].title} NODES ▸` })));
    if (skills.length) vault.append(block("SKILLS", openBtn("skills")));
    if (tools.length) vault.append(block("TOOL KNOWLEDGE", openBtn("tools")));
    if (awards.length) vault.append(block("AWARDS", openBtn("awards")));

    // --- Skill nodes: a node-editor style map, every skill wired to the centre node; float, and drag to move
    const firstName = (site.person || site.name || "").split(/\s+/)[0];
    const graph = el("div", { class: "nodes", role: "dialog", "aria-modal": "true", "aria-label": "Skill nodes", hidden: true },
      el("div", { class: "nodes__win" },
        el("div", { class: "nodes__bar" },
          el("span", { class: "nodes__title", text: "NODES ▸ SKILLS" }),
          el("span", { class: "nodes__tip", text: "drag from each node's port and plug it into the centre · drag a node to move it" }),
          el("button", { class: "hud__btn", type: "button", text: "✕ CLOSE", onclick: () => closeNodes() })),
        el("div", { class: "nodes__canvas" })));
    document.body.append(graph);
    let nodesFrom = null, nodesRaf = 0, nodeState = [];
    function openNodes(btn, kind) {
      nodesFrom = btn;
      graph.className = `nodes theme-${kind}`;
      $(".nodes__title", graph).textContent = `NODES ▸ ${maps[kind].title}`;
      graph.hidden = false; document.body.style.overflow = "hidden";
      buildNodes(maps[kind].items);
      graph.querySelector(".hud__btn").focus();
    }
    function closeNodes() {
      if (graph.hidden) return;
      graph.hidden = true; document.body.style.overflow = "";
      cancelAnimationFrame(nodesRaf);
      nodesFrom && nodesFrom.focus();
    }
    graph.addEventListener("click", e => { if (e.target === graph) closeNodes(); });
    addEventListener("keydown", e => { if (e.key === "Escape") closeNodes(); });

    function buildNodes(items) {
      const cv = $(".nodes__canvas", graph);
      cv.replaceChildren();
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "nodes__wires");
      cv.append(svg);
      const W = cv.clientWidth, H = cv.clientHeight, narrow = W < 640;
      const mk = (label, num, cls) => el("div", { class: `node ${cls || ""}` },
        el("span", { class: "node__head" }, el("span", { text: num }), el("i", { class: "node__dot" })),
        el("span", { class: "node__label", text: label }),
        el("i", { class: "node__port node__port--in" }), el("i", { class: "node__port node__port--out" }));
      const centre = mk(firstName.toUpperCase(), "00", "node--centre");
      cv.append(centre);
      nodeState = [{ node: centre, x: W / 2, y: H / 2, ph: 0, centre: true }];
      // items in two columns, left and right of the centre node, evenly spaced and slightly staggered so none overlap
      const n = items.length, leftN = Math.ceil(n / 2);
      items.forEach((s, i) => {
        const node = mk(s.label, s.tag || String(i + 1).padStart(2, "0"));
        cv.append(node);
        const left = i < leftN, k = left ? i : i - leftN, count = left ? leftN : n - leftN;
        const y = H * (0.1 + 0.8 * (count === 1 ? 0.5 : k / (count - 1)));
        const stagger = (k % 2 ? 1 : -1) * W * (narrow ? 0.03 : 0.05);
        const x = W * (left ? (narrow ? 0.2 : 0.17) : (narrow ? 0.8 : 0.83)) + stagger;
        nodeState.push({ node, x, y, ph: i * 1.7, wire: document.createElementNS("http://www.w3.org/2000/svg", "path") });
      });
      // each wire has a soft glow line drawn underneath it
      nodeState.slice(1).forEach(s => { s.glow = document.createElementNS("http://www.w3.org/2000/svg", "path"); s.glow.setAttribute("class", "is-glow"); svg.append(s.glow); });
      nodeState.slice(1).forEach(s => svg.append(s.wire));
      const live = document.createElementNS("http://www.w3.org/2000/svg", "path");
      live.setAttribute("class", "is-live"); svg.append(live);
      const flash = el("i", { class: "nodes__flash", "aria-hidden": "true" });
      cv.append(flash);
      graph.classList.remove("is-complete");
      let wiring = null, done = false;            // wiring: the node whose wire is being dragged, and the pointer
      const items_ = nodeState.slice(1);
      const overCentre = (cx, cy) => { const r = centre.getBoundingClientRect(), m = 18; return cx > r.left - m && cx < r.right + m && cy > r.top - m && cy < r.bottom + m; };
      const plug = (s, on) => {
        if (done || s.plugged === on) return;
        s.plugged = on; s.node.classList.toggle("is-plugged", on);
        if (on) {
          MD.sfx.blip(520 + items_.filter(x => x.plugged).length * 70);
          centre.classList.remove("is-hit"); void centre.offsetWidth; centre.classList.add("is-hit");   // a glow pulse; the node itself never moves, so wires stay attached
          if (items_.every(x => x.plugged)) success();
        }
      };
      function success() {
        done = true; graph.classList.add("is-complete");
        [660, 880, 1320].forEach((f, i) => setTimeout(() => MD.sfx.blip(f), i * 90));
        flash.animate([{ opacity: 0 }, { opacity: .85, offset: .12 }, { opacity: .25, offset: .4 }, { opacity: .6, offset: .55 }, { opacity: 0 }], { duration: MD.reduceMotion ? 1 : 1300, easing: "ease-out" });
      }
      // nodes: drag the body to move it; drag the port to run a wire, and let go on the centre node to plug it in.
      // Keyboard: Enter or Space on a node plugs it in.
      nodeState.forEach(s => {
        s.node.addEventListener("pointerdown", e => {
          e.preventDefault(); s.node.setPointerCapture(e.pointerId); s.drag = { dx: e.clientX - s.x, dy: e.clientY - s.y }; s.node.classList.add("is-drag");
        });
        s.node.addEventListener("pointermove", e => { if (s.drag) { s.x = e.clientX - s.drag.dx; s.y = e.clientY - s.drag.dy; } });
        s.node.addEventListener("pointerup", () => { s.drag = null; s.node.classList.remove("is-drag"); });
        if (s.centre) return;
        s.node.tabIndex = 0;
        s.node.setAttribute("aria-label", `${$(".node__label", s.node).textContent}: press Enter to plug into ${firstName}`);
        s.node.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); plug(s, true); } });
        const port = $(".node__port--in", s.node);
        port.addEventListener("pointerdown", e => {
          if (done) return;
          e.preventDefault(); e.stopPropagation();
          port.setPointerCapture(e.pointerId);
          const r = cv.getBoundingClientRect();
          plug(s, false);
          wiring = { s, x: e.clientX - r.left, y: e.clientY - r.top };
          graph.classList.add("is-wiring");
        });
        port.addEventListener("pointermove", e => { if (wiring && wiring.s === s) { const r = cv.getBoundingClientRect(); wiring.x = e.clientX - r.left; wiring.y = e.clientY - r.top; centre.classList.toggle("is-target", overCentre(e.clientX, e.clientY)); } });
        const end = e => {
          if (!wiring || wiring.s !== s) return;
          const hit = overCentre(e.clientX, e.clientY);
          wiring = null; live.setAttribute("d", ""); graph.classList.remove("is-wiring"); centre.classList.remove("is-target");
          if (hit) plug(s, true); else MD.sfx.blip(220);
        };
        port.addEventListener("pointerup", end);
        port.addEventListener("pointercancel", end);
      });
      const t0 = performance.now();
      cancelAnimationFrame(nodesRaf);
      const frame = now => {
        nodesRaf = requestAnimationFrame(frame);
        const t = (now - t0) / 1000;
        const pos = nodeState.map(s => {
          const fx = s.drag || MD.reduceMotion ? 0 : Math.sin(t * 0.7 + s.ph) * 6;
          const fy = s.drag || MD.reduceMotion ? 0 : Math.cos(t * 0.55 + s.ph * 1.3) * 7;
          const x = Math.max(8, Math.min(W - s.node.offsetWidth - 8, s.x - s.node.offsetWidth / 2 + fx));
          const y = Math.max(8, Math.min(H - s.node.offsetHeight - 8, s.y - s.node.offsetHeight / 2 + fy));
          s.node.style.transform = `translate(${x}px, ${y}px)`;
          return { x, y, w: s.node.offsetWidth, h: s.node.offsetHeight };
        });
        const c = pos[0];
        nodeState.slice(1).forEach((s, i) => {
          const p = pos[i + 1], right = p.x + p.w / 2 > c.x + c.w / 2;
          s.node.classList.toggle("is-left", !right);
          // the node's port, on the side facing the centre
          const x2 = right ? p.x : p.x + p.w, y2 = p.y + p.h / 2 + 6;
          if (wiring && wiring.s === s) {
            // a loose wire from the port to the pointer
            const k = Math.max(30, Math.abs(wiring.x - x2) * 0.5) * (right ? -1 : 1);
            live.setAttribute("d", `M${x2},${y2} C${x2 + k},${y2} ${wiring.x - k},${wiring.y} ${wiring.x},${wiring.y}`);
          }
          if (!s.plugged) { s.wire.setAttribute("d", ""); s.glow.setAttribute("d", ""); return; }
          // plugged in: from the centre node's side port to this node's port, with horizontal tangents (node-editor style)
          const x1 = right ? c.x + c.w : c.x, y1 = c.y + c.h / 2 + 6;
          const k = Math.max(40, Math.abs(x2 - x1) * 0.5) * (right ? 1 : -1);
          const d = `M${x1},${y1} C${x1 + k},${y1} ${x2 - k},${y2} ${x2},${y2}`;
          s.wire.setAttribute("d", d); s.glow.setAttribute("d", d);
        });
      };
      nodesRaf = requestAnimationFrame(frame);
    }

    // --- Full CV tab: dark sidebar + paper body, in the spirit of the original CV
    const initials = (site.person || site.name || "").split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();
    const side = (title, ...kids) => el("section", { class: "cv2__sec" }, el("h3", { text: title }), ...kids);
    const main = (title, ...kids) => el("section", { class: "cv2__block" }, el("h3", { text: title }), ...kids);
    const timeline = list => el("ol", { class: "cv2__timeline" }, list.map(t => el("li", {},
      el("span", { class: "cv2__when", text: t.when || "" }),
      el("h4", { text: t.title }), t.sub && el("p", { class: "cv2__sub", text: t.sub }),
      points(t.points), t.link && linkOf(t))));
    $("#cv").replaceChildren(el("div", { class: "cv2" },
      el("aside", { class: "cv2__side" },
        el("div", { class: "cv2__mono", text: initials }),
        side("Contact",
          site.email && el("a", { class: "cv2__contact", href: `mailto:${site.email}`, text: site.email }),
          site.phone && el("span", { class: "cv2__contact", text: site.phone }),
          site.github && el("a", { class: "cv2__contact", href: site.github, target: "_blank", rel: "noopener", text: site.github.replace(/^https?:\/\//, "") })),
        side("Skills", el("ul", { class: "cv2__chips" }, skills.map(s => el("li", { text: s })))),
        (site.tools || []).length && side("Tool knowledge", el("ul", { class: "cv2__list cv2__tools" }, site.tools.map(t => el("li", { text: t })))),
        side("Awards", el("ul", { class: "cv2__list" }, awards.map(a => el("li", { text: a }))))),
      el("div", { class: "cv2__main" },
        el("header", { class: "cv2__head" },
          el("h2", { text: site.person || site.name }),
          el("p", { class: "cv2__role", text: "Film & Media Production · Video Editor · Videographer" })),
        main("About me", ...(data.story || [site.bio]).map(p => el("p", { class: "cv2__p", text: p }))),
        main("Work experience", timeline(xp.map(x => ({ when: x.period, title: x.role, sub: x.org, points: x.points, link: x.link })))),
        main("Education & grades", timeline(edu.map(e => ({ when: e.period, title: e.school, sub: e.level, points: e.details })))))));

    // --- "Do you like this CV?"
    //   NO  → the CV crumples into a ball of paper (real 3D); click the ball to toss it into the bin
    //   YES → the CV folds in 3D into an envelope with a wax seal; write a message, send, and it flies off left
    //   If 3D isn't available, a simpler CSS version plays instead.
    (() => {
      const stage = $("#cvStage"), cvEl = $("#cv"), fx = $("#cvFx"), ask = $("#cvAsk");
      if (!stage) return;
      const initials = (site.person || "A H").split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();
      const wait = ms => new Promise(r => setTimeout(r, MD.reduceMotion ? 0 : ms));
      let busy = false, ctx3d = null, extra = [];
      const setAsk = on => $$("button", ask).forEach(b => (b.disabled = !on));
      const rel = elm => { const a = elm.getBoundingClientRect(), s = stage.getBoundingClientRect(); return { x: a.left - s.left, y: a.top - s.top, w: a.width, h: a.height }; };

      function reset() {
        if (ctx3d) { ctx3d.dispose(); ctx3d = null; }
        extra.forEach(e => e.remove()); extra = [];
        fx.replaceChildren(); fx.hidden = true;
        stage.classList.remove("is-fx");
        cvEl.hidden = false; cvEl.style.visibility = "";
        cvEl.getAnimations().forEach(a => a.cancel());
        cvEl.animate([{ opacity: 0, transform: "scale(.97)" }, { opacity: 1, transform: "none" }], { duration: 400, easing: "ease-out" });
        setAsk(true); busy = false;
      }
      async function toStage() {
        busy = true; setAsk(false);
        ask.scrollIntoView({ behavior: MD.reduceMotion ? "auto" : "smooth", block: "start" });
        await wait(350);
      }
      async function try3d() {
        if (!MD.cv3d) return null;
        try { const c = await MD.cv3d.begin(stage, cvEl, initials); cvEl.hidden = true; return c; }
        catch (e) { console.warn("3D paper unavailable, using the simple version", e); return null; }
      }
      const showFx = () => { stage.classList.add("is-fx"); fx.hidden = false; };
      const bringBack = text => [el("p", { class: "cvfx__tip", text }), el("button", { class: "cvfx__again", type: "button", text: "◀ BRING THE CV BACK", onclick: reset })];

      // ---------- NO ----------
      $("#cvNo").addEventListener("click", async () => {
        if (busy) return;
        await toStage();
        const tip = el("p", { class: "cvfx__tip", text: "" });
        const bin = el("div", { class: "pbin", "aria-hidden": "true" }, el("i", { class: "pbin__lid" }), el("i", { class: "pbin__body" }));
        const binIt = async (flyToBin) => {
          tip.textContent = "";
          await flyToBin();
          MD.sfx.clunk();
          bin.animate([{ transform: "rotate(0)" }, { transform: "rotate(-6deg)" }, { transform: "rotate(4deg)" }, { transform: "rotate(0)" }], { duration: 400 });
          $(".pbin__lid", bin).animate([{ transform: "rotate(0)" }, { transform: "rotate(-24deg) translateY(-4px)" }, { transform: "rotate(0)" }], { duration: 420 });
          await wait(450);
          fx.append(...bringBack("Binned. Thanks for having a look anyway."));
          tip.remove();
        };

        ctx3d = await try3d();
        if (ctx3d) {
          // real 3D: cut the top page off, crumple it where it is, then float the ball up next to your bin
          await ctx3d.cut();
          MD.sfx.static(0.3);
          await ctx3d.crumple();
          showFx();
          const box = rel(fx), fh = 560, bx = box.x + box.w * 0.3, by = box.y + fh * 0.55;
          await ctx3d.moveTo(bx, by);
          ctx3d.fit(Math.max(fh, box.h));
          await ctx3d.bin(box.x + box.w * 0.72, box.y + fh * 0.92, 340).catch(e => console.warn("bin model", e));
          tip.textContent = "Click the paper ball to bin it";
          const hit = el("button", { class: "pball-hit", type: "button", "aria-label": "Throw the paper ball in the bin", style: `left:${bx - 75}px;top:${by - 75}px` });
          stage.append(hit); extra.push(hit);
          fx.append(tip);
          hit.addEventListener("click", async () => {
            hit.remove(); tip.textContent = "";
            await ctx3d.toss();
            MD.sfx.clunk();
            await wait(300);
            const [msg, again] = bringBack("Binned. Thanks for having a look anyway.");
            fx.append(msg); stage.append(again); extra.push(again);   // the button sits above the 3D layer
            tip.remove();
          }, { once: true });
          return;
        }

        // simple version
        const crumple = cvEl.animate([
          { transform: "none", borderRadius: "6px" },
          { transform: "scale(.35) rotate(12deg)", borderRadius: "40%", offset: .7 },
          { transform: "scale(.12) rotate(-30deg)", borderRadius: "50%", opacity: 0 }
        ], { duration: MD.reduceMotion ? 1 : 900, easing: "cubic-bezier(.6,0,.4,1)", fill: "forwards" });
        await crumple.finished;
        cvEl.hidden = true; showFx();
        const ball = el("button", { class: "pball", type: "button", "aria-label": "Throw the paper ball in the bin" });
        tip.textContent = "Click the paper ball to bin it";
        fx.append(tip, ball, bin);
        ball.addEventListener("click", () => {
          ball.disabled = true;
          binIt(async () => {
            const b = ball.getBoundingClientRect(), t = bin.getBoundingClientRect();
            const dx = t.left + t.width / 2 - (b.left + b.width / 2), dy = t.top + 10 - (b.top + b.height / 2);
            await ball.animate([
              { transform: "translate(0,0) rotate(0)" },
              { transform: `translate(${dx * .5}px, ${dy - 170}px) rotate(260deg)`, offset: .5 },
              { transform: `translate(${dx}px, ${dy + 40}px) rotate(560deg) scale(.6)`, opacity: 0 }
            ], { duration: MD.reduceMotion ? 1 : 900, fill: "forwards" }).finished;
          });
        }, { once: true });
      });

      // ---------- YES ----------
      $("#cvYes").addEventListener("click", async () => {
        if (busy) return;
        await toStage();
        const status = el("p", { class: "mailform__status", role: "status" });
        const form = el("form", { class: "mailform", autocomplete: "on" },
          el("h3", { text: "Send me a message" }),
          el("label", {}, el("span", { text: "Your name" }), el("input", { name: "name", required: true, maxlength: "80" })),
          el("label", {}, el("span", { text: "Your email (so I can reply)" }), el("input", { name: "email", type: "email", required: true, maxlength: "120" })),
          el("label", {}, el("span", { text: "Message" }), el("textarea", { name: "message", rows: "5", required: true, maxlength: "3000" })),
          el("div", { class: "mailform__row" },
            el("button", { class: "mailform__send", type: "submit", text: "SEND ▸" }),
            el("button", { class: "mailform__cancel", type: "button", text: "CANCEL", onclick: reset })),
          status);
        const scene = el("div", { class: "letterscene" });
        const wrap = el("div", { class: "letterwrap" }, scene, form);
        let sendAway;

        ctx3d = await try3d();
        if (ctx3d) {
          // real 3D: cut the top page off, fold it into thirds where it is, then into the envelope
          await ctx3d.cut();
          await ctx3d.foldThirds();
          // pick the letter up (smaller, about 400px wide) and set out the envelope on the left, the message form on the right
          showFx(); fx.append(wrap);
          const sb0 = rel(scene), k = Math.min(400, sb0.w * 0.86) / ctx3d.letter.w, EH = ctx3d.letter.h * k * 1.26;
          scene.style.height = `${Math.round(EH * 2.1 + 40)}px`;       // room for the letter to lift clear before it slides in
          const sb = rel(scene);
          ctx3d.fit(Math.max(560, rel(fx).h));
          await ctx3d.moveLetterTo(sb.x + sb.w / 2, sb.y + sb.h - EH * 0.55 - 20, k);
          await ctx3d.envelope();
          MD.sfx.clunk();
          sendAway = () => ctx3d.send();
        } else {
          // simple version: a flat letter folds and drops into a CSS envelope
          const panel = cls => el("div", { class: `letter__p letter__p--${cls}` }, el("span", { class: "letter__face" }), el("span", { class: "letter__back" }));
          const letter = el("div", { class: "letter" }, panel("top"), panel("mid"), panel("bot"));
          const envelope = el("div", { class: "env" }, el("i", { class: "env__back" }), letter, el("i", { class: "env__pocket" }), el("i", { class: "env__flap" }), el("span", { class: "env__seal", text: initials }));
          scene.append(envelope);
          await cvEl.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(.4)" }], { duration: MD.reduceMotion ? 1 : 500, fill: "forwards" }).finished;
          cvEl.hidden = true; showFx(); fx.append(wrap);
          for (const [fn, ms] of [[() => letter.classList.add("is-in"), 500], [() => $(".letter__p--top", letter).classList.add("is-folded"), 650], [() => $(".letter__p--bot", letter).classList.add("is-folded"), 650],
            [() => envelope.classList.add("is-in"), 450], [() => letter.classList.add("is-stowed"), 600], [() => envelope.classList.add("is-closed"), 550], [() => envelope.classList.add("is-sealed"), 400]]) { fn(); await wait(ms); }
          sendAway = () => scene.animate([{ transform: "none" }, { transform: "translateX(30px) rotate(3deg)", offset: .15 }, { transform: "translateX(-140vw) rotate(-14deg)" }],
            { duration: MD.reduceMotion ? 1 : 1100, easing: "cubic-bezier(.6,0,.4,1)", fill: "forwards" }).finished;
        }
        form.classList.add("is-in");
        $("input", form).focus({ preventScroll: true });

        form.addEventListener("submit", async e => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(form));
          const send = $(".mailform__send", form);
          send.disabled = true; status.textContent = "Sending…";
          if (await MD.sendMail(data)) {
            status.textContent = "";
            form.classList.remove("is-in");
            MD.sfx.whir(0.6);
            await sendAway();
            wrap.replaceChildren(el("div", { class: "cvfx__sent" }, ...bringBack("Sent! Thanks, I'll get back to you soon.")));
          } else {
            send.disabled = false;
            status.replaceChildren("Couldn't send just now. ",
              el("a", { href: `mailto:${site.email || ""}?subject=${encodeURIComponent("Portfolio message from " + (data.name || ""))}&body=${encodeURIComponent(data.message || "")}`, text: "Email me instead ↗" }));
          }
        });
      });

      // get the snapshot library ready while the visitor reads
      if (MD.cv3d) MD.cv3d.preload().catch(() => {});
      else addEventListener("cv3d-ready", () => MD.cv3d.preload().catch(() => {}), { once: true });
    })();

    // --- My Story tab
    $("#story").append(
      el("p", { class: "story__kicker", text: "MY STORY" }),
      el("h2", { text: site.person || site.name }),
      ...(data.story || []).map(p => el("p", { text: p })));

    // --- tabs
    const tabs = $$(".ptabs .tab");
    const navXp = $('.osdbar__nav a[href="experience.html"]');
    const heads = { xp: ["EXPERIENCE", "Who I've worked with and what I bring to a project."], cv: ["FULL CV", "Everything on one page."], story: ["MY STORY", "Where I'm coming from."] };
    const show = id => {
      tabs.forEach(t => t.setAttribute("aria-selected", String(t.id === `t-${id}`)));
      $$(".ppanel").forEach(p => (p.hidden = p.id !== `p-${id}`));
      // page heading follows the tab
      $(".phero__title").textContent = heads[id][0];
      $(".phero__lead").textContent = heads[id][1];
      // keep the top bar in step: EXPERIENCE, FULL CV or MY STORY lit
      navXp.toggleAttribute("aria-current", id === "xp");
      if (id === "xp") navXp.setAttribute("aria-current", "page");
      $$(".osdbar__nav a[data-tab]").forEach(a => (a.dataset.tab === id ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    };
    tabs.forEach(t => t.addEventListener("click", () => { const id = t.id.slice(2); show(id); history.replaceState(null, "", `#${id}`); }));
    const fromHash = () => { const h = location.hash.slice(1); show(["cv", "story"].includes(h) ? h : "xp"); };
    addEventListener("hashchange", () => { fromHash(); scrollTo({ top: 0 }); });
    fromHash();
  }
})();
