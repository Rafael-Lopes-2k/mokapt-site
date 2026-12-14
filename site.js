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

  // ---- header background once the page scrolls, sections fade in as they arrive
  var top = document.getElementById("top");
  function onScroll() { top.classList.toggle("scrolled", window.scrollY > 24); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  var items = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target, siblings = el.parentNode.querySelectorAll(":scope > .reveal");
        var k = Array.prototype.indexOf.call(siblings, el);
        el.style.transitionDelay = Math.max(0, k) * 80 + "ms";
        el.classList.add("in");
        io.unobserve(el);
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add("in"); });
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
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
    var ft = motion ? (video.currentTime * motion.fps) % n : 0;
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
