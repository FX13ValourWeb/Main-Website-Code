/* =====================================================
   HOME SECTIONS
   - Events: pointing at (or focusing) an event shows its
     picture and description in the preview beside the list.
   - Projects: the AeroSense bars grow in once, when the
     chart first comes into view.
   Without this script the page still shows everything.
   ===================================================== */
(function () {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- events preview ---------- */
  const preview = document.querySelector(".ev-preview");
  const rows = Array.from(document.querySelectorAll(".ev-row"));
  if (preview && rows.length) {
    const frame = preview.querySelector(".ev-preview-frame");
    const text = preview.querySelector(".ev-preview-text");
    const hint = preview.querySelector(".ev-preview-hint");
    let current = rows.find((r) => r.classList.contains("is-active")) || rows[0];
    let swapTimer = 0;

    function show(row) {
      if (row === current) return;
      current.classList.remove("is-active");
      row.classList.add("is-active");
      current = row;

      const src = row.querySelector(".ev-img");
      const desc = row.querySelector(".ev-text");
      const swap = () => {
        const img = frame.querySelector("img");
        img.src = src.currentSrc || src.src;
        img.width = src.width;
        img.height = src.height;
        text.textContent = desc ? desc.textContent.trim().replace(/\s+/g, " ") : "";
        hint.hidden = !row.hasAttribute("data-modal");
        preview.classList.remove("is-swapping");
      };

      clearTimeout(swapTimer);
      if (reduceMotion) {
        swap();
      } else {
        preview.classList.add("is-swapping");
        swapTimer = setTimeout(swap, 140);
      }
    }

    rows.forEach((row) => {
      row.addEventListener("pointerenter", () => show(row));
      row.addEventListener("focus", () => show(row));
    });
  }

  /* ---------- AeroSense bars ---------- */
  const chart = document.querySelector(".aq-chart");
  if (chart && !reduceMotion && "IntersectionObserver" in window) {
    chart.classList.add("will-draw");
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting) return;
        io.disconnect();
        chart.classList.add("is-drawn");
      },
      { threshold: 0.4 },
    );
    io.observe(chart);
  }
})();

/* ---------- the people: a sideways roster ---------- */
(function () {
  "use strict";
  const crew = document.querySelector(".crew");
  if (!crew) return;
  const btns = Array.from(document.querySelectorAll(".crew-btn"));
  const bar = document.querySelector(".crew-progress span");
  const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function step() {
    const card = crew.querySelector(".crew-card");
    const w = card ? card.getBoundingClientRect().width + 20 : 300;
    // move by whole cards, about a screenful at a time
    return Math.max(w, Math.floor((crew.clientWidth * 0.8) / w) * w);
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
      crew.scrollBy({ left: step() * Number(b.dataset.dir), behavior: smooth ? "smooth" : "auto" });
    }),
  );
  crew.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const card = crew.querySelector(".crew-card");
    const w = card ? card.getBoundingClientRect().width + 20 : 300;
    crew.scrollBy({ left: e.key === "ArrowRight" ? w : -w, behavior: smooth ? "smooth" : "auto" });
  });

  // drag to scroll with a mouse
  let down = false;
  let sx = 0;
  let sl = 0;
  let moved = false;
  crew.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    down = true;
    moved = false;
    sx = e.clientX;
    sl = crew.scrollLeft;
  });
  window.addEventListener("pointermove", (e) => {
    if (!down) return;
    const dx = e.clientX - sx;
    if (!moved && Math.abs(dx) > 4) {
      moved = true;
      crew.classList.add("is-dragging");
    }
    if (moved) crew.scrollLeft = sl - dx;
  });
  window.addEventListener("pointerup", () => {
    if (!down) return;
    down = false;
    crew.classList.remove("is-dragging");
  });
  crew.addEventListener("dragstart", (e) => e.preventDefault());

  crew.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update, { passive: true });
  update();
})();
