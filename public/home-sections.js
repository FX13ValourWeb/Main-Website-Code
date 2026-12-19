/* =====================================================
   HOME SECTIONS
   - Events: a Pathfinders robot drives the route as you scroll.
   - Projects: AeroSense dust field with a drone you fly.
   - History: a constellation that draws itself as you scroll.
   - People: the roster leans toward the pointer and skews
     slightly when it is scrolled fast.
   Every section still shows all of its content without this.
   ===================================================== */
(function () {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  /* A tiny scheduler: every section registers a scroll/resize update,
     and they all run in one animation frame. */
  const onScroll = [];
  let ticking = false;
  function requestTick() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      onScroll.forEach((fn) => fn());
    });
  }
  window.addEventListener("scroll", requestTick, { passive: true });
  window.addEventListener("resize", requestTick, { passive: true });

  /* =========================================================
     EVENTS · the Pathfinders route
     ========================================================= */
  (function route() {
    const root = document.querySelector(".route");
    if (!root) return;
    const svg = root.querySelector(".route-svg");
    const ghost = root.querySelector(".route-ghost");
    const line = root.querySelector(".route-line");
    const bot = root.querySelector(".route-bot");
    const botSvg = bot.querySelector("svg");
    const cmd = bot.querySelector(".route-cmd");
    const stops = Array.from(root.querySelectorAll(".stop"));
    const GRID = 28; // one Pathfinders square, matches the dot grid

    let segs = []; // { x0, y0, x1, y1, len, start, dir }
    let total = 0;
    let stopAt = []; // path length where each stop sits
    let shown = 0; // length the robot is drawn at
    let target = 0;
    let raf = 0;

    function measure() {
      const box = root.getBoundingClientRect();
      const pts = stops.map((s) => {
        const r = s.querySelector(".stop-node").getBoundingClientRect();
        return { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top };
      });
      if (!pts.length) return;

      // Orthogonal route: down to the first stop, then for each next stop
      // down half way, across, and down again, like grid moves.
      const way = [{ x: pts[0].x, y: Math.max(0, pts[0].y - 140) }, pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const mid = a.y + (b.y - a.y) * 0.5;
        if (Math.abs(a.x - b.x) > 1) {
          way.push({ x: a.x, y: mid }, { x: b.x, y: mid });
        }
        way.push(b);
      }

      segs = [];
      total = 0;
      stopAt = [];
      let k = 0; // index of the next stop to place along the path
      if (way[1].y - way[0].y < 0.5) {
        stopAt.push(0);
        k = 1;
      }
      for (let i = 1; i < way.length; i++) {
        const a = way[i - 1];
        const b = way[i];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len < 0.5) continue;
        segs.push({ x0: a.x, y0: a.y, x1: b.x, y1: b.y, len, start: total, dx: (b.x - a.x) / len, dy: (b.y - a.y) / len });
        total += len;
        if (k < pts.length && Math.abs(b.x - pts[k].x) < 0.5 && Math.abs(b.y - pts[k].y) < 0.5) {
          stopAt.push(total);
          k++;
        }
      }

      const d = way.map((p, i) => (i ? "L" : "M") + p.x.toFixed(1) + " " + p.y.toFixed(1)).join(" ");
      ghost.setAttribute("d", d);
      line.setAttribute("d", d);
      line.style.strokeDasharray = total + " " + total;
      svg.setAttribute("viewBox", "0 0 " + box.width + " " + box.height);
    }

    function pointAt(L) {
      L = clamp(L, 0, total);
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        if (L <= s.start + s.len || i === segs.length - 1) {
          const t = L - s.start;
          return { x: s.x0 + s.dx * t, y: s.y0 + s.dy * t, i, t, s };
        }
      }
      return { x: 0, y: 0, i: 0, t: 0, s: segs[0] };
    }

    function headingAt(p) {
      // Ease the turn across the last few pixels before a corner
      const s = p.s;
      const next = segs[p.i + 1];
      let a = Math.atan2(s.dy, s.dx);
      const left = s.len - p.t;
      if (next && left < 16) {
        let b = Math.atan2(next.dy, next.dx);
        let diff = b - a;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a += diff * (1 - left / 16);
      }
      return a;
    }

    function commandAt(p) {
      const s = p.s;
      const next = segs[p.i + 1];
      if (next && s.len - p.t < 18) {
        const cross = s.dx * next.dy - s.dy * next.dx;
        return cross > 0 ? "turn right" : "turn left";
      }
      return "forward " + Math.max(1, Math.round(s.len / GRID));
    }

    function draw() {
      if (!segs.length) return;
      const p = pointAt(shown);
      const ang = (headingAt(p) * 180) / Math.PI + 90;
      bot.style.transform = "translate(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px)";
      botSvg.style.transform = "rotate(" + ang.toFixed(1) + "deg)";
      line.style.strokeDashoffset = String(total - shown);
      const done = shown >= total - 1;
      cmd.textContent = done ? "waiting for the next event" : shown < 2 ? "start" : commandAt(p);
      stops.forEach((s, i) => s.classList.toggle("is-reached", shown >= stopAt[i] - 3));
    }

    function animate() {
      raf = 0;
      const diff = target - shown;
      if (reduceMotion || Math.abs(diff) < 0.5) shown = target;
      else shown += diff * 0.14;
      draw();
      if (shown !== target) raf = requestAnimationFrame(animate);
    }

    function update() {
      const r = root.getBoundingClientRect();
      const vh = window.innerHeight;
      // the robot reaches each stop as that stop crosses the middle of the screen
      const y = vh * 0.55 - r.top;
      const p = clamp(y / r.height, 0, 1);
      // map screen progress onto the path, so the robot keeps pace with the stops
      let L = 0;
      for (let i = 0; i < stopAt.length; i++) {
        const node = stops[i].querySelector(".stop-node").getBoundingClientRect();
        const ny = (node.top + node.height / 2 - r.top) / r.height;
        if (p >= ny) L = stopAt[i];
        else {
          const prevY = i ? (stops[i - 1].querySelector(".stop-node").getBoundingClientRect().top - r.top + 10) / r.height : 0;
          const prevL = i ? stopAt[i - 1] : 0;
          const f = clamp((p - prevY) / Math.max(0.001, ny - prevY), 0, 1);
          L = prevL + (stopAt[i] - prevL) * f;
          break;
        }
      }
      target = clamp(L, 0, total);
      if (!raf) raf = requestAnimationFrame(animate);
    }

    function relayout() {
      measure();
      update();
    }

    root.classList.add("is-live");
    relayout();
    onScroll.push(update);
    let rt = 0;
    window.addEventListener("resize", () => {
      clearTimeout(rt);
      rt = setTimeout(relayout, 120);
    });
    // images and fonts can shift the layout after load
    window.addEventListener("load", relayout);
    if ("ResizeObserver" in window) new ResizeObserver(() => relayout()).observe(root);
  })();

  /* =========================================================
     PROJECTS · AeroSense dust field
     ========================================================= */
  (function air() {
    const root = document.querySelector(".air");
    if (!root) return;
    const canvas = root.querySelector(".air-canvas");
    const ctx = canvas.getContext("2d");
    const picks = Array.from(root.querySelectorAll(".air-picks button"));
    const place = root.querySelector(".air-place");
    const num = root.querySelector(".air-num span");
    const times = root.querySelector(".air-times");
    const WHO = 15;

    let W = 0;
    let H = 0;
    let dpr = 1;
    let dust = [];
    let level = 190.1; // what is selected
    let shownLevel = 190.1; // what the counter shows
    let visible = false;
    let running = false;
    const drone = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, spin: 0, manual: false, last: 0 };

    function perUnit() {
      // specks per µg/m³, scaled to the area so phones are not crowded
      return (W * H) / (1200 * 700) * 13;
    }

    function size() {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width;
      H = r.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const max = Math.ceil(190.1 * perUnit());
      while (dust.length < max) {
        const big = Math.random() < 0.08;
        dust.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: 0,
          vy: 0,
          r: big ? 2 + Math.random() * 1.8 : 0.7 + Math.random() * 1.3,
          a: 0,
          base: 0.3 + Math.random() * 0.5,
          ph: Math.random() * Math.PI * 2,
          sp: 0.15 + Math.random() * 0.35,
        });
      }
      dust.length = max;
      measureZone();
    }

    // the open air between the words and the buttons, where the drone idles
    const zone = { x: 0, y: 0, w: 0, h: 0 };
    function measureZone() {
      const c = canvas.getBoundingClientRect();
      const tops = [root.querySelector(".air-copy"), root.querySelector(".air-read")].map((e) => e.getBoundingClientRect().bottom);
      const picksTop = root.querySelector(".air-picks").getBoundingClientRect().top;
      const r = root.getBoundingClientRect();
      zone.y = Math.max(...tops) - c.top + 50;
      zone.h = Math.max(60, picksTop - c.top - 50 - zone.y);
      zone.x = r.left - c.left + 40;
      zone.w = r.width - 80;
      drone.x = drone.tx = zone.x + zone.w * 0.6;
      drone.y = drone.ty = zone.y + zone.h * 0.5;
    }

    function setLevel(btn) {
      picks.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      level = parseFloat(btn.dataset.v);
      const name = btn.firstChild.textContent.trim();
      place.textContent = btn.hasAttribute("data-who") ? "The WHO's daily limit" : name;
      const x = level / WHO;
      times.textContent = btn.hasAttribute("data-who")
        ? "PM2.5 the WHO says air should stay under, over a day"
        : "PM2.5, about " + (Math.round(x * 10) / 10).toString() + " times the WHO's daily limit";
      if (reduceMotion) {
        shownLevel = level;
        num.textContent = String(Math.round(level));
        frame(performance.now());
      }
      wake();
    }
    picks.forEach((b) => b.addEventListener("click", () => setLevel(b)));

    function pointer(e) {
      const r = canvas.getBoundingClientRect();
      drone.tx = clamp(e.clientX - r.left, 30, W - 30);
      drone.ty = clamp(e.clientY - r.top, 30, H - 30);
      drone.manual = true;
      drone.last = performance.now();
      if (reduceMotion) {
        drone.x = drone.tx;
        drone.y = drone.ty;
        frame(performance.now());
      }
    }
    root.addEventListener("pointermove", pointer, { passive: true });
    root.addEventListener("pointerdown", pointer, { passive: true });

    function drawDrone(t) {
      const { x, y } = drone;
      const tilt = clamp(drone.vx * 0.04, -0.35, 0.35);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);
      ctx.scale(1.35, 1.35);
      // rotor wash
      const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 120);
      g.addColorStop(0, "rgba(0,123,255,0.10)");
      g.addColorStop(1, "rgba(0,123,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 120, 0, Math.PI * 2);
      ctx.fill();
      // arms
      ctx.strokeStyle = "#cfd6e2";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-22, -22);
      ctx.lineTo(22, 22);
      ctx.moveTo(22, -22);
      ctx.lineTo(-22, 22);
      ctx.stroke();
      // rotors
      for (const [rx, ry] of [[-22, -22], [22, -22], [22, 22], [-22, 22]]) {
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.beginPath();
        ctx.arc(rx, ry, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.75)";
        ctx.lineWidth = 2;
        const a = drone.spin + rx * 0.1;
        ctx.beginPath();
        ctx.moveTo(rx + Math.cos(a) * 12, ry + Math.sin(a) * 12);
        ctx.lineTo(rx - Math.cos(a) * 12, ry - Math.sin(a) * 12);
        ctx.stroke();
      }
      // body and sensor light
      ctx.fillStyle = "#e9eef7";
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(-9, -11, 18, 22, 5) : ctx.rect(-9, -11, 18, 22);
      ctx.fill();
      const blink = 0.6 + 0.4 * Math.sin(t / 180);
      ctx.fillStyle = "rgba(0,140,255," + blink.toFixed(2) + ")";
      ctx.beginPath();
      ctx.arc(0, -4, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // the reading it takes where it hovers
      const label = Math.round(shownLevel) + " µg/m³";
      ctx.font = "600 13px Inter, system-ui, sans-serif";
      const w = ctx.measureText(label).width + 16;
      let lx = x + 44;
      if (lx + w > W - 8) lx = x - 44 - w;
      const ly = y - 58;
      ctx.fillStyle = "rgba(8,18,34,0.85)";
      ctx.strokeStyle = "rgba(0,123,255,0.5)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(lx, ly, w, 24, 6) : ctx.rect(lx, ly, w, 24);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#dbe9ff";
      ctx.fillText(label, lx + 8, ly + 16.5);
    }

    function frame(t) {
      ctx.clearRect(0, 0, W, H);

      // the haze itself: browner and thicker the dirtier the air
      const haze = clamp(shownLevel / 190, 0, 1);
      const hg = ctx.createRadialGradient(W * 0.5, H * 0.55, 0, W * 0.5, H * 0.55, Math.max(W, H) * 0.6);
      hg.addColorStop(0, "rgba(150,105,60," + (0.05 + haze * 0.22).toFixed(3) + ")");
      hg.addColorStop(1, "rgba(150,105,60,0)");
      ctx.fillStyle = hg;
      ctx.fillRect(0, 0, W, H);

      // ease the counter toward the selected level
      if (!reduceMotion) {
        shownLevel += (level - shownLevel) * 0.08;
        if (Math.abs(level - shownLevel) < 0.3) shownLevel = level;
        num.textContent = String(Math.round(shownLevel));
      }

      // fly: follow the pointer, or wander when left alone
      if (!drone.manual || t - drone.last > 4000) {
        drone.manual = false;
        const k = t / 1000;
        drone.tx = zone.x + zone.w * (0.5 + 0.38 * Math.sin(k * 0.5));
        drone.ty = zone.y + zone.h * (0.5 + 0.3 * Math.sin(k * 0.9));
      }
      if (reduceMotion) {
        drone.vx = 0;
      } else {
        const ax = (drone.tx - drone.x) * 0.012;
        const ay = (drone.ty - drone.y) * 0.012;
        drone.vx = (drone.vx + ax) * 0.88;
        drone.vy = (drone.vy + ay) * 0.88;
        drone.x += drone.vx;
        drone.y += drone.vy;
        drone.spin += 0.9;
      }

      const live = Math.round(level * perUnit());
      const R = 140;
      for (let i = 0; i < dust.length; i++) {
        const p = dust[i];
        const want = i < live ? p.base : 0;
        p.a += (want - p.a) * (reduceMotion ? 1 : 0.05);
        if (p.a < 0.01 && want === 0) continue;

        if (!reduceMotion) {
          // slow drift, like haze in still air
          p.vx += Math.cos(t * 0.0003 * p.sp + p.ph) * 0.006;
          p.vy += Math.sin(t * 0.00025 * p.sp + p.ph) * 0.006 - 0.0015;
          // the rotors push dust out and down
          const dx = p.x - drone.x;
          const dy = p.y - drone.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < R * R && d2 > 1) {
            const d = Math.sqrt(d2);
            const f = (1 - d / R) * 0.9;
            p.vx += (dx / d) * f;
            p.vy += (dy / d) * f + f * 0.4;
          }
          p.vx *= 0.94;
          p.vy *= 0.94;
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < -5) p.x = W + 5;
          if (p.x > W + 5) p.x = -5;
          if (p.y < -5) p.y = H + 5;
          if (p.y > H + 5) p.y = -5;
        }
        ctx.fillStyle = "rgba(226,178,118," + p.a.toFixed(3) + ")";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      drawDrone(t);
    }

    function loop(t) {
      if (!visible || reduceMotion) {
        running = false;
        return;
      }
      frame(t);
      requestAnimationFrame(loop);
    }
    function wake() {
      if (running || !visible || reduceMotion) return;
      running = true;
      requestAnimationFrame(loop);
    }

    size();
    // settle the dust in place for a still first frame
    dust.forEach((p, i) => (p.a = i < Math.round(level * perUnit()) ? p.base : 0));
    frame(performance.now());

    new IntersectionObserver((e) => {
      visible = e[0].isIntersecting;
      wake();
    }).observe(root);
    let rt = 0;
    window.addEventListener("resize", () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        size();
        frame(performance.now());
      }, 150);
    });
  })();

  /* =========================================================
     HISTORY · constellation
     ========================================================= */
  (function sky() {
    const root = document.querySelector(".sky");
    if (!root) return;
    const svg = root.querySelector(".sky-svg");
    const ghost = root.querySelector(".sky-ghost");
    const line = root.querySelector(".sky-line");
    const items = Array.from(root.querySelectorAll(".sky-stars li"));
    const capWhen = root.querySelector(".sky-cap-when");
    const capText = root.querySelector(".sky-cap-text");
    let lens = [];
    let total = 0;
    let lit = -1;
    let hover = -1;

    items.forEach((li) => {
      const when = li.querySelector(".star-when").textContent;
      li.querySelector(".star-text").setAttribute("data-when", when);
    });

    function measure() {
      const box = root.getBoundingClientRect();
      const pts = items.map((li) => {
        const r = li.querySelector(".star-dot").getBoundingClientRect();
        return [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top];
      });
      const str = pts.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
      ghost.setAttribute("points", str);
      line.setAttribute("points", str);
      svg.setAttribute("viewBox", "0 0 " + box.width + " " + box.height);
      lens = [0];
      total = 0;
      for (let i = 1; i < pts.length; i++) {
        total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        lens.push(total);
      }
      line.style.strokeDasharray = total + " " + total;
    }

    function caption(i) {
      const li = items[i];
      if (!li || !capText) return;
      capWhen.textContent = li.querySelector(".star-when").textContent;
      capText.innerHTML = li.querySelector(".star-text").innerHTML;
      items.forEach((x, j) => x.classList.toggle("is-active", j === i));
    }

    function update() {
      const r = root.getBoundingClientRect();
      const vh = window.innerHeight;
      // draw across the time the constellation takes to cross the screen
      const p = clamp((vh * 0.85 - r.top) / (r.height * 0.9 + vh * 0.25), 0, 1);
      const L = reduceMotion ? (p > 0 ? total : 0) : p * total;
      line.style.strokeDashoffset = String(total - L);
      let n = -1;
      lens.forEach((l, i) => {
        if (L >= l - 1) n = i;
      });
      items.forEach((li, i) => li.classList.toggle("is-lit", i <= n));
      if (n !== lit) {
        lit = n;
        if (hover < 0) caption(Math.max(0, n));
      }
    }

    items.forEach((li, i) => {
      const star = li.querySelector(".star");
      const show = () => {
        hover = i;
        caption(i);
      };
      star.addEventListener("pointerenter", show);
      star.addEventListener("focus", show);
      star.addEventListener("click", show);
      star.addEventListener("pointerleave", () => {
        hover = -1;
      });
    });

    measure();
    caption(0);
    update();
    onScroll.push(update);
    let rt = 0;
    window.addEventListener("resize", () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        measure();
        update();
      }, 120);
    });
    window.addEventListener("load", () => {
      measure();
      update();
    });
  })();

  /* =========================================================
     PEOPLE · sideways roster
     ========================================================= */
  (function crew() {
    const crew = document.querySelector(".crew");
    if (!crew) return;
    const track = crew.querySelector(".crew-track");
    const btns = Array.from(document.querySelectorAll(".crew-btn"));
    const bar = document.querySelector(".crew-progress span");
    const smooth = reduceMotion ? "auto" : "smooth";

    function cardW() {
      const card = crew.querySelector(".crew-card");
      return card ? card.getBoundingClientRect().width + 20 : 300;
    }

    function update() {
      const max = crew.scrollWidth - crew.clientWidth;
      const x = crew.scrollLeft;
      btns[0].disabled = x <= 2;
      btns[1].disabled = x >= max - 2;
      if (bar) {
        const shown = crew.clientWidth / crew.scrollWidth;
        bar.style.width = (shown * 100).toFixed(2) + "%";
        bar.style.transform = "translateX(" + ((max > 0 ? x / max : 0) * (1 / shown - 1) * 100).toFixed(2) + "%)";
      }
    }

    btns.forEach((b) =>
      b.addEventListener("click", () => {
        const w = cardW();
        const step = Math.max(w, Math.floor((crew.clientWidth * 0.8) / w) * w);
        crew.scrollBy({ left: step * Number(b.dataset.dir), behavior: smooth });
      }),
    );
    crew.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      crew.scrollBy({ left: e.key === "ArrowRight" ? cardW() : -cardW(), behavior: smooth });
    });

    // drag with a mouse, with a little momentum when let go
    let down = false;
    let sx = 0;
    let sl = 0;
    let moved = false;
    let lastX = 0;
    let lastT = 0;
    let vel = 0;
    crew.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = true;
      moved = false;
      sx = lastX = e.clientX;
      lastT = performance.now();
      sl = crew.scrollLeft;
      vel = 0;
    });
    window.addEventListener("pointermove", (e) => {
      if (!down) return;
      const dx = e.clientX - sx;
      if (!moved && Math.abs(dx) > 4) {
        moved = true;
        crew.classList.add("is-dragging");
      }
      if (!moved) return;
      crew.scrollLeft = sl - dx;
      const now = performance.now();
      vel = (e.clientX - lastX) / Math.max(1, now - lastT);
      lastX = e.clientX;
      lastT = now;
    });
    window.addEventListener("pointerup", () => {
      if (!down) return;
      down = false;
      crew.classList.remove("is-dragging");
      if (moved && !reduceMotion && Math.abs(vel) > 0.2) {
        crew.scrollBy({ left: -vel * 320, behavior: "smooth" });
      }
    });
    crew.addEventListener("dragstart", (e) => e.preventDefault());
    // a drag should not count as a click on a card
    crew.addEventListener(
      "click",
      (e) => {
        if (moved) {
          e.preventDefault();
          e.stopPropagation();
          moved = false;
        }
      },
      true,
    );

    // skew with scroll speed
    let prev = crew.scrollLeft;
    let skew = 0;
    let skewRaf = 0;
    function settleSkew() {
      skew *= 0.85;
      if (Math.abs(skew) < 0.05) skew = 0;
      track.style.transform = skew ? "skewX(" + skew.toFixed(2) + "deg)" : "";
      skewRaf = skew ? requestAnimationFrame(settleSkew) : 0;
    }
    crew.addEventListener(
      "scroll",
      () => {
        update();
        if (reduceMotion) return;
        const d = crew.scrollLeft - prev;
        prev = crew.scrollLeft;
        skew = clamp(skew + d * -0.04, -6, 6);
        if (!skewRaf) skewRaf = requestAnimationFrame(settleSkew);
      },
      { passive: true },
    );
    window.addEventListener("resize", update, { passive: true });

    // cards lean toward the pointer
    if (finePointer && !reduceMotion) {
      crew.querySelectorAll(".crew-card").forEach((card) => {
        card.addEventListener("pointermove", (e) => {
          if (down) return;
          const r = card.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width - 0.5;
          const py = (e.clientY - r.top) / r.height - 0.5;
          card.style.setProperty("--ry", (px * 14).toFixed(2) + "deg");
          card.style.setProperty("--rx", (-py * 10).toFixed(2) + "deg");
          card.style.setProperty("--gx", ((px + 0.5) * 100).toFixed(1) + "%");
          card.style.setProperty("--gy", ((py + 0.5) * 100).toFixed(1) + "%");
          card.classList.add("is-tilted");
        });
        card.addEventListener("pointerleave", () => {
          card.style.setProperty("--ry", "0deg");
          card.style.setProperty("--rx", "0deg");
          card.classList.remove("is-tilted");
        });
      });
    }

    update();
  })();
})();
