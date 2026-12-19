/* =====================================================
   HOME HERO INTRO
   Stars fly in and assemble into the club's hexagon logo
   behind the wordmark. Afterwards the logo stays, drifting
   slightly, and scatters away from the pointer.
   ===================================================== */
(function () {
  "use strict";

  const hero = document.getElementById("home-page-section");
  const canvas = document.getElementById("heroArt");
  if (!hero || !canvas || !canvas.getContext) return;

  const ctx = canvas.getContext("2d");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const quick = document.documentElement.classList.contains("home-quick");

  const LOGO_SRC = "/Images/Robotics%20Club%20Logo%20no-bg.png";
  const MAX_POINTS = 2600;

  let W = 0;
  let H = 0;
  let dpr = 1;
  let points = [];
  let start = 0;
  let running = false;
  let visible = true;
  let img = null;
  const pointer = { x: -9999, y: -9999, active: false };

  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);

  function sample() {
    const rect = hero.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = rect.width;
    H = rect.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // The logo sits in the middle of the wordmark, a little above centre
    const phone = W < 640;
    const size = Math.min(phone ? W * 0.95 : H * 0.92, phone ? 420 : 640);
    const cx = W / 2;
    const cy = phone ? H * 0.24 : H * 0.42;

    // Draw the logo small, then read its pixels
    const off = document.createElement("canvas");
    const aspect = img.naturalWidth / img.naturalHeight;
    const sh = Math.round(size);
    const sw = Math.round(size * aspect);
    off.width = sw;
    off.height = sh;
    const octx = off.getContext("2d", { willReadFrequently: true });
    octx.drawImage(img, 0, 0, sw, sh);
    const data = octx.getImageData(0, 0, sw, sh).data;

    // Pick a grid step that keeps the point count under the cap
    let step = 2;
    const count = (s) => {
      let n = 0;
      for (let y = 0; y < sh; y += s)
        for (let x = 0; x < sw; x += s) {
          const i = (y * sw + x) * 4;
          if (data[i + 3] > 180 && data[i] + data[i + 1] + data[i + 2] > 150) n++;
        }
      return n;
    };
    while (count(step) > MAX_POINTS && step < 12) step++;

    const old = points;
    points = [];
    for (let y = 0; y < sh; y += step) {
      for (let x = 0; x < sw; x += step) {
        const i = (y * sw + x) * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        if (data[i + 3] <= 180 || r + g + b <= 150) continue;
        const tx = cx - sw / 2 + x + (Math.random() - 0.5) * step * 0.6;
        const ty = cy - sh / 2 + y + (Math.random() - 0.5) * step * 0.6;
        const prev = old[points.length];
        points.push({
          tx,
          ty,
          // start scattered across the hero like the star field
          sx: prev ? prev.x : Math.random() * W,
          sy: prev ? prev.y : Math.random() * H * 1.1 - H * 0.05,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          r,
          g,
          b,
          size: 1.1 + Math.random() * 1.1,
          delay: Math.random() * 0.4 + (1 - y / sh) * 0.2,
          phase: Math.random() * Math.PI * 2,
          tw: 0.6 + Math.random() * 1.4,
        });
      }
    }
  }

  function draw(now) {
    const t = (now - start) / 1000;
    const speed = quick ? 1.9 : 1;
    ctx.clearRect(0, 0, W, H);
    // the logo holds at full strength, then steps back once the wordmark arrives
    const dim = reduceMotion ? 0.4 : 1 - 0.6 * easeOutCubic(clamp01((t * speed - (quick ? 0.7 : 1.75)) / 0.8));

    for (const p of points) {
      const local = reduceMotion ? 1 : clamp01((t * speed - p.delay) / 1.1);
      const e = easeOutCubic(local);

      // where the point "wants" to be: its spot in the logo, plus a tiny drift
      const hx = p.tx + Math.sin(t * 0.8 + p.phase) * 0.6;
      const hy = p.ty + Math.cos(t * 0.7 + p.phase) * 0.6;
      const bx = p.sx + (hx - p.sx) * e;
      const by = p.sy + (hy - p.sy) * e;

      if (local < 1) {
        p.x = bx;
        p.y = by;
      } else {
        // settled: spring back home, pushed away by the pointer
        let fx = (hx - p.x) * 0.08;
        let fy = (hy - p.y) * 0.08;
        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const d2 = dx * dx + dy * dy;
          const R = 90;
          if (d2 < R * R && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const f = (1 - d / R) * 6;
            fx += (dx / d) * f;
            fy += (dy / d) * f;
          }
        }
        p.vx = (p.vx + fx) * 0.82;
        p.vy = (p.vy + fy) * 0.82;
        p.x += p.vx;
        p.y += p.vy;
      }

      // colour: starts as a white star, warms into a lifted version of the logo's colours
      const k = e * 0.6;
      const cr = Math.round(235 + (p.r - 235) * k);
      const cg = Math.round(240 + (p.g - 240) * k);
      const cb = Math.round(255 + (p.b - 255) * k);
      const twinkle = 0.75 + 0.25 * Math.sin(t * p.tw * 2 + p.phase);
      const a = (0.35 + 0.65 * e) * twinkle * dim;
      ctx.fillStyle = `rgba(${cr},${cg},${cb},${a.toFixed(3)})`;
      const s = p.size * (1 + (1 - e) * 0.6);
      ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    }
  }

  function loop(now) {
    if (!running) return;
    if (visible) draw(now);
    requestAnimationFrame(loop);
  }

  function boot() {
    sample();
    start = performance.now();
    if (reduceMotion) {
      draw(start + 10000);
      canvas.classList.add("is-on");
      return;
    }
    running = true;
    canvas.classList.add("is-on");
    requestAnimationFrame(loop);

    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
    }).observe(hero);

    hero.addEventListener(
      "pointermove",
      (e) => {
        const r = canvas.getBoundingClientRect();
        pointer.x = e.clientX - r.left;
        pointer.y = e.clientY - r.top;
        pointer.active = true;
      },
      { passive: true },
    );
    hero.addEventListener("pointerleave", () => {
      pointer.active = false;
    });
  }

  let rt = 0;
  let lastW = window.innerWidth;
  window.addEventListener(
    "resize",
    () => {
      // phones fire resize when the address bar hides; only react to width changes
      if (window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      clearTimeout(rt);
      rt = setTimeout(() => {
        if (!img) return;
        sample();
        points.forEach((p) => {
          p.x = p.tx;
          p.y = p.ty;
          p.sx = p.tx;
          p.sy = p.ty;
        });
        if (reduceMotion) draw(performance.now() + 10000);
      }, 150);
    },
    { passive: true },
  );

  img = new Image();
  img.decoding = "async";
  img.onload = boot;
  img.src = LOGO_SRC;
})();
