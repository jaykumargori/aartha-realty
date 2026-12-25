// Every page must fit phones and narrow windows. Uses the in-memory preview data.
// Build first with: sh build-local.sh. Set CHROME_PATH outside macOS.
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  { spawn } = require("node:child_process");
const PORT = "4178";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Runs in the page, once per screen width.
async function check(login, password) {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const $ = (selector) => document.querySelector(selector);
  const until = async (find) => {
    for (let i = 0; i < 200; i++) {
      if (find()) return find();
      await wait(25);
    }
    throw Error("Timed out: " + find);
  };
  const phone = innerWidth <= 760;
  const problems = [];
  const visible = (el) => el.getClientRects().length > 0;
  const fits = (what) => {
    if (document.documentElement.scrollWidth > innerWidth) problems.push(what + ": page scrolls sideways");
    const bar = $(".topbar").getBoundingClientRect();
    const boxes = [...document.querySelectorAll(".mobile-menu,.breadcrumb,.topbar .financial-period-control,.global-search-wrap,.logout-top")].filter(visible).map((el) => [el.className, el.getBoundingClientRect()]);
    for (const [i, [a, x]] of boxes.entries()) {
      if (x.top < bar.top || x.bottom > bar.bottom || x.right > innerWidth) problems.push(`${what}: ${a} leaves the top bar`);
      for (const [b, y] of boxes.slice(i + 1)) if (!(x.right <= y.left + 1 || y.right <= x.left + 1 || x.bottom <= y.top + 1 || y.bottom <= x.top + 1)) problems.push(`${what}: ${a} covers ${b}`);
    }
    if (!phone) return;
    const register = $(".register-table");
    if (register && register.scrollWidth > register.parentElement.clientWidth) problems.push(what + ": register columns are hidden");
    for (const el of document.querySelectorAll("input:not([type=checkbox]):not([type=radio]),select,textarea")) if (visible(el) && parseFloat(getComputedStyle(el).fontSize) < 16) problems.push(what + ": iPhone would zoom into " + (el.ariaLabel || el.name));
    for (const el of document.querySelectorAll("button")) if (visible(el) && !el.closest(".sidebar") && el.offsetHeight < 36) problems.push(what + ": small button " + el.textContent);
  };
  const set = (el, value) => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(el, value);
    el.dispatchEvent(new Event(el.matches("select") ? "change" : "input", { bubbles: true }));
  };
  if (!$(".sidebar")) {
    set(await until(() => $("input[name=login]")), login);
    set($("input[name=password]"), password);
    $("input[name=login]").form.requestSubmit();
  }
  await until(() => $(".sidebar .nav-item"));
  const pages = [...document.querySelectorAll(".sidebar .nav-item")];
  for (const item of pages) {
    item.click();
    await wait(60);
    fits(item.textContent);
  }
  pages[0].click();
  const period = await until(() => $(".topbar .financial-period-control select"));
  set(period, "range");
  await until(() => document.querySelectorAll(".topbar .period-dates input").length === 2);
  fits("custom period");
  return { pages: pages.length, problems };
}

test("every page fits phones and narrow windows", { timeout: 90000 }, async (t) => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "phone-layout-"));
  const server = spawn(process.execPath, ["preview.mjs"], { cwd: path.join(__dirname, ".."), env: { ...process.env, PORT }, stdio: "ignore" });
  const chrome = spawn(process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless", "--no-first-run", "--remote-debugging-port=0", "--user-data-dir=" + profile, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  t.after(async () => {
    server.kill();
    const closed = new Promise((resolve) => chrome.once("exit", resolve));
    chrome.kill();
    await Promise.race([closed, sleep(3000)]);
    // Chrome helpers can still write here briefly; a leftover temp folder is not a failure.
    try {
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    } catch (error) {
      t.diagnostic("Temp profile left behind: " + error.code);
    }
  });
  const url = "http://127.0.0.1:" + PORT + "/";
  const endpoint = await new Promise((resolve, reject) => {
    let output = "";
    chrome.once("error", reject);
    chrome.once("exit", () => reject(Error("Chrome exited: " + output)));
    chrome.stderr.on("data", (chunk) => {
      const match = (output += chunk).match(/DevTools listening on (ws:\S+)/);
      if (match) resolve(match[1]);
    });
  });
  for (let i = 0; !(await fetch(url).catch(() => null)); i++) {
    assert.ok(i < 100, "preview did not start");
    await sleep(100);
  }
  const socket = new WebSocket(endpoint);
  await new Promise((resolve) => socket.addEventListener("open", resolve));
  t.after(() => socket.close());
  let id = 0;
  const waiting = new Map();
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    waiting.get(message.id)?.(message);
  });
  const send = async (method, params, sessionId) => {
    const { error, result } = await new Promise((resolve) => {
      waiting.set(++id, resolve);
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
    if (error) throw Error(method + ": " + error.message);
    return result;
  };
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  for (const width of [390, 320, 768, 1024, 1400]) {
    await send("Emulation.setDeviceMetricsOverride", { width, height: 850, deviceScaleFactor: 1, mobile: width <= 760 }, sessionId);
    await send("Page.navigate", { url }, sessionId);
    await sleep(700);
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression: `(${check})("realty", "sample-realty-1")`, awaitPromise: true, returnByValue: true }, sessionId);
    assert.ok(!exceptionDetails, exceptionDetails?.exception?.description);
    assert.ok(result.value.pages > 10, "pages were visited");
    assert.deepEqual(result.value.problems, [], width + " wide");
  }
});
