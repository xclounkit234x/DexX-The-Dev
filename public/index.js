import LibcurlClient from "@mercuryworkshop/libcurl-transport";
import { Controller } from "@mercuryworkshop/scramjet-controller";

const WISP_POOL = [
  "wss://hurt-agata-liventcord-api-7072e9a6.koyeb.app/",
  "wss://definitelyscience.com/wisp/",
  "wss://mages.io/wisp/",
  "wss://lichology.com/wisp/",
  "wss://motor-cycle-part.org/wisp/",
  "wss://wisp.terbiumon.top/wisp/",
  "wss://anura.pro/",
  "wss://nebulaproxy.io/wisp/",
  "wss://invisiproxy.com/wisp/",
  "wss://english.algebra.teacher.vocabulary.homework.forwardersoft.com/wisp/",
  "wss://dash.goip.de/wisp/",
  "wss://wisp.rhw.one/wisp/",
  "wss://area.forwardersoft.com/wisp/",
  "wss://truf.the-nest.at/wisp/",
  "wss://thoughts.forwardersoft.com/wisp/",
  "wss://wisp.mercurywork.shop/"
];

const PROBE_URL = "https://example.com/";
const HEALTH_INTERVAL = 60_000;
const PROBE_TIMEOUT = 9_000;
const $ = (id) => document.getElementById(id);

const form = $("address-form");
const address = $("address");
const select = $("wisp-select");
const customInput = $("custom-wisp");
const connectButton = $("connect-wisp");
const scanButton = $("scan-wisps");
const statusNode = $("connection-status");
const resultList = $("relay-results");
const stage = document.querySelector(".browser-stage");
const iframe = $("browser-frame");

let controller;
let frame;
let activeWisp = null;
let lastHealthCheck = 0;
let busy = false;

function setStatus(message, state = "checking") {
  statusNode.textContent = message;
  statusNode.dataset.state = state;
}

function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(label + " timed out")), ms);
    })
  ]).finally(() => clearTimeout(timer));
}

function handshake(url, timeoutMs = 4500) {
  return new Promise((resolve, reject) => {
    const started = performance.now();
    let socket;
    let settled = false;
    const finish = (error, latency) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { socket?.close(); } catch {}
      if (error) reject(error);
      else resolve(latency);
    };
    const timer = setTimeout(() => finish(new Error("WebSocket handshake timed out")), timeoutMs);
    try {
      socket = new WebSocket(url);
      socket.addEventListener("open", () => finish(null, performance.now() - started), { once: true });
      socket.addEventListener("error", () => finish(new Error("WebSocket connection failed")), { once: true });
      socket.addEventListener("close", () => {
        if (!settled) finish(new Error("Wisp closed before accepting a connection"));
      }, { once: true });
    } catch (error) {
      finish(error);
    }
  });
}

async function probeTransport(url, skipHandshake = false) {
  if (!/^wss:\/\//i.test(url)) throw new TypeError("Wisp endpoints must use wss://");
  if (!skipHandshake) await handshake(url);
  const transport = new LibcurlClient({ wisp: url });
  const started = performance.now();
  const response = await withTimeout(
    transport.request(new URL(PROBE_URL), "GET", null, [], undefined),
    PROBE_TIMEOUT,
    "Wisp HTTP tunnel test"
  );
  if (!response || typeof response.status !== "number" || response.status >= 500) {
    throw new Error("Wisp tunnel returned an invalid or server-error response");
  }
  if (response.body) {
    await withTimeout(
      new Response(response.body).arrayBuffer(),
      PROBE_TIMEOUT,
      "Wisp response download"
    );
  }
  return {
    url,
    transport,
    status: response.status,
    latency: Math.round(performance.now() - started)
  };
}

function renderResults(results) {
  resultList.replaceChildren();
  for (const item of results) {
    const li = document.createElement("li");
    const name = document.createElement("span");
    const state = document.createElement("span");
    name.textContent = new URL(item.url).host;
    state.textContent = item.ok ? (item.latency + " ms · HTTP " + item.status) : (item.error || "Unavailable");
    state.className = item.ok ? "ok" : "bad";
    li.append(name, state);
    resultList.append(li);
  }
  $("relay-count").textContent = results.filter((item) => item.ok).length + "/" + WISP_POOL.length + " working";
}

function populateServers() {
  select.replaceChildren();
  const auto = document.createElement("option");
  auto.value = "auto";
  auto.textContent = "Auto — fastest working relay";
  select.append(auto);
  for (const url of WISP_POOL) {
    const option = document.createElement("option");
    option.value = url;
    option.textContent = new URL(url).host + new URL(url).pathname;
    select.append(option);
  }
  const custom = document.createElement("option");
  custom.value = "custom";
  custom.textContent = "Custom Wisp server…";
  select.append(custom);
  $("relay-count").textContent = WISP_POOL.length + " servers";
}

async function findFastest(exclude = []) {
  setStatus("Checking " + WISP_POOL.length + " Wisp servers…");
  const handshakes = await Promise.all(WISP_POOL.map(async (url) => {
    if (exclude.includes(url)) return { url, ok: false, error: "Skipped" };
    try {
      const latency = await handshake(url);
      return { url, ok: true, handshakeLatency: latency };
    } catch (error) {
      return { url, ok: false, error: error.message || String(error) };
    }
  }));
  const ranked = handshakes
    .filter((item) => item.ok)
    .sort((a, b) => a.handshakeLatency - b.handshakeLatency);
  const results = handshakes.map((item) => ({ url: item.url, ok: false, error: item.error || "Testing tunnel…" }));
  for (const candidate of ranked) {
    try {
      const tested = await probeTransport(candidate.url, true);
      const result = { url: tested.url, ok: true, latency: tested.latency, status: tested.status };
      const index = results.findIndex((item) => item.url === candidate.url);
      results[index] = result;
      renderResults(results);
      return tested;
    } catch (error) {
      const index = results.findIndex((item) => item.url === candidate.url);
      results[index] = { url: candidate.url, ok: false, error: error.message || String(error) };
      renderResults(results);
    }
  }
  renderResults(results);
  throw new Error("None of the configured Wisp servers passed the HTTP tunnel test.");
}

async function testAndConnect(url, skipHandshake = false) {
  const tested = await probeTransport(url, skipHandshake);
  controller.setTransport(tested.transport);
  activeWisp = tested.url;
  lastHealthCheck = Date.now();
  try { localStorage.setItem("dexx-engine-wisp", activeWisp); } catch {}
  if (WISP_POOL.includes(activeWisp)) {
    select.value = activeWisp;
    customInput.hidden = true;
  } else {
    select.value = "custom";
    customInput.hidden = false;
    customInput.value = activeWisp;
  }
  setStatus("Connected · " + new URL(activeWisp).host + " · " + tested.latency + " ms", "connected");
  return tested;
}

async function connectAutomatically(exclude = []) {
  const tested = await findFastest(exclude);
  controller.setTransport(tested.transport);
  activeWisp = tested.url;
  lastHealthCheck = Date.now();
  try { localStorage.setItem("dexx-engine-wisp", activeWisp); } catch {}
  select.value = activeWisp;
  customInput.hidden = true;
  setStatus("Connected · " + new URL(activeWisp).host + " · " + tested.latency + " ms", "connected");
  return tested;
}

async function runWithBusy(task) {
  if (busy) return;
  busy = true;
  connectButton.disabled = true;
  scanButton.disabled = true;
  try {
    await task();
  } catch (error) {
    console.error("[DexX] Wisp operation failed:", error);
    setStatus(error.message || String(error), "error");
  } finally {
    busy = false;
    connectButton.disabled = false;
    scanButton.disabled = false;
  }
}

async function ensureRelayHealthy() {
  if (!activeWisp || Date.now() - lastHealthCheck < HEALTH_INTERVAL) return;
  try {
    await probeTransport(activeWisp);
    lastHealthCheck = Date.now();
  } catch (error) {
    console.warn("[DexX] Active Wisp failed its health check; switching relays.", error);
    setStatus("Relay failed · finding a replacement…");
    await connectAutomatically([activeWisp]);
  }
}

function normalizeAddress(value) {
  const input = value.trim();
  if (!input) throw new TypeError("Enter a URL or search term.");
  if (/\s/.test(input) || (!input.includes(".") && !/^[a-z]+:\/\//i.test(input))) {
    return "https://www.google.com/search?q=" + encodeURIComponent(input);
  }
  const url = /^[a-z][a-z\d+.-]*:\/\//i.test(input) ? new URL(input) : new URL("https://" + input);
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new TypeError("Only HTTP and HTTPS destinations are supported.");
  }
  return url.href;
}

async function navigate(value) {
  const url = normalizeAddress(value);
  await ensureRelayHealthy();
  address.value = url;
  stage.classList.add("browsing");
  $("welcome").hidden = true;
  frame.go(url);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await navigate(address.value);
  } catch (error) {
    setStatus(error.message || String(error), "error");
  }
});

$("back").addEventListener("click", () => frame?.back());
$("forward").addEventListener("click", () => frame?.forward());
$("reload").addEventListener("click", () => frame?.reload());

document.querySelectorAll("[data-url]").forEach((button) => {
  button.addEventListener("click", () => navigate(button.dataset.url).catch((error) => setStatus(error.message, "error")));
});

select.addEventListener("change", () => {
  customInput.hidden = select.value !== "custom";
  if (select.value === "auto" || select.value === "custom") return;
  runWithBusy(() => testAndConnect(select.value));
});

connectButton.addEventListener("click", () => runWithBusy(async () => {
  if (select.value === "auto") {
    await connectAutomatically();
  } else {
    const url = select.value === "custom" ? customInput.value.trim() : select.value;
    await testAndConnect(url);
  }
}));

scanButton.addEventListener("click", () => runWithBusy(() => connectAutomatically()));

async function waitForServiceWorker(registration) {
  await navigator.serviceWorker.ready;
  if (registration.waiting) registration.waiting.postMessage({ type: "SKIP_WAITING" });
  if (navigator.serviceWorker.controller) return navigator.serviceWorker.controller;
  await withTimeout(new Promise((resolve) => {
    navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true });
  }), 12_000, "Service worker activation");
  return navigator.serviceWorker.controller || registration.active;
}

async function init() {
  populateServers();
  setStatus("Registering service worker…");
  const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  const serviceWorker = await waitForServiceWorker(registration);
  if (!serviceWorker) throw new Error("Scramjet service worker did not activate.");

  let initial;
  let saved = null;
  try { saved = localStorage.getItem("dexx-engine-wisp"); } catch {}
  if (saved) {
    try {
      setStatus("Reconnecting to saved relay…");
      initial = await probeTransport(saved);
    } catch (error) {
      console.warn("[DexX] Saved relay is unavailable; scanning the pool.", error);
    }
  }
  if (!initial) initial = await findFastest();

  controller = new Controller({ serviceworker: serviceWorker, transport: initial.transport });
  await controller.wait();
  activeWisp = initial.url;
  lastHealthCheck = Date.now();
  try { localStorage.setItem("dexx-engine-wisp", activeWisp); } catch {}
  if (WISP_POOL.includes(activeWisp)) {
    select.value = activeWisp;
  } else {
    select.value = "custom";
    customInput.hidden = false;
    customInput.value = activeWisp;
  }
  setStatus("Connected · " + new URL(activeWisp).host + " · " + initial.latency + " ms", "connected");

  frame = controller.createFrame(iframe);
  setInterval(() => {
    if (!busy && activeWisp && Date.now() - lastHealthCheck >= HEALTH_INTERVAL) {
      runWithBusy(ensureRelayHealthy);
    }
  }, 15_000);
}

init().catch((error) => {
  console.error("[DexX] Startup failed:", error);
  setStatus(error.message || String(error), "error");
  $("welcome").querySelector("p").textContent = "Startup failed: " + (error.message || String(error)) + " — check the relay diagnostics or refresh the page.";
});
