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
