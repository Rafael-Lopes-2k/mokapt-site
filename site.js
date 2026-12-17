// MOKAPT site: language switch and the video / motion scrubber in the hero.
(function () {
  // ---- language
  var saved = localStorage.getItem("mokapt.site.lang");
  var lang = saved || ((navigator.language || "en").toLowerCase().indexOf("pt") === 0 ? "pt" : "en");
  function setLang(l) {
    document.documentElement.setAttribute("data-lang", l);
    document.documentElement.lang = l === "pt" ? "pt-BR" : "en";
    document.querySelectorAll("[data-set-lang]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-set-lang") === l ? "true" : "false");
    });
  }
  document.querySelectorAll("[data-set-lang]").forEach(function (b) {
    b.addEventListener("click", function () {
      var l = b.getAttribute("data-set-lang");
      localStorage.setItem("mokapt.site.lang", l);
      setLang(l);
    });
  });
  setLang(lang);

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(pointer: fine)").matches;

  // ---- scroll: header glass, reading progress, hero fades and drifts away, studio shot settles
  var top = document.getElementById("top");
  var bar = document.getElementById("progress");
  var heroText = document.querySelector(".hero-text");
  var viewer = document.getElementById("viewer");
  var shot = document.querySelector(".shot");
  function onScroll() {
    var y = window.scrollY, max = document.documentElement.scrollHeight - innerHeight;
    top.classList.toggle("scrolled", y > 24);
    bar.style.transform = "scaleX(" + (max > 0 ? y / max : 0) + ")";
    if (!reduce) {
      var k = Math.min(1, y / (innerHeight * 0.85));
      heroText.style.opacity = String(1 - k);
      heroText.style.transform = "translateY(" + (y * 0.28) + "px)";
      viewer.style.translate = "0 " + (y * 0.12) + "px";
      if (shot) {
        var r = shot.getBoundingClientRect();
        var t = Math.max(0, Math.min(1, (r.top - innerHeight * 0.25) / (innerHeight * 0.75)));
        shot.style.setProperty("--tilt", t.toFixed(3));
      }
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  // ---- sections fade in as they arrive and out as they leave
  var items = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var el = e.target;
        if (e.isIntersecting) {
          var siblings = el.parentNode.querySelectorAll(":scope > .reveal");
          el.style.transitionDelay = Math.max(0, Array.prototype.indexOf.call(siblings, el)) * 90 + "ms";
          el.classList.add("in");
        } else if (e.boundingClientRect.top > 0 || e.boundingClientRect.bottom < 0) {
          el.style.transitionDelay = "0ms";
          el.classList.remove("in");
        }
      });
    }, { rootMargin: "-6% 0px -6% 0px" });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add("in"); });
  }

  // ---- numbers count up when they come into view
  var counters = document.querySelectorAll("[data-count]");
  var cio = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target, to = +el.getAttribute("data-count"), t0 = performance.now(), dur = 1400;
      cio.unobserve(el);
      if (reduce || to === 0) return;
      (function step(t) {
        var u = Math.min(1, (t - t0) / dur), ease = 1 - Math.pow(1 - u, 4);
        el.textContent = Math.round(to * ease);
        if (u < 1) requestAnimationFrame(step);
      })(t0);
    });
  }, { threshold: 0.6 }) : null;
  if (cio) counters.forEach(function (el) { cio.observe(el); });

  // ---- cards: a light that follows the cursor
  document.querySelectorAll(".card, .exports li, .edition").forEach(function (el) {
    el.addEventListener("pointermove", function (ev) {
      var r = el.getBoundingClientRect();
      el.style.setProperty("--mx", ev.clientX - r.left + "px");
      el.style.setProperty("--my", ev.clientY - r.top + "px");
    });
  });

  // ---- the hero viewer leans toward the cursor
  var frame = document.querySelector(".viewer-frame");
  if (fine && !reduce && frame) {
    viewer.addEventListener("pointermove", function (ev) {
      var r = viewer.getBoundingClientRect();
      var px = (ev.clientX - r.left) / r.width - 0.5, py = (ev.clientY - r.top) / r.height - 0.5;
      frame.style.transform = "rotateY(" + (px * 8).toFixed(2) + "deg) rotateX(" + (-py * 6).toFixed(2) + "deg)";
    });
    viewer.addEventListener("pointerleave", function () { frame.style.transform = ""; });
  }

  // ---- stats: the test grid lights up like clips passing
  var cells = document.getElementById("cells");
  if (cells) for (var ci = 0; ci < 36; ci++) {
    var cell = document.createElement("i");
    cell.style.animationDelay = (-Math.random() * 4.8).toFixed(2) + "s";
    cells.appendChild(cell);
  }

  // ---- how it works: film -> capture -> export, one looping scene
  var pipeEl = document.getElementById("pipeline");
  if (pipeEl) {
    var pc = document.getElementById("pipe"), px = pc.getContext("2d"), PW = pc.width, PH = pc.height;
    var pv = document.getElementById("pipeclip"), pm = null, pimg = new Image();
    pimg.src = pv.getAttribute("poster");
    fetch(pv.getAttribute("data-motion")).then(function (r) { return r.json(); }).then(function (m) { pm = m; });
    var steps = pipeEl.querySelectorAll(".pipe-steps li");
    var DUR = [3.2, 4.2, 4.4], phase = -1, phaseAt = 0, pipeOn = false;
    // ?demo=1:0.6 holds the scene at a phase and time (for screenshots)
    var freeze = (location.search.match(/demo=(\d):([\d.]+)/) || null);
    if (freeze) freeze = [+freeze[1], +freeze[2]];
    function setPhase(k) {
      phase = k; phaseAt = performance.now();
      pipeEl.setAttribute("data-phase", "");
      void pipeEl.offsetWidth;                       // restart the CSS animations of this phase
      pipeEl.setAttribute("data-phase", String(k));
      steps.forEach(function (li, i) { li.classList.toggle("on", i === k); li.style.setProperty("--dur", DUR[k] + "s"); });
    }
    steps.forEach(function (li, i) { li.addEventListener("click", function () { setPhase(i); }); });
    new IntersectionObserver(function (e) {
      pipeOn = e[0].isIntersecting;
      if (pipeOn) {
        if (!pv.src) pv.src = pv.getAttribute("data-src");
        pv.play().catch(function () {});
        if (phase < 0) setPhase(0);
      } else pv.pause();
    }, { threshold: 0.3 }).observe(pipeEl);

    function floor(alpha) {
      px.strokeStyle = "rgba(167,139,250," + (0.14 * alpha) + ")"; px.lineWidth = 1;
      var hz = PH * 0.42, vx = PW / 2;
      for (var i = -10; i <= 10; i++) { px.beginPath(); px.moveTo(vx + i * PW * 0.02, hz); px.lineTo(vx + i * PW * 0.34, PH); px.stroke(); }
      for (var k = 1; k <= 10; k++) { var y = hz + (PH - hz) * Math.pow(k / 10, 2.1); px.beginPath(); px.moveTo(0, y); px.lineTo(PW, y); px.stroke(); }
    }
    function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
    (function drawPipe(now) {
      requestAnimationFrame(drawPipe);
      if (!pipeOn) return;
      if (freeze) { if (phase !== freeze[0]) setPhase(freeze[0]); }
      else if (phase >= 0 && (now - phaseAt) / 1000 > DUR[phase] && !reduce) setPhase((phase + 1) % 3);
      var t = freeze ? freeze[1] : phase < 0 ? 0 : Math.min(1, (now - phaseAt) / 1000 / DUR[phase]);
      var src = pv.readyState >= 2 ? pv : (pimg.complete && pimg.naturalWidth ? pimg : null);
      px.fillStyle = "#0d0a18"; px.fillRect(0, 0, PW, PH);
      var videoAlpha = phase === 2 ? 1 - ease(t * 2.5) : phase === 1 ? 0.75 : 1;
      if (phase === 2) { var g = px.createLinearGradient(0, 0, 0, PH); g.addColorStop(0, "#0d0a18"); g.addColorStop(1, "#16112a"); px.fillStyle = g; px.fillRect(0, 0, PW, PH); floor(ease(t * 2.5)); }
      if (src && videoAlpha > 0) { px.globalAlpha = videoAlpha; px.drawImage(src, 0, 0, PW, PH); px.globalAlpha = 1; }
      if (!pm || pv.readyState < 2) return;
      var n = pm.frames.length, ft = Math.min(n - 1, shownTime(pv) * pm.fps), i = Math.floor(ft), u = ft - i;
      var a = pm.frames[i], b = pm.frames[Math.min(n - 1, i + 1)];
      function P(k) { var p = a[k], q = b[k] || p; return [(p[0] + (q[0] - p[0]) * u) * PW, (p[1] + (q[1] - p[1]) * u) * PH]; }
      if (phase === 0) {                                   // a camera's viewfinder
        px.strokeStyle = "rgba(255,255,255,0.85)"; px.lineWidth = 3;
        [[24, 24, 1, 1], [PW - 24, 24, -1, 1], [24, PH - 24, 1, -1], [PW - 24, PH - 24, -1, -1]].forEach(function (c) {
          px.beginPath(); px.moveTo(c[0], c[1] + 34 * c[3]); px.lineTo(c[0], c[1]); px.lineTo(c[0] + 34 * c[2], c[1]); px.stroke();
        });
        if (Math.floor(now / 600) % 2) { px.fillStyle = "#ef4444"; px.beginPath(); px.arc(46, 52, 7, 0, 7); px.fill(); }
        px.fillStyle = "#fff"; px.font = "600 15px JetBrains Mono, monospace";
        px.fillText("REC  00:0" + Math.floor(pv.currentTime) + ":" + String(Math.floor((pv.currentTime % 1) * 24)).padStart(2, "0"), 62, 57);
        return;
      }
      var scan = phase === 1 ? ease(t / 0.45) * (PH + 40) - 20 : PH + 100;
      if (phase === 1 && t < 0.5) {                        // the detector sweeps the frame
        var sg = px.createLinearGradient(0, scan - 60, 0, scan);
        sg.addColorStop(0, "rgba(63,208,224,0)"); sg.addColorStop(1, "rgba(63,208,224,0.25)");
        px.fillStyle = sg; px.fillRect(0, scan - 60, PW, 60);
        px.fillStyle = "#3fd0e0"; px.fillRect(0, scan - 1, PW, 2);
      }
      var grow = phase === 1 ? ease((t - 0.5) / 0.35) : 1;
      if (phase === 1) {                                   // detected points pop in behind the sweep
        var mp = pm.mp && pm.mp[i];
        if (mp) mp.forEach(function (p) {
          if (!p || p[1] * PH > scan) return;
          var age = Math.min(1, (scan - p[1] * PH) / 80);
          px.fillStyle = "rgba(63,208,224," + (1 - grow * 0.6) + ")";
          px.beginPath(); px.arc(p[0] * PW, p[1] * PH, 3 + 3 * (1 - age) + 2, 0, 7); px.fill();
        });
      }
      if (grow > 0) {                                      // the skeleton grows out from the hips
        px.lineCap = "round"; px.strokeStyle = "#ff8a3d"; px.lineWidth = phase === 2 ? 10 : 7;
        px.shadowColor = "rgba(255,138,61,0.6)"; px.shadowBlur = phase === 2 ? 18 : 10;
        pm.bones.forEach(function (bn) {
          if (!a[bn[0]] || !a[bn[1]]) return;
          var p = P(bn[0]), q = P(bn[1]);
          px.beginPath(); px.moveTo(p[0], p[1]); px.lineTo(p[0] + (q[0] - p[0]) * grow, p[1] + (q[1] - p[1]) * grow); px.stroke();
        });
        px.shadowBlur = 0; px.fillStyle = "#f4efe9";
        Object.keys(a).forEach(function (k) { var p = P(k); px.beginPath(); px.arc(p[0], p[1], 3.5 * grow + 0.5, 0, 7); px.fill(); });
      }
      if (phase === 2) {                                   // keyframes landing on a timeline
        var y = PH - 26, x0 = 30, x1 = PW - 30, keys = Math.floor(ease(t / 0.8) * 12);
        px.strokeStyle = "rgba(255,255,255,0.18)"; px.lineWidth = 2; px.beginPath(); px.moveTo(x0, y); px.lineTo(x1, y); px.stroke();
        px.fillStyle = "#ffb27a";
        for (var kk = 0; kk <= keys; kk++) {
          var kx = x0 + (x1 - x0) * kk / 12;
          px.save(); px.translate(kx, y); px.rotate(Math.PI / 4); px.fillRect(-5, -5, 10, 10); px.restore();
        }
      }
    })(0);
  }

  // ---- studio recording: play the visible language's video while on screen, chapters follow it
  var studioShot = document.querySelector(".shot");
  var chapters = document.getElementById("chapters");
  if (studioShot && chapters) {
    var vids = studioShot.querySelectorAll("video"), shotOn = false;
    function liveVideo() { return Array.prototype.find.call(vids, function (v) { return v.offsetParent !== null; }); }
    function syncVideos() {
      vids.forEach(function (v) {
        var show = v === liveVideo() && shotOn;
        if (show) { if (!v.src) v.src = v.getAttribute("data-src"); v.play().catch(function () {}); } else v.pause();
      });
    }
    new IntersectionObserver(function (e) { shotOn = e[0].isIntersecting; syncVideos(); }, { threshold: 0.35 }).observe(studioShot);
    document.querySelectorAll("[data-set-lang]").forEach(function (b) { b.addEventListener("click", function () { setTimeout(syncVideos, 0); }); });
    var btns = chapters.querySelectorAll("button");
    btns.forEach(function (b, k) {
      b.addEventListener("click", function () {
        var v = liveVideo(); if (!v) return;
        if (!v.src) v.src = v.getAttribute("data-src");
        var marks = v.getAttribute("data-chapters").split(",").map(Number);
        v.currentTime = marks[k] + 0.05; v.play().catch(function () {});
      });
    });
    (function chapterTick() {
      requestAnimationFrame(chapterTick);
      var v = liveVideo(); if (!v || !shotOn) return;
      var marks = v.getAttribute("data-chapters").split(",").map(Number).concat([v.duration || 24]);
      var t = v.currentTime;
      btns.forEach(function (b, k) {
        var p = Math.max(0, Math.min(1, (t - marks[k]) / (marks[k + 1] - marks[k])));
        b.style.setProperty("--p", p.toFixed(3));
        b.classList.toggle("on", t >= marks[k] && t < marks[k + 1]);
      });
    })();
  }

  // ---- gallery carousel: clips play while visible, skeleton drawn over the video
  var track = document.getElementById("track");
  if (track) {
    var clips = Array.prototype.slice.call(track.querySelectorAll(".clip"));
    var dots = document.getElementById("dots");
    clips.forEach(function (c, i) {
      var b = document.createElement("button");
      b.type = "button"; b.setAttribute("aria-label", "Clip " + (i + 1));
      b.addEventListener("click", function () { go(i); hold(); });
      dots.appendChild(b);
      var v = c.querySelector("video"), cv = c.querySelector("canvas"), cx = cv.getContext("2d");
      c._v = v; c._cx = cx; c._cv = cv; c._hover = 0; c._mix = 0;
      c._img = new Image(); c._img.src = v.getAttribute("poster");
      fetch("assets/clips/" + c.getAttribute("data-clip") + ".json").then(function (r) { return r.json(); }).then(function (m) { c._m = m; });
      c.addEventListener("pointerenter", function () { c._hover = 1; });
      c.addEventListener("pointerleave", function () { c._hover = 0; });
    });
    var current = 0;
    function width() { return clips[0].getBoundingClientRect().width + 22; }
    function go(i) { current = (i + clips.length) % clips.length; track.scrollTo({ left: current * width(), behavior: "smooth" }); }
    function mark() {
      current = Math.round(track.scrollLeft / width());
      Array.prototype.forEach.call(dots.children, function (d, i) { d.setAttribute("aria-current", i === current ? "true" : "false"); });
    }
    track.addEventListener("scroll", function () { requestAnimationFrame(mark); }, { passive: true });
    mark();
    document.getElementById("prev").addEventListener("click", function () { go(current - 1); hold(); });
    document.getElementById("next").addEventListener("click", function () { go(current + 1); hold(); });
    var paused = false, resumeAt = 0, inView = false;
    function hold() { resumeAt = performance.now() + 7000; }
    track.addEventListener("pointerenter", function () { paused = true; });
    track.addEventListener("pointerleave", function () { paused = false; hold(); });
    track.addEventListener("touchstart", hold, { passive: true });
    setInterval(function () {
      if (reduce || paused || !inView || performance.now() < resumeAt) return;
      var last = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
      go(last ? 0 : current + 1);
    }, 3200);

    var vis = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var c = e.target;
        c._on = e.isIntersecting;
        if (e.isIntersecting) {
          if (!c._v.src) c._v.src = c._v.getAttribute("data-src");
          c._v.play().catch(function () {});
        } else c._v.pause();
      });
    }, { threshold: 0.25 });
    clips.forEach(function (c) { vis.observe(c); });
    new IntersectionObserver(function (e) { inView = e[0].isIntersecting; }, { threshold: 0.3 }).observe(track);

    (function drawClips() {
      clips.forEach(function (c) {
        if (!c._on) return;
        var cx = c._cx, W = c._cv.width, H = c._cv.height, v = c._v, m = c._m;
        c._mix += (c._hover - c._mix) * 0.12;
        cx.fillStyle = "#0d0a18"; cx.fillRect(0, 0, W, H);
        var src = v.readyState >= 2 ? v : (c._img.complete && c._img.naturalWidth ? c._img : null);
        if (src) { cx.globalAlpha = 1 - 0.82 * c._mix; cx.drawImage(src, 0, 0, W, H); cx.globalAlpha = 1; }
        if (!m || v.readyState < 2) return;
        var n = m.frames.length, ft = Math.min(n - 1, shownTime(v) * m.fps), i = Math.floor(ft), u = ft - i;
        var a = m.frames[i], b = m.frames[Math.min(n - 1, i + 1)];
        function P(k) { var p = a[k], q = b[k] || p; return [(p[0] + (q[0] - p[0]) * u) * W, (p[1] + (q[1] - p[1]) * u) * H]; }
        cx.lineCap = "round"; cx.strokeStyle = "#ff8a3d"; cx.lineWidth = 6 + 3 * c._mix;
        cx.shadowColor = "rgba(255,138,61,0.55)"; cx.shadowBlur = 8 + 10 * c._mix;
        m.bones.forEach(function (bn) {
          if (!a[bn[0]] || !a[bn[1]]) return;
          var p = P(bn[0]), q = P(bn[1]); cx.beginPath(); cx.moveTo(p[0], p[1]); cx.lineTo(q[0], q[1]); cx.stroke();
        });
        cx.shadowBlur = 0; cx.fillStyle = "#f4efe9";
        Object.keys(a).forEach(function (k) { var p = P(k); cx.beginPath(); cx.arc(p[0], p[1], 3.5, 0, 7); cx.fill(); });
      });
      requestAnimationFrame(drawClips);
    })();
  }

  // ---- scrubber: real video on the left of the divider, the captured skeleton on the right
  var canvas = document.getElementById("stage");
  var video = document.getElementById("clip");
  var range = document.getElementById("divider");
  var counter = document.getElementById("counter");
  if (!canvas || !video) return;
  var ctx = canvas.getContext("2d");
  var W = canvas.width, H = canvas.height;
  var motion = null;
  var split = 0.5;
  var touched = false;
  // the media time of the frame on screen (currentTime can run ahead of the decoded frame)
  function shownTime(v) {
    if (!v._rvfc && v.requestVideoFrameCallback) {
      v._rvfc = true;
      var cb = function (now, meta) { v._shown = meta.mediaTime; v._at = performance.now(); v.requestVideoFrameCallback(cb); };
      v.requestVideoFrameCallback(cb);
    }
    if (v._shown == null) return v.currentTime;
    // glide toward the next frame so the skeleton moves smoothly between 24 fps frames
    return v.paused ? v._shown : v._shown + Math.min((performance.now() - v._at) / 1000, 1 / 24);
  }
  var ORANGE = "#ff8a3d", CYAN = "#3fd0e0";

  fetch("assets/hero-motion.json").then(function (r) { return r.json(); }).then(function (m) { motion = m; });

  function grid() {
    // a perspective floor like the studio's viewport
    ctx.strokeStyle = "rgba(167,139,250,0.12)";
    ctx.lineWidth = 1;
    var horizon = H * 0.30, vx = W * 0.5;
    for (var i = -10; i <= 10; i++) {
      ctx.beginPath(); ctx.moveTo(vx + i * W * 0.02, horizon); ctx.lineTo(vx + i * W * 0.32, H); ctx.stroke();
    }
    for (var k = 1; k <= 12; k++) {
      var t = Math.pow(k / 12, 2.2), y = horizon + (H - horizon) * t;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
  }

  function pt(p) { return [p[0] * W, p[1] * H]; }

  function draw() {
    var x = Math.round(W * split);
    ctx.clearRect(0, 0, W, H);
    // left: the video with the detected points
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, x, H); ctx.clip();
    if (video.readyState >= 2) ctx.drawImage(video, 0, 0, W, H);
    var n = motion ? motion.frames.length : 1;
    var ft = motion ? (shownTime(video) * motion.fps) % n : 0;
    var i = Math.min(n - 1, Math.floor(ft));
    var f = null;
    if (motion) {
      // the skeleton is drawn between the 24 fps frames (smooth at any refresh rate);
      // the clip loops seamlessly, so the last frame blends into the first
      var a = motion.frames[i], b = motion.frames[(i + 1) % n], u = ft - i, rig = {};
      Object.keys(a.rig).forEach(function (k) {
        var p = a.rig[k], q = b.rig[k] || p;
        rig[k] = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
      });
      f = { rig: rig, mp: a.mp };
    }
    if (f) {
      ctx.fillStyle = CYAN;
      f.mp.forEach(function (p) {
        if (!p) return;
        var q = pt(p); ctx.beginPath(); ctx.arc(q[0], q[1], 4, 0, 7); ctx.fill();
      });
    }
    ctx.restore();
    // right: the viewport with the fitted skeleton
    ctx.save();
    ctx.beginPath(); ctx.rect(x, 0, W - x, H); ctx.clip();
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#0d0a18"); g.addColorStop(1, "#130f22");
    ctx.fillStyle = g; ctx.fillRect(x, 0, W - x, H);
    grid();
    if (f) {
      ctx.lineCap = "round";
      ctx.strokeStyle = ORANGE; ctx.lineWidth = 11;
      ctx.shadowColor = "rgba(255,138,61,0.45)"; ctx.shadowBlur = 18;
      motion.bones.forEach(function (b) {
        var a = f.rig[b[0]], c = f.rig[b[1]];
        if (!a || !c) return;
        a = pt(a); c = pt(c);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke();
      });
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#f4efe9";
      Object.keys(f.rig).forEach(function (k) {
        var q = pt(f.rig[k]); ctx.beginPath(); ctx.arc(q[0], q[1], 5.5, 0, 7); ctx.fill();
      });
      var head = f.rig.head_top && f.rig.neck ? [pt(f.rig.head_top), pt(f.rig.neck)] : null;
      if (head) {
        var hx = (head[0][0] * 0.6 + head[1][0] * 0.4), hy = (head[0][1] * 0.6 + head[1][1] * 0.4);
        var r = Math.hypot(head[0][0] - head[1][0], head[0][1] - head[1][1]) * 0.42;
        ctx.fillStyle = ORANGE; ctx.beginPath(); ctx.arc(hx, hy, r, 0, 7); ctx.fill();
      }
    }
    ctx.restore();
    // the divider
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fillRect(x - 1, 0, 2, H);
    // the handle
    var hy = H * 0.5;
    ctx.shadowColor = "rgba(0,0,0,0.5)"; ctx.shadowBlur = 16;
    ctx.fillStyle = "#f2f0f7"; ctx.beginPath(); ctx.arc(x, hy, 19, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#1a1528";
    ctx.beginPath(); ctx.moveTo(x - 4, hy - 6); ctx.lineTo(x - 10, hy); ctx.lineTo(x - 4, hy + 6); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 4, hy - 6); ctx.lineTo(x + 10, hy); ctx.lineTo(x + 4, hy + 6); ctx.fill();
    if (counter) counter.textContent = "f " + String(i + 1).padStart(3, "0") + " / " + String(n).padStart(3, "0");
  }

  function tick(t) {
    if (!touched && !reduce) {
      split = 0.5 + 0.28 * Math.sin(t / 1400);
      range.value = Math.round(split * 100);
    }
    draw();
    requestAnimationFrame(tick);
  }

  range.addEventListener("input", function () { touched = true; split = range.value / 100; });
  video.play().catch(function () {});
  requestAnimationFrame(tick);
})();

// ---- 03 accuracy: the five compared clips (output/bench/rokoko/results.json, rigid alignment)
(function () {
  var root = document.getElementById("acc");
  if (!root) return;
  var OTHER = [{ en: "Cloud service A", pt: "Serviço na nuvem A" }, { en: "Cloud service B", pt: "Serviço na nuvem B" }, { en: "Cloud service C", pt: "Serviço na nuvem C" }, { en: "Cloud service D", pt: "Serviço na nuvem D" }];
  var CLIPS = [
    { key: "capangab", en: "Henchman", pt: "Capanga", src: "Último Round", cm: [10.5, 12.7, 30.2, 35.9, 49.6, 47.4], deg: [9.2, 12.0, 12.8, 13.6, 13.7, 15.7] },
    { key: "jab", en: "Left jab", pt: "Jab de esquerda", src: "ACCAD", cm: [7.5, 8.3, 10.3, 9.3, 13.4, 13.0], deg: [11.0, 13.8, 11.4, 16.8, 15.5, 16.6] },
    { key: "tennis", en: "Tennis", pt: "Tênis", src: "Cologne · TH Köln", cm: [11.0, 12.1, 19.1, 13.2, 69.7, 18.5], deg: [13.8, 15.9, 15.6, 19.0, 26.9, 16.3] },
    { key: "heroi", en: "Hero, facing", pt: "Herói, de frente", src: "Último Round", cm: [10.6, 15.7, 85.2, 123.1, 198.4, 127.1], deg: [9.8, 10.5, 10.7, 12.0, 12.9, 11.6] },
    { key: "grandalhao", en: "Big guy, telephoto", pt: "Grandalhão, teleobjetiva", src: "Último Round", cm: [16.3, 30.6, 81.3, 29.7, 105.8, null], deg: [7.0, 9.0, 11.6, 9.9, 8.7, null] }
  ];
  var mean = function (k, j) {
    var got = CLIPS.filter(function (c) { return c[k][j] !== null; });
    return got.reduce(function (a, c) { return a + c[k][j]; }, 0) / got.length;
  };
  var partial = function (j) { return CLIPS.some(function (c) { return c.cm[j] === null; }); };
  CLIPS.push({ key: null, en: "Average of 5", pt: "Média dos 5", src: "5 clips", cm: [0, 1, 2, 3, 4, 5].map(function (j) { return mean("cm", j); }),
               deg: [0, 1, 2, 3, 4, 5].map(function (j) { return mean("deg", j); }) });
  var TOOLS = [["max", "MOKAPT Max"], ["fast", "MOKAPT Fast"], ["other", 0], ["other", 1], ["other", 2], ["other", 3]];
  var video = document.getElementById("accVideo"), tag = document.getElementById("accTag");
  var tabs = document.getElementById("accTabs"), sum = document.getElementById("accSum");
  var lang = function () { return document.documentElement.getAttribute("data-lang") === "pt" ? "pt" : "en"; };
  var fmt = function (x) { var t = x.toFixed(1); return lang() === "pt" ? t.replace(".", ",") : t; };
  var current = 0, shown = false;
  CLIPS.forEach(function (c, i) {
    var b = document.createElement("button");
    b.type = "button"; b.setAttribute("role", "tab");
    b.innerHTML = '<span data-en>' + c.en + '</span><span data-pt>' + c.pt + '</span>';
    b.onclick = function () { select(i); };
    tabs.appendChild(b);
  });
  root.querySelectorAll(".bars").forEach(function (box) {
    TOOLS.forEach(function (t) {
      var row = document.createElement("div");
      row.className = "acc-bar " + t[0];
      row.innerHTML = "<b></b><div class=\"acc-track\"><div class=\"acc-fill\"></div></div><span class=\"val\"></span>";
      box.appendChild(row);
    });
  });
  function render() {
    var c = CLIPS[current], l = lang();
    tag.textContent = c.src;
    root.querySelectorAll(".bars").forEach(function (box) {
      var values = c[box.getAttribute("data-metric")], top = box.getAttribute("data-metric") === "cm" ? 130 : 28;
      box.querySelectorAll(".acc-bar").forEach(function (row, k) {
        row.querySelector("b").textContent = typeof TOOLS[k][1] === "number" ? OTHER[TOOLS[k][1]][l] : TOOLS[k][1];
        row.querySelector(".val").textContent = values[k] === null ? "—" : fmt(values[k]) + (!c.key && partial(k) ? "*" : "");
        row.querySelector(".acc-fill").style.width = shown && values[k] !== null ? Math.min(100, 100 * values[k] / top) + "%" : "0";
      });
    });
    var ratio = Math.min.apply(null, c.cm.slice(2).filter(function (v) { return v !== null; })) / c.cm[0];
    sum.innerHTML = l === "pt"
      ? (c.key ? "Neste clipe" : "Em média") + ", o MOKAPT Max erra a posição <em>" + fmt(ratio) + "× menos</em> que o melhor serviço na nuvem."
      : (c.key ? "On this clip" : "On average") + ", MOKAPT Max is <em>" + fmt(ratio) + "× closer</em> in position than the best cloud service.";
  }
  function select(i) {
    current = i;
    tabs.querySelectorAll("button").forEach(function (b, k) { b.setAttribute("aria-selected", k === i ? "true" : "false"); });
    var c = CLIPS[i];
    if (!c.key) { render(); return; }
    video.poster = "assets/compare/" + c.key + ".jpg";
    video.src = "assets/compare/" + c.key + ".mp4";
    video.play().catch(function () {});
    render();
  }
  new IntersectionObserver(function (entries, obs) {
    if (entries.some(function (e) { return e.isIntersecting; })) { shown = true; render(); obs.disconnect(); }
  }, { threshold: 0.3 }).observe(root);
  document.querySelectorAll("[data-set-lang]").forEach(function (b) { b.addEventListener("click", function () { setTimeout(render, 0); }); });
  select(0);
})();
