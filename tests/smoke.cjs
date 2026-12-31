/* Smoke test for the live-stats wiring.
   Run:  npm i -D jsdom && node tests/smoke.cjs
   Verifies the page shows real numbers when the Worker responds,
   hides them when everything is down, and falls back to public APIs. */
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

const ROOT = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");

// inline the two scripts so we don't depend on jsdom resource loading
const inline = html.replace(
  /<script src="stats\.js"><\/script>\s*<script src="script\.js"><\/script>/,
  `<script>${fs.readFileSync(path.join(ROOT, "stats.js"), "utf8")}</script>
   <script>${fs.readFileSync(path.join(ROOT, "script.js"), "utf8")}</script>`
);
if (!inline.includes("const SOS_CONFIG")) throw new Error("scripts were not inlined");

const WORKER_PAYLOAD = {
  online: 248,
  max: 500,
  modes: { sword: 142, elytra: 106 },
  tps: 19.98,
  version: "1.21",
  uptime: { percent: 99.4, windowDays: 30 },
  stale: false,
  source: "worker",
  boards: {
    sword: [
      { name: "RealPlayer", mode: "Sword", value: 999, kd: "4.20" },
      { name: "SecondGuy", mode: "Sword", value: 500, kd: "2.10" },
    ],
  },
};

function build(fetchImpl, withProxy = false) {
  const htmlToUse = withProxy
    ? inline.replace('proxyUrl: "",', 'proxyUrl: "https://worker.test/stats",')
    : inline;
  if (withProxy && !htmlToUse.includes("worker.test")) throw new Error("proxyUrl not injected");
  const dom = new JSDOM(htmlToUse, {
    runScripts: "dangerously",
    pretendToBeVisual: true,
    url: "https://example.test/",
    beforeParse(window) {
      window.IntersectionObserver = class {
        constructor(cb) { this.cb = cb; }
        observe() {} unobserve() {} disconnect() {}
      };
      window.fetch = fetchImpl;
      window.console.error = (...a) => { throw new Error("console.error: " + a.join(" ")); };
    },
  });
  return dom;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
function check(name, actual, expected) {
  const ok = typeof expected === "function" ? expected(actual) : actual === expected;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  → got ${JSON.stringify(actual)}`}`);
  if (!ok) failures++;
}

(async () => {
  /* ---------- scenario 1: worker returns rich data ---------- */
  console.log("\n=== live worker data ===");
  const dom = build(async (url) => {
    if (String(url).includes("worker.test")) return { ok: true, json: async () => WORKER_PAYLOAD };
    throw new Error("public APIs should not be needed");
  }, true);
  await wait(1400);
  const d = dom.window.document;

  check("hero player count", d.getElementById("heroOnline").textContent, "248");
  check("nav pill visible", d.getElementById("playersPill").hidden, false);
  check("nav count", d.getElementById("navPlayers").textContent, "248");
  check("card status LIVE", d.getElementById("cardStatus").textContent, "LIVE");
  check("card players", d.getElementById("cardPlayers").textContent, "248");
  check("card max", d.getElementById("cardMax").textContent, "500");
  check("mode split visible", d.getElementById("modeSplit").hidden, false);
  check("sword count", d.getElementById("swordCount").textContent, "142");
  check("elytra count", d.getElementById("elytraCount").textContent, "106");
  check("real uptime", d.getElementById("heroUptime").textContent, "99.4%");
  check("cta line", d.getElementById("ctaLine").textContent, (t) => t.includes("248 players"));
  check("feed populated", d.getElementById("feed").children.length, 4);
  check("feed has tps", d.getElementById("feed").textContent, (t) => t.includes("TPS: 20.0"));
  check("board uses live data", d.getElementById("boardBody").textContent, (t) => t.includes("RealPlayer"));
  check("board note says live", d.getElementById("boardNote").textContent, (t) => /Live board/i.test(t));
  check("board note not flagged sample", d.getElementById("boardNote").classList.contains("is-sample"), false);
  check("meter filled", d.getElementById("meterFill").style.width, "50%");
  dom.window.close();

  /* ---------- scenario 2: everything is down ---------- */
  console.log("\n=== all APIs unreachable ===");
  const dom2 = build(async () => { throw new Error("network down"); });
  await wait(600);
  const d2 = dom2.window.document;

  check("hero shows dash not 0", d2.getElementById("heroOnline").textContent, "—");
  check("pill hidden", d2.getElementById("playersPill").hidden, true);
  check("card not claiming LIVE", d2.getElementById("cardStatus").textContent, "Server online");
  check("card players dash", d2.getElementById("cardPlayers").textContent, "—");
  check("mode split hidden", d2.getElementById("modeSplit").hidden, true);
  check("uptime neutral", d2.getElementById("heroUptime").textContent, "24/7");
  check("cta has no fake number", d2.getElementById("ctaLine").textContent, (t) => !/\d+ players/.test(t));
  check("feed shows mode facts", d2.getElementById("feed").textContent, (t) => t.includes("Sword Arena"));
  check("board flagged sample", d2.getElementById("boardNote").classList.contains("is-sample"), true);
  dom2.window.close();

  /* ---------- scenario 3: public API fallback (total only) ---------- */
  console.log("\n=== public API fallback ===");
  const dom3 = build(async (url) => {
    if (String(url).includes("mcsrvstat")) {
      return { ok: true, json: async () => ({ online: true, players: { online: 37, max: 200 }, version: "1.21" }) };
    }
    throw new Error("no");
  });
  await wait(1200);
  const d3 = dom3.window.document;

  check("public count", d3.getElementById("heroOnline").textContent, "37");
  check("mode split hidden without plugin", d3.getElementById("modeSplit").hidden, true);
  check("uptime neutral without worker", d3.getElementById("heroUptime").textContent, "24/7");
  dom3.window.close();

  console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : failures + " CHECK(S) FAILED"}`);
  process.exit(failures === 0 ? 0 : 1);
})();
