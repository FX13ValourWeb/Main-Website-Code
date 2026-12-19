/* =====================================================
   HOME PAGE JS
   (Navbar / mobile menu / scroll reveal live in site.js;
    the Pathfinders grid and people strip live in home.js)
   ===================================================== */

/* ---------------------------
   Firebase
---------------------------- */
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";
import {
  getAnalytics,
  isSupported as analyticsSupported,
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-analytics.js";

const firebaseConfig = {
  apiKey: "AIzaSyC0fYgeJM4CDQCgFCv9jK1lObbtSQ8VyqA",
  authDomain: "fx-13-valour-robotics-club-web.firebaseapp.com",
  projectId: "fx-13-valour-robotics-club-web",
  storageBucket: "fx-13-valour-robotics-club-web.firebasestorage.app",
  messagingSenderId: "720455152690",
  appId: "1:720455152690:web:d19e18da770a2eb970782b",
  measurementId: "G-GCS4EENQ9R",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

analyticsSupported()
  .then((ok) => ok && getAnalytics(app))
  .catch(() => {});

/* ---------------------------
   HELPERS
---------------------------- */
const $ = (id) => document.getElementById(id);
const reduceMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

/* =====================================================
   AUTH UI (desktop + mobile buttons)
===================================================== */
const signInBtns = ["Sign-in-Button", "Sign-in-Button-Mobile"]
  .map($)
  .filter(Boolean);
const profileBtns = ["Profile-Button", "Profile-Button-Mobile"]
  .map($)
  .filter(Boolean);

if (signInBtns.length || profileBtns.length) {
  onAuthStateChanged(auth, (user) => {
    signInBtns.forEach((b) => (b.style.display = user ? "none" : "flex"));
    profileBtns.forEach((b) => (b.style.display = user ? "flex" : "none"));
  });

  profileBtns.forEach((b) =>
    b.addEventListener("click", () => {
      window.location.href = "Auth/profile.html";
    }),
  );
}

const contactBtn = $("Contact-Button");
if (contactBtn) {
  contactBtn.addEventListener("click", () => {
    window.location.href = "/contactus.html";
  });
}

/* =====================================================
   MODAL HELPER
   Animated open/close, Escape to close, backdrop click,
   page scroll lock, focus moved in and restored on close.
===================================================== */
let openModals = 0;
function lockScroll(lock) {
  openModals += lock ? 1 : -1;
  const shouldLock = openModals > 0;
  const sbw = window.innerWidth - document.documentElement.clientWidth;
  document.body.style.paddingRight = shouldLock && sbw > 0 ? sbw + "px" : "";
  document.body.classList.toggle("modal-open", shouldLock);
}

function createModal({ panel, backdrop, closeBtn, duration = 380 }) {
  let isOpen = false;
  let lastFocus = null;
  let hideTimer = 0;
  const parts = [panel, backdrop].filter(Boolean);

  function open() {
    if (isOpen) return;
    isOpen = true;
    clearTimeout(hideTimer);
    lastFocus = document.activeElement;
    parts.forEach((el) => {
      el.classList.remove("is-closing");
      el.style.display = "flex";
    });
    // next frame → let the browser paint the start state, then animate
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        parts.forEach((el) => el.classList.add("is-open")),
      ),
    );
    lockScroll(true);
    if (closeBtn) setTimeout(() => closeBtn.focus({ preventScroll: true }), 50);
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    parts.forEach((el) => {
      el.classList.remove("is-open");
      el.classList.add("is-closing");
    });
    hideTimer = setTimeout(
      () => {
        parts.forEach((el) => {
          el.style.display = "none";
          el.classList.remove("is-closing");
        });
      },
      reduceMotion ? 0 : duration,
    );
    lockScroll(false);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  if (closeBtn) closeBtn.addEventListener("click", close);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isOpen) close();
  });

  return {
    open,
    close,
    get isOpen() {
      return isOpen;
    },
  };
}

// Open on click or Enter/Space (cards are role="button")
function onActivate(el, fn) {
  if (!el) return;
  el.addEventListener("click", (e) => {
    // Let real buttons/links inside the card do their own thing
    if (e.target.closest("button, a") && e.target.closest("button, a") !== el)
      return;
    fn();
  });
  el.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target === el) {
      e.preventDefault();
      fn();
    }
  });
}

/* =====================================================
   EVENT DETAIL POP-UPS (PathFinders, Robotics Without Borders, ...)
   Each event card has data-modal="<id of its pop-up>". Every pop-up
   shares one backdrop and can have its own photo gallery.
===================================================== */
const modalBackground = $("modalBackground");
const eventModals = [];

function setupGallery(panel, isOpen) {
  const images = Array.from(panel.querySelectorAll(".gallery-img"));
  const viewport = panel.querySelector(".event-gallery-viewport");
  const dotsWrap = panel.querySelector(".gallery-dots");
  const nextBtn = panel.querySelector(".next-btn");
  const prevBtn = panel.querySelector(".prev-btn");
  if (!images.length) return;

  // A single photo needs no arrows or dots
  if (images.length < 2) {
    [nextBtn, prevBtn, dotsWrap].forEach((el) => el && (el.hidden = true));
    images[0].classList.add("active");
    return;
  }

  let current = Math.max(0, images.findIndex((img) => img.classList.contains("active")));
  const dots = images.map((_, i) => {
    if (!dotsWrap) return null;
    const d = document.createElement("span");
    d.className = "gallery-dot" + (i === current ? " active" : "");
    dotsWrap.appendChild(d);
    return d;
  });

  function show(index, dir) {
    const prev = images[current];
    current = (index + images.length) % images.length;
    const next = images[current];
    if (prev === next) return;
    // Direction-aware slide + crossfade
    images.forEach((img) =>
      img.classList.remove("from-left", "from-right", "leaving-left", "leaving-right"),
    );
    prev.classList.remove("active");
    prev.classList.add(dir > 0 ? "leaving-left" : "leaving-right");
    next.classList.add(dir > 0 ? "from-right" : "from-left");
    void next.offsetWidth; // apply the start position before animating
    next.classList.add("active");
    next.classList.remove("from-left", "from-right");
    dots.forEach((d, i) => d && d.classList.toggle("active", i === current));
  }

  if (nextBtn) nextBtn.addEventListener("click", () => show(current + 1, 1));
  if (prevBtn) prevBtn.addEventListener("click", () => show(current - 1, -1));

  document.addEventListener("keydown", (e) => {
    if (!isOpen()) return;
    if (e.key === "ArrowRight") show(current + 1, 1);
    if (e.key === "ArrowLeft") show(current - 1, -1);
  });

  // Swipe on touch screens
  if (viewport) {
    let startX = 0;
    let startY = 0;
    viewport.addEventListener(
      "touchstart",
      (e) => {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
      },
      { passive: true },
    );
    viewport.addEventListener(
      "touchend",
      (e) => {
        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
          show(current + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
        }
      },
      { passive: true },
    );
  }
}

if (modalBackground) {
  document.querySelectorAll(".event-row[data-modal]").forEach((card) => {
    const panel = $(card.dataset.modal);
    if (!panel) return;
    const modal = createModal({
      panel,
      backdrop: modalBackground,
      closeBtn: panel.querySelector(".event-modal-close"),
    });
    eventModals.push(modal);
    onActivate(card, modal.open);
    setupGallery(panel, () => modal.isOpen);
  });

  // Clicking the shared backdrop closes whichever pop-up is open
  modalBackground.addEventListener("click", () =>
    eventModals.forEach((m) => m.isOpen && m.close()),
  );
}

/* =====================================================
   EVENT BUTTONS
===================================================== */
document.querySelectorAll(".event-participate-button").forEach((btn) => {
  btn.addEventListener("click", () => {
    window.location.href = "Upcoming-Event.html";
  });
});
