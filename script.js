/* SOS — Diamond SMP FFA — site behaviour
   ============================================================
   Live server numbers live in stats.js — this file is the UI:
   copy IP, nav, counters, scroll reveal, leaderboard.
   ============================================================ */

/* ---------- Server IP (change it here, updates everywhere) ---------- */
const SERVER_IP = "sos.mcsh.gg";
document.querySelectorAll("[data-server-ip]").forEach((el) => {
  el.textContent = SERVER_IP;
});
document.title = `SOS — Diamond SMP FFA | ${SERVER_IP}`;

/* ---------- Copy IP ---------- */
const toast = document.getElementById("toast");
let toastTimer;
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}
async function copyIP() {
  try {
    await navigator.clipboard.writeText(SERVER_IP);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = SERVER_IP;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  showToast(`✅ Copied ${SERVER_IP} — see you in-game!`);
  document.querySelectorAll(".copy-label").forEach((el) => {
    const original = el.dataset.original || el.textContent;
    el.dataset.original = original;
    el.textContent = "Copied! ✓";
    setTimeout(() => (el.textContent = original), 2000);
  });
}
document.querySelectorAll(".copy-ip").forEach((btn) => btn.addEventListener("click", copyIP));

/* ---------- Nav ---------- */
const nav = document.getElementById("nav");
const burger = document.getElementById("burger");
const navLinks = document.getElementById("navLinks");
addEventListener("scroll", () => nav.classList.toggle("scrolled", scrollY > 24), { passive: true });
burger.addEventListener("click", () => {
  const open = navLinks.classList.toggle("open");
  burger.setAttribute("aria-expanded", open);
});
navLinks.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => navLinks.classList.remove("open")));

/* ---------- Animated counters (static stats like maps/modes) ---------- */
const counters = document.querySelectorAll("[data-count]");
const counterObs = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      const target = +el.dataset.count;
      const start = performance.now();
      (function tick(now) {
        const p = Math.min(1, (now - start) / 1200);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(tick);
      })(start);
      counterObs.unobserve(el);
    });
  },
  { threshold: 0.6 }
);
counters.forEach((c) => counterObs.observe(c));

/* ---------- Scroll reveal ---------- */
const revealObs = new IntersectionObserver(
  (entries) =>
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add("in");
        revealObs.unobserve(e.target);
      }
    }),
  { threshold: 0.12 }
);
document.querySelectorAll(".reveal").forEach((el) => revealObs.observe(el));

/* ---------- Leaderboard ----------
   Uses real data from the Worker/plugin when available
   (window.SOS_LIVE.boards), otherwise clearly-labelled sample data. */
const SAMPLE_BOARDS = {
  sword: {
    col: "Sword Arena kills",
    rows: [
      ["StevePro99", "Sword", 3184, "3.42"],
      ["DarkKnight77", "Sword", 2907, "3.02"],
      ["PixelPete", "Sword", 2651, "2.81"],
      ["BladeRunnerZ", "Sword", 2402, "2.55"],
      ["IronGolemJr", "Sword", 2218, "2.41"],
      ["CassiusPvP", "Sword", 2011, "2.28"],
      ["TwinAxes", "Sword", 1874, "2.14"],
      ["MrShield", "Sword", 1690, "1.98"],
    ],
  },
  elytra: {
    col: "Elytra FFA kills",
    rows: [
      ["xXShadowXx", "Elytra", 4607, "3.18"],
      ["MiaBuilds", "Elytra", 4312, "2.96"],
      ["NoScopeNina", "Elytra", 3988, "2.81"],
      ["LavaLuna", "Elytra", 3402, "2.49"],
      ["SkyWarden", "Elytra", 3190, "2.33"],
      ["RocketRae", "Elytra", 2984, "2.21"],
      ["CreeperCam", "Elytra", 2740, "2.07"],
      ["WingCutter", "Elytra", 2516, "1.94"],
    ],
  },
  kd: {
    col: "K/D ratio",
    rows: [
      ["StevePro99", "Sword", "3.42", "3.42"],
      ["xXShadowXx", "Elytra", "3.18", "3.18"],
      ["DarkKnight77", "Sword", "3.02", "3.02"],
      ["MiaBuilds", "Elytra", "2.96", "2.96"],
      ["NoScopeNina", "Elytra", "2.81", "2.81"],
      ["PixelPete", "Sword", "2.81", "2.81"],
      ["BladeRunnerZ", "Sword", "2.55", "2.55"],
      ["LavaLuna", "Elytra", "2.49", "2.49"],
    ],
  },
};

const boardBody = document.getElementById("boardBody");
const boardCol = document.getElementById("boardCol");
const boardNote = document.getElementById("boardNote");
let currentBoard = "sword";

function liveBoards() {
  return (window.SOS_LIVE && window.SOS_LIVE.boards) || null;
}

function renderBoard(key) {
  currentBoard = key;
  const live = liveBoards();
  const usingLive = live && Array.isArray(live[key]) && live[key].length;

  const source = usingLive
    ? { col: SAMPLE_BOARDS[key].col, rows: live[key].map((r) => [r.name, r.mode || "—", r.value, r.kd ?? "—"]) }
    : SAMPLE_BOARDS[key];

  boardCol.textContent = source.col;
  boardBody.innerHTML = source.rows
    .map(
      ([name, mode, stat, kd], i) => `
      <tr>
        <td class="rank rank-${i + 1}">${i + 1}</td>
        <td><span class="avatar">${String(name)[0].toUpperCase()}</span><b>${name}</b></td>
        <td><span class="kit-tag is-${String(mode).toLowerCase()}">${mode}</span></td>
        <td><b>${stat}</b></td>
        <td>${kd}</td>
      </tr>`
    )
    .join("");

  if (boardNote) {
    boardNote.innerHTML = usingLive
      ? 'Live board — straight from the server. Full rankings in-game with <code>/top</code>.'
      : 'Sample data — real rankings in-game with <code>/top</code>.';
    boardNote.classList.toggle("is-sample", !usingLive);
  }
}

document.querySelectorAll(".tab").forEach((tab) =>
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => {
      t.classList.toggle("active", t === tab);
      t.setAttribute("aria-selected", t === tab);
    });
    renderBoard(tab.dataset.board);
  })
);
renderBoard("sword");

/* Re-render when fresh stats arrive (stats.js fires this) */
window.addEventListener("sosstats", () => renderBoard(currentBoard));

/* ---------- Footer year ---------- */
document.getElementById("year").textContent = new Date().getFullYear();
