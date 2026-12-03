/* Shared helpers: sound engine, film grain, timecode, small DOM utils. */
(() => {
  "use strict";
  const MD = (window.MD = {});
  MD.data = window.PORTFOLIO || { site: {} };
  MD.reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  MD.$ = (s, r = document) => r.querySelector(s);
  MD.$$ = (s, r = document) => [...r.querySelectorAll(s)];
  MD.el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k === "html") n.innerHTML = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    }
    kids.flat().forEach(c => c != null && c !== false && n.append(c));
    return n;
  };
  MD.fmt = s => {
    if (!isFinite(s)) return "0:00";
    s = Math.floor(s);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };
  MD.sleep = ms => new Promise(r => setTimeout(r, ms));

  /* Send a message to your inbox through FormSubmit (formsubmit.co), since a static site can't send email itself.
     The first message sent triggers a one-time activation email to that address; click the link in it once. */
  // resolves to { ok, needsActivation }
  MD.sendMail = async ({ name = "", email = "", message = "", honey = "" }) => {
    const c = MD.data.contact || {}, to = c.to || (MD.data.site || {}).email;
    if (!to) return { ok: false };
    try {
      const r = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(to)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ name, email, message, _replyto: email, _subject: c.subject || `Portfolio message from ${name}`,
          _template: "table", _captcha: "false", _honey: honey })
      });
      const j = await r.json().catch(() => ({}));
      const ok = r.ok && (j.success === true || j.success === "true");
      return { ok, needsActivation: !ok && /activat/i.test(j.message || "") };
    } catch { return { ok: false }; }
  };
  /* ---------- Site text ---------- */
  MD.fillSite = () => {
    const site = MD.data.site || {};
    MD.$$("[data-site]").forEach(n => { const v = site[n.dataset.site]; if (v) n.textContent = v; });
    MD.$$("[data-year]").forEach(n => (n.textContent = new Date().getFullYear()));
    MD.$$("[data-github]").forEach(a => { if (site.github) a.href = site.github; else a.hidden = true; });
    MD.$$("[data-email]").forEach(a => { if (site.email) a.href = `mailto:${site.email}`; else a.hidden = true; });
    MD.bgm.credit();
  };

  /* ---------- Background soundtrack ----------
     Plays the playlist in order on every page (back to the first song after
     the last) and fades in. The credit shows whichever song is playing.
     Whenever another video or audio element starts, that element is held back
     until the soundtrack has faded out, and it fades back in once nothing else is playing. */
  MD.bgm = (() => {
    const cfg = MD.data.soundtrack || {};
    const list = (cfg.tracks || (cfg.file ? [cfg] : [])).filter(t => t && t.file);
    const credit = () => {
      const t = list[idx];
      MD.$$("[data-credit]").forEach(n => {
        if (!t) { n.hidden = true; return; }
        const by = t.artist || cfg.artist;
        n.textContent = `♪ Now playing: "${t.title || "Untitled"}"${by ? ` by ${by}` : ""}`;
      });
    };
    let idx = Math.min(+sessionStorage.getItem("md-bgm-i") || 0, Math.max(0, list.length - 1));
    if (!list.length) return { start() {}, sync() {}, credit, hold() {} };
    const a = new Audio(list[idx].file);
    a.preload = "auto"; a.volume = 0;
    a.loop = list.length === 1;
    // next song when one ends; the credit follows
    a.addEventListener("ended", () => {
      idx = (idx + 1) % list.length;
      sessionStorage.setItem("md-bgm-i", String(idx));
      sessionStorage.setItem("md-bgm-t", "0");
      a.src = list[idx].file;
      credit();
      if (audible()) { a.volume = 0; a.play().then(() => fade(TARGET, 1500)).catch(() => {}); }
    });
    const TARGET = Math.max(0, Math.min(1, cfg.volume ?? 0.35));
    const others = new Set();
    let want = false, raf = 0, armed = false, timer = 0;

    const fade = (to, ms) => new Promise(res => {
      cancelAnimationFrame(raf);
      const from = a.volume, t0 = performance.now();
      const step = now => {
        if (to > 0 && !audible()) { a.volume = 0; a.pause(); return res(); }   // a video started mid-fade
        const k = Math.min(1, (now - t0) / ms);
        a.volume = Math.min(1, Math.max(0, from + (to - from) * k));
        if (k < 1) raf = requestAnimationFrame(step); else res();
      };
      raf = requestAnimationFrame(step);
    });
    const audible = () => want && !MD.muted && others.size === 0;

    async function sync(ms = 2500) {
      if (audible()) {
        if (a.paused) {
          const t = +sessionStorage.getItem("md-bgm-t") || 0;
          if (t && !a.currentTime) a.currentTime = t;
          try { await a.play(); } catch { return arm(); }
          if (!audible()) { a.pause(); return; }   // a video started while the music was starting
        }
        await fade(TARGET, ms);
      } else if (!a.paused) {
        await fade(0, Math.min(ms, 700));
        if (!audible()) a.pause();
      }
    }
    // browsers only allow sound after the visitor clicks or presses a key
    function arm() {
      if (armed) return;
      armed = true;
      const go = () => { armed = false; removeEventListener("pointerdown", go, true); removeEventListener("keydown", go, true); sync(); };
      addEventListener("pointerdown", go, true);
      addEventListener("keydown", go, true);
    }

    const onPlay = async e => {
      const m = e.target;
      if (m === a || !(m instanceof HTMLMediaElement) || m._bgmHold) return;
      others.add(m);
      clearTimeout(timer);
      if (!a.paused && a.volume > 0.01) {
        m._bgmHold = true;            // hold the video/track until the music is gone
        m.pause();
        await fade(0, 700);
        a.pause();
        m._bgmHold = false;
        m.play().catch(() => {});
      } else if (!a.paused) { a.pause(); }
    };
    document.addEventListener("play", onPlay, true);
    document.addEventListener("playing", e => { if (!others.has(e.target)) onPlay(e); }, true);
    const done = e => {
      const m = e.target;
      if (m === a || !(m instanceof HTMLMediaElement) || m._bgmHold) return;
      others.delete(m);
      clearTimeout(timer);
      timer = setTimeout(() => sync(2000), 700);  // brief gap so skipping tracks doesn't bring it back
    };
    document.addEventListener("pause", done, true);
    document.addEventListener("ended", done, true);
    document.addEventListener("emptied", done, true);
    addEventListener("pagehide", () => {
      sessionStorage.setItem("md-bgm-i", String(idx));
      sessionStorage.setItem("md-bgm-t", String(a.currentTime || 0));
    });

    // hold(true) fades the music out for something that isn't a <video>/<audio> (e.g. an embedded game)
    const holdToken = {};
    const hold = on => { on ? others.add(holdToken) : others.delete(holdToken); sync(on ? 700 : 2000); };
    return { start() { want = true; sync(); }, sync, credit, hold, audio: a };
  })();

  /* ---------- Sound (all synthesized, no files) ---------- */
  let ac = null, master = null, humNodes = null;
  MD.muted = localStorage.getItem("md-mute") === "1";
  const ctx = () => {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = MD.muted ? 0 : 1;
      master.connect(ac.destination);
    }
    if (ac.state === "suspended") ac.resume();
    return ac;
  };
  const noiseBuf = (secs = 1) => {
    const c = ctx(), b = c.createBuffer(1, c.sampleRate * secs, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  };
  const env = (g, t, a, peak, dur) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  };

  MD.sfx = {
    blip(freq = 880) {
      const c = ctx(); if (!c) return;
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = "square"; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 1.5, t + 0.05);
      env(g, t, 0.004, 0.05, 0.09);
      o.connect(g).connect(master); o.start(t); o.stop(t + 0.1);
    },
    select() { this.blip(660); setTimeout(() => this.blip(990), 60); },
    clunk() {
      const c = ctx(); if (!c) return;
      const t = c.currentTime;
      const o = c.createOscillator(), g = c.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
      env(g, t, 0.003, 0.5, 0.25); o.connect(g).connect(master); o.start(t); o.stop(t + 0.3);
      const n = c.createBufferSource(), f = c.createBiquadFilter(), ng = c.createGain();
      n.buffer = noiseBuf(0.2); f.type = "bandpass"; f.frequency.value = 1800; f.Q.value = 1.2;
      env(ng, t, 0.002, 0.35, 0.12); n.connect(f).connect(ng).connect(master); n.start(t);
    },
    whir(dur = 1.1) {
      const c = ctx(); if (!c) return;
      const t = c.currentTime, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      n.buffer = noiseBuf(dur); f.type = "bandpass"; f.Q.value = 6;
      f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(900, t + dur * 0.6); f.frequency.linearRampToValueAtTime(500, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12, t + 0.15); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      n.connect(f).connect(g).connect(master); n.start(t);
    },
    powerOn() {
      const c = ctx(); if (!c) return;
      const t = c.currentTime;
      const o = c.createOscillator(), g = c.createGain();
      o.type = "sine"; o.frequency.value = 15600;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.025, t + 0.05); g.gain.linearRampToValueAtTime(0.012, t + 1.5); g.gain.linearRampToValueAtTime(0.0001, t + 2.5);
      o.connect(g).connect(master); o.start(t); o.stop(t + 2.6);
      const thump = c.createOscillator(), tg = c.createGain();
      thump.frequency.setValueAtTime(80, t); thump.frequency.exponentialRampToValueAtTime(30, t + 0.3);
      env(tg, t, 0.005, 0.4, 0.35); thump.connect(tg).connect(master); thump.start(t); thump.stop(t + 0.4);
    },
    static(dur = 0.7) {
      const c = ctx(); if (!c) return;
      const t = c.currentTime, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      n.buffer = noiseBuf(dur); f.type = "highpass"; f.frequency.value = 900;
      g.gain.setValueAtTime(0.09, t); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      n.connect(f).connect(g).connect(master); n.start(t);
    },
    /* Logo jingle: warm detuned arpeggio with tape warble, then the tape slows down. */
    jingle() {
      const c = ctx(); if (!c) return;
      const t = c.currentTime;
      const bus = c.createGain(); bus.gain.value = 0.9;
      const delay = c.createDelay(); delay.delayTime.value = 0.23;
      const fb = c.createGain(); fb.gain.value = 0.32;
      const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 3200;
      bus.connect(lp); lp.connect(master); lp.connect(delay); delay.connect(fb).connect(delay); delay.connect(master);
      const lfo = c.createOscillator(), lfoG = c.createGain();
      lfo.frequency.value = 5.2; lfoG.gain.value = 9; lfo.connect(lfoG); lfo.start(t); lfo.stop(t + 4);

      const note = (f, start, len, vol = 0.07, type = "triangle") => {
        [-6, 6].forEach(det => {
          const o = c.createOscillator(), g = c.createGain();
          o.type = type; o.frequency.value = f; o.detune.value = det;
          lfoG.connect(o.detune);
          // slow-down at the end of the jingle
          o.detune.setValueAtTime(det, t + 2.5);
          o.detune.linearRampToValueAtTime(det - 140, t + 3.6);
          env(g, t + start, 0.02, vol, len);
          o.connect(g).connect(bus); o.start(t + start); o.stop(t + start + len + 0.05);
        });
      };
      // sub swell
      const sub = c.createOscillator(), sg = c.createGain();
      sub.frequency.value = 73.4; sg.gain.setValueAtTime(0.0001, t); sg.gain.exponentialRampToValueAtTime(0.22, t + 0.4); sg.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
      sub.connect(sg).connect(master); sub.start(t); sub.stop(t + 3.3);
      // D - A - C# - F# arpeggio, then Dmaj9 chord
      [[293.66, 0], [440, 0.16], [554.37, 0.32], [739.99, 0.48]].forEach(([f, s]) => note(f, s, 0.6, 0.06));
      [293.66, 369.99, 440, 554.37, 659.25].forEach(f => note(f, 0.78, 2.9, 0.045, "sine"));
      note(1108.73, 0.8, 1.6, 0.02, "sine");
    },
    humStart() {
      if ((MD.data.soundtrack || {}).file) return;   // the soundtrack replaces the hum
      const c = ctx(); if (!c || humNodes) return;
      const g = c.createGain(); g.gain.value = 0;
      const a = c.createOscillator(); a.frequency.value = 60;
      const b = c.createOscillator(); b.type = "sawtooth"; b.frequency.value = 120;
      const bf = c.createBiquadFilter(); bf.type = "lowpass"; bf.frequency.value = 400;
      const bg = c.createGain(); bg.gain.value = 0.25;
      a.connect(g); b.connect(bf).connect(bg).connect(g); g.connect(master);
      a.start(); b.start();
      g.gain.linearRampToValueAtTime(0.018, c.currentTime + 2.5);
      humNodes = { g, a, b };
    },
    humStop() {
      if (!humNodes) return;
      const { g, a, b } = humNodes, t = ac.currentTime;
      g.gain.linearRampToValueAtTime(0, t + 0.5); a.stop(t + 0.6); b.stop(t + 0.6);
      humNodes = null;
    }
  };

  MD.unlockAudio = () => ctx();
  MD.audioReady = () => !!ac && ac.state === "running";

  MD.setMuted = m => {
    MD.muted = m;
    localStorage.setItem("md-mute", m ? "1" : "0");
    if (master) master.gain.value = m ? 0 : 1;
    if (MD.bgm) MD.bgm.sync(800);
    MD.$$("[data-sound-toggle]").forEach(b => {
      b.setAttribute("aria-pressed", String(!m));
      b.textContent = m ? "SOUND OFF" : "SOUND ON";
    });
  };
  MD.bindSound = () => {
    MD.$$("[data-sound-toggle]").forEach(b => b.addEventListener("click", () => { MD.setMuted(!MD.muted); if (!MD.muted) MD.sfx.blip(); }));
    MD.setMuted(MD.muted);
    document.addEventListener("pointerover", e => {
      const t = e.target.closest("[data-sfx]");
      if (t && !t.contains(e.relatedTarget) && ac) MD.sfx.blip(1200);
    });
    document.addEventListener("click", e => { if (e.target.closest("[data-sfx]")) MD.sfx.select(); });
  };

  /* ---------- Noise canvas (film grain / TV static) ---------- */
  MD.noise = (canvas, { w = 160, h = 100, fps = 24, alpha = 255, tint = null } = {}) => {
    canvas.width = w; canvas.height = h;
    const c = canvas.getContext("2d"), img = c.createImageData(w, h), d = img.data;
    let raf = 0, last = 0, running = false;
    const frame = now => {
      raf = requestAnimationFrame(frame);
      if (now - last < 1000 / fps) return;
      last = now;
      for (let i = 0; i < d.length; i += 4) {
        const v = (Math.random() * 255) | 0;
        d[i] = tint ? tint[0] * v / 255 : v; d[i + 1] = tint ? tint[1] * v / 255 : v; d[i + 2] = tint ? tint[2] * v / 255 : v;
        d[i + 3] = alpha;
      }
      c.putImageData(img, 0, 0);
    };
    return {
      start() { if (!running) { running = true; raf = requestAnimationFrame(frame); } },
      stop() { running = false; cancelAnimationFrame(raf); }
    };
  };
  MD.grain = () => {
    const cv = MD.$(".grain");
    if (!cv || MD.reduceMotion) return;
    MD.noise(cv, { w: 200, h: 120, fps: 18, alpha: 255 }).start();
  };

  /* ---------- Running VHS timecode ---------- */
  MD.timecode = () => {
    const els = MD.$$("[data-timecode]");
    if (!els.length) return;
    const start = performance.now();
    const tick = () => {
      const s = Math.floor((performance.now() - start) / 1000);
      const txt = `SP ${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
      els.forEach(e => (e.textContent = txt));
    };
    tick(); setInterval(tick, 1000);
  };
})();
