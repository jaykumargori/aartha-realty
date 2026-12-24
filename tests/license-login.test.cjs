// Runs the built desktop bundle in Chrome with a stand-in desktop bridge.
// Build first with: sh build-local.sh. Set CHROME_PATH outside macOS.
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  { execFileSync } = require("node:child_process"),
  { pathToFileURL } = require("node:url");

function bridge() {
  const locked = { locked: true, enrolled: true, state: "expired", label: "License expired", reason: "This license has expired.", installation_id: "install-1234" };
  const active = { locked: false, enrolled: true, state: "active", label: "License active", installation_id: "install-1234" };
  let status = locked;
  window.calls = [];
  window["realtyDesktop"] = {
    folder: async () => ({ id: "1", name: "Data" }),
    setupCode: async () => null,
    request: async () => ({ version: 1 }),
    license: {
      status: async () => status,
      onChanged: () => () => {},
      sync: async () => ({ ok: true, status }),
      enroll: async (code, extra) => {
        window.calls.push([code, extra.local_config.app_edition]);
        if (code !== "AAR-GOOD-CODE-0001") return { ok: false, error: "This activation code has expired.", status };
        status = active;
        return { ok: true, status };
      },
    },
  };
}
async function check() {
  const wait = async (find) => {
    for (let i = 0; i < 100; i++) {
      const found = find();
      if (found) return found;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw Error("Timed out: " + find + " " + document.body.innerText);
  };
  const $ = (selector) => document.querySelector(selector);
  const submit = (code) => {
    const input = $(".auth-license input");
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, code);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    setTimeout(() => $(".auth-license").requestSubmit(), 20);
  };
  try {
    await wait(() => $(".auth-license"));
    if (!$(".auth-card input[name=login]")) throw Error("Sign-in form missing");
    if (!$(".auth-license").textContent.includes("install-1234")) throw Error("Installation ID missing");
    if (document.documentElement.scrollWidth > innerWidth) throw Error("Overflow");
    submit("AAR-OLD0-CODE-0001");
    await wait(() => $(".auth-license-error")?.textContent.includes("has expired"));
    submit("AAR-GOOD-CODE-0001");
    await wait(() => !$(".auth-license") && $(".auth-license-done"));
    if (!$(".auth-card input[name=login]")) throw Error("Sign-in form lost");
    if (window.calls[1][1] !== "Realty Edition") throw Error("Edition " + window.calls[1][1]);
    document.body.textContent = "PASS license-login";
  } catch (error) {
    document.body.textContent = "FAIL " + error.stack;
  }
}
test("expired installation reactivates from the sign-in screen", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "license-login-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
  const source = path.join(__dirname, "../src");
  for (const name of ["index.html", "realty.js", "realty.js".replace(".js", ".css")]) fs.copyFileSync(path.join(source, name), path.join(dir, name));
  fs.writeFileSync(path.join(dir, "bridge.js"), "(" + bridge + ")();");
  fs.writeFileSync(path.join(dir, "check.js"), "(" + check + ")();");
  const page = path.join(dir, "index.html");
  const html = fs.readFileSync(page, "utf8");
  fs.writeFileSync(page, html.replace(/<script/, '<script src="./bridge.js"></script><script').replace("</body>", '<script src="./check.js"></script></body>'));
  const out = execFileSync(
    process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ["--headless", "--no-first-run", "--disable-background-networking", "--user-data-dir=" + path.join(dir, "profile"), "--virtual-time-budget=8000", "--dump-dom", pathToFileURL(page).href],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 40000 },
  );
  assert.match(out, /PASS license-login/, out.slice(-1500));
});
