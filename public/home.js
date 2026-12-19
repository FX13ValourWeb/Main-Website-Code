/* =====================================================
   HOME PAGE · Pathfinders arena, people strip, footer year
   ===================================================== */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------------------------------------
     PATHFINDERS ARENA
     The same idea as the real competition: a robot on a grid,
     a list of moves, and blocks to steer around.
  --------------------------------------------- */
  const arena = $("arena");
  const board = $("arenaBoard");
  if (arena && board) {
    const COLS = 8;
    const ROWS = 6;
    const START = { c: 0, r: 5, d: 0 }; // d: 0 east, 1 south, 2 west, 3 north
    const FLAG = { c: 7, r: 0 };
    const BLOCKS = [
      [2, 5], [2, 4], [2, 3],
      [5, 1], [5, 2], [5, 3],
      [3, 0], [7, 2], [4, 4],
    ];
    const DEMO = "LFFFRFFFFLFFRFFF".split("");
    const MAX_MOVES = 16;
    const STEP_MS = reduceMotion ? 120 : 380;
    const NAMES = { F: "Forward", L: "Left", R: "Right" };
    const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

    const robot = $("arenaRobot");
    const robotSvg = robot.querySelector("svg");
    const flag = $("arenaFlag");
    const trailSvg = $("arenaTrail");
    const trail = trailSvg.querySelector("polyline");
    const programEl = $("arenaProgram");
    const statusEl = $("arenaStatus");
    const runBtn = $("arenaRun");
    const clearBtn = $("arenaClear");
    const cmdBtns = Array.from(arena.querySelectorAll("[data-cmd]"));

    board.style.setProperty("--cols", COLS);
    board.style.setProperty("--rows", ROWS);
    trailSvg.setAttribute("viewBox", `0 0 ${COLS} ${ROWS}`);
    trailSvg.setAttribute("preserveAspectRatio", "none");

    const blockEls = new Map();
    for (const [c, r] of BLOCKS) {
      const b = document.createElement("div");
      b.className = "block";
      b.style.left = `${(c / COLS) * 100}%`;
      b.style.top = `${(r / ROWS) * 100}%`;
      board.appendChild(b);
      blockEls.set(`${c},${r}`, b);
    }
    flag.style.transform = `translate(${FLAG.c * 100}%, ${FLAG.r * 100}%)`;

    let program = [];
    let running = false;
    let angle = 0; // keeps turning the short way round
    let pos = { ...START };
    let points = [];

    function place(p, instant) {
      if (instant) robot.style.transition = robotSvg.style.transition = "none";
      robot.style.transform = `translate(${p.c * 100}%, ${p.r * 100}%)`;
      robotSvg.style.transform = `rotate(${angle}deg)`;
      if (instant) {
        void robot.offsetWidth;
        robot.style.transition = robotSvg.style.transition = "";
      }
    }

    function drawTrail() {
      trail.setAttribute("points", points.map((p) => `${p.c + 0.5},${p.r + 0.5}`).join(" "));
    }

    function reset() {
      pos = { ...START };
      angle = START.d * 90;
      points = [{ c: pos.c, r: pos.r }];
      arena.classList.remove("is-won", "is-crashed");
      blockEls.forEach((b) => b.classList.remove("hit"));
      programEl.querySelectorAll("li").forEach((li) => li.classList.remove("is-now", "is-bad"));
      place(pos, true);
      drawTrail();
    }

    function renderProgram() {
      programEl.textContent = "";
      program.forEach((m) => {
        const li = document.createElement("li");
        li.textContent = NAMES[m];
        programEl.appendChild(li);
      });
      syncButtons();
    }

    function syncButtons() {
      cmdBtns.forEach((b) => (b.disabled = running || program.length >= MAX_MOVES));
      runBtn.disabled = running || program.length === 0;
      clearBtn.disabled = running || program.length === 0;
    }

    function say(text) {
      statusEl.textContent = text;
    }

    const wait = (ms) => new Promise((res) => setTimeout(res, ms));

    async function run() {
      if (running || !program.length) return;
      running = true;
      syncButtons();
      reset();
      say("Running…");
      await wait(reduceMotion ? 0 : 200);
      const items = programEl.querySelectorAll("li");

      for (let i = 0; i < program.length; i++) {
        const m = program[i];
        items.forEach((li, j) => li.classList.toggle("is-now", j === i));
        if (m === "L") {
          pos.d = (pos.d + 3) % 4;
          angle -= 90;
        } else if (m === "R") {
          pos.d = (pos.d + 1) % 4;
          angle += 90;
        } else {
          const [dc, dr] = DIRS[pos.d];
          const nc = pos.c + dc;
          const nr = pos.r + dr;
          const off = nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS;
          const block = blockEls.get(`${nc},${nr}`);
          if (off || block) {
            items[i].classList.remove("is-now");
            items[i].classList.add("is-bad");
            if (block) block.classList.add("hit");
            arena.classList.add("is-crashed");
            say(
              off
                ? `Move ${i + 1} drives off the edge. Clear it and try another route.`
                : `Move ${i + 1} bumps into a block. Clear it and try another route.`,
            );
            running = false;
            syncButtons();
            return;
          }
          pos.c = nc;
          pos.r = nr;
          points.push({ c: nc, r: nr });
          drawTrail();
        }
        place(pos);
        await wait(STEP_MS);

        if (pos.c === FLAG.c && pos.r === FLAG.r) {
          arena.classList.add("is-won");
          items.forEach((li) => li.classList.remove("is-now"));
          say(`Reached the flag in ${i + 1} moves.`);
          running = false;
          syncButtons();
          return true;
        }
      }
      items.forEach((li) => li.classList.remove("is-now"));
      say("The robot stopped before the flag. Add more moves and run it again.");
      running = false;
      syncButtons();
    }

    cmdBtns.forEach((b) =>
      b.addEventListener("click", () => {
        if (running || program.length >= MAX_MOVES) return;
        if (arena.classList.contains("is-won") || arena.classList.contains("is-crashed")) reset();
        program.push(b.dataset.cmd);
        renderProgram();
        const left = MAX_MOVES - program.length;
        say(left ? `${program.length} ${program.length === 1 ? "move" : "moves"} planned. ${left} left.` : "That's 16 moves, the most allowed. Press Run.");
      }),
    );
    runBtn.addEventListener("click", run);
    clearBtn.addEventListener("click", () => {
      if (running) return;
      program = [];
      renderProgram();
      reset();
      say("Add up to 16 moves.");
    });

    reset();
    renderProgram();

    // One demo run the first time the arena comes into view
    if (!reduceMotion && "IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries) => {
          if (!entries.some((e) => e.isIntersecting)) return;
          io.disconnect();
          setTimeout(async () => {
            if (program.length || running) return; // the visitor got there first
            program = DEMO.slice();
            renderProgram();
            const won = await run();
            if (won) say("That's one route. Clear it and find your own.");
          }, 900);
        },
        { threshold: 0.6 },
      );
      io.observe(board);
    }
  }

  /* ---------------------------------------------
     PEOPLE STRIP
  --------------------------------------------- */
  const strip = $("peopleStrip");
  if (strip) {
    const btns = document.querySelectorAll(".strip-btn");
    const sync = () => {
      const max = strip.scrollWidth - strip.clientWidth - 2;
      btns.forEach((b) => {
        b.disabled = b.dataset.dir === "-1" ? strip.scrollLeft <= 2 : strip.scrollLeft >= max;
      });
    };
    btns.forEach((b) =>
      b.addEventListener("click", () => {
        strip.scrollBy({
          left: Number(b.dataset.dir) * strip.clientWidth * 0.8,
          behavior: reduceMotion ? "auto" : "smooth",
        });
      }),
    );
    strip.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync, { passive: true });
    sync();
  }

  /* ---------------------------------------------
     FOOTER YEAR
  --------------------------------------------- */
  const year = $("year");
  if (year) year.textContent = String(new Date().getFullYear());
})();
