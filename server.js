const path = require("path");
const express = require("express");
const { chromium, firefox, webkit } = require("playwright");

const app = express();
app.use(express.json({ limit: "2mb" }));
// Serve your exact MultiTab Proxy Launcher UI at "/"
app.use(express.static(__dirname));
app.get("/", (req, res) => res.sendFile(path.join(__dirname, "index.html")));


const PORT = process.env.PORT || 3000;

let state = {
  running: false,
  url: "https://example.com",
  tabCount: 4,
  refreshSec: 15,
  scrollSpeed: "medium",
  loop: true,
  rotateBrowsers: true,
  proxies: [],
  activeRuns: 0,
  logs: []
};

let stopRequested = false;

function addLog(msg) {
  const line = `[${new Date().toLocaleTimeString()}] ${msg}`;
  console.log(line);
  state.logs.unshift(line);
  if (state.logs.length > 100) state.logs.pop();
}

function parseProxy(raw) {
  if (!raw || typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.includes("://")) return { server: trimmed };
  const parts = trimmed.split(":");
  if (parts.length === 4) {
    return {
      server: `http://${parts[0]}:${parts[1]}`,
      username: parts[2],
      password: parts[3]
    };
  }
  return { server: `http://${trimmed}` };
}

function getEngineByName(name) {
  if (name === "firefox") return firefox;
  if (name === "webkit") return webkit;
  return chromium;
}

const ENGINE_LIST = ["chromium", "firefox", "webkit"];

async function autoScrollPage(page, speed) {
  if (speed === "off") return;
  const step = speed === "fast" ? 500 : speed === "slow" ? 180 : 320;
  const delay = speed === "fast" ? 400 : speed === "slow" ? 900 : 600;
  await page.evaluate(
    async ({ step, delay }) => {
      for (let i = 0; i < 8; i++) {
        window.scrollBy({ top: step, behavior: "smooth" });
        await new Promise((r) => setTimeout(r, delay));
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    { step, delay }
  ).catch(() => {});
}

async function runTabWorker(tabIndex) {
  const engineName = state.rotateBrowsers
    ? ENGINE_LIST[tabIndex % ENGINE_LIST.length]
    : "chromium";
  const engine = getEngineByName(engineName);
  const rawProxy = state.proxies.length
    ? state.proxies[tabIndex % state.proxies.length]
    : null;
  const proxyConfig = parseProxy(rawProxy);

  let browser;
  try {
    browser = await engine.launch({
      headless: true,
      proxy: proxyConfig
    });
    const context = await browser.newContext();
    const page = await context.newPage();

    addLog(`Tab ${tabIndex + 1} opened (${engineName}) | Proxy: ${rawProxy || "Direct"}`);
    await page.goto(state.url, { waitUntil: "domcontentloaded", timeout: 30000 });
    await autoScrollPage(page, state.scrollSpeed);

    await page.waitForTimeout(state.refreshSec * 1000);
    await browser.close();
    addLog(`Tab ${tabIndex + 1} finished cycle.`);
  } catch (err) {
    addLog(`Tab ${tabIndex + 1} error (${engineName}): ${err.message}`);
    if (browser) await browser.close().catch(() => {});
  }
}

async function mainLoop() {
  state.running = true;
  stopRequested = false;
  addLog("Backend 24/7 runner started.");

  while (!stopRequested) {
    const count = Math.max(1, Math.min(20, Number(state.tabCount) || 4));
    state.activeRuns += 1;
    const workers = [];
    for (let i = 0; i < count; i++) {
      workers.push(runTabWorker(i));
    }
    await Promise.allSettled(workers);

    if (!state.loop || stopRequested) break;
    addLog(`Cycle finished. Restarting in ${state.refreshSec}s...`);
    await new Promise((r) => setTimeout(r, state.refreshSec * 1000));
  }

  state.running = false;
  addLog("Backend runner stopped.");
}

app.post("/api/start", (req, res) => {
  const { url, tabCount, refreshSec, scrollSpeed, proxies, loop, rotateBrowsers } = req.body || {};
  if (url) state.url = url;
  if (tabCount) state.tabCount = Math.max(1, Math.min(20, Number(tabCount) || 4));
  if (refreshSec) state.refreshSec = Math.max(3, Number(refreshSec) || 15);
  if (scrollSpeed) state.scrollSpeed = scrollSpeed;
  if (Array.isArray(proxies)) state.proxies = proxies;
  state.loop = loop !== false;
  state.rotateBrowsers = rotateBrowsers !== false;

  if (!state.running) {
    mainLoop();
  }
  res.json({ ok: true, running: true });
});

app.post("/api/stop", (req, res) => {
  stopRequested = true;
  res.json({ ok: true, running: false });
});

app.get("/api/status", (req, res) => {
  res.json({
    running: state.running,
    activeRuns: state.activeRuns,
    url: state.url,
    tabCount: state.tabCount,
    proxyCount: state.proxies.length,
    logs: state.logs
  });
});

app.listen(PORT, () => {
  addLog(`MultiTab Proxy Launcher UI + Backend live on http://localhost:${PORT}`);
});
