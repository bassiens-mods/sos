/* SOS — Diamond SMP FFA — site behaviour
   ============================================================
   CHANGE YOUR SERVER IP HERE — every IP on the page updates.
   ============================================================ */
const SERVER_IP = "sos.mcsh.gg";

/* ---------- Apply IP everywhere ---------- */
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

/* ---------- Live player count (swap for a real status API later) ---------- */
let players = 248;
function renderPlayers() {
  ["navPlayers", "cardPlayers", "ctaPlayers"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = players;
  });
  const fill = document.getElementById("meterFill");
  if (fill) fill.style.width = Math.min(100, Math.round((players / 500) * 100)) + "%";
}
setInterval(() => {
  players = Math.max(180, Math.min(420, players + Math.round((Math.random() - 0.48) * 14)));
  renderPlayers();
}, 4000);
renderPlayers();

/* ---------- Animated counters ---------- */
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

/* ---------- Leaderboard ---------- */
const BOARDS = {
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
function renderBoard(key) {
  const board = BOARDS[key];
  boardCol.textContent = board.col;
  boardBody.innerHTML = board.rows
    .map(
      ([name, mode, stat, kd], i) => `
      <tr>
        <td class="rank rank-${i + 1}">${i + 1}</td>
        <td><span class="avatar">${name[0].toUpperCase()}</span><b>${name}</b></td>
        <td><span class="kit-tag is-${mode.toLowerCase()}">${mode}</span></td>
        <td><b>${stat}</b></td>
        <td>${kd}</td>
      </tr>`
    )
    .join("");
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

/* ---------- Footer year ---------- */
document.getElementById("year").textContent = new Date().getFullYear();
