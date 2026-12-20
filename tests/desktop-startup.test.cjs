const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { openWorkspace, request, workspacePath } = require("../local/desktop.cjs");

test("desktop entry loads its bundled assets via relative file paths", async () => {
  const root = path.join(__dirname, "..");
  const html = await fs.readFile(path.join(root, "src/index.html"), "utf8");
  assert.doesNotMatch(
    html,
    /(?:src|href)="\//,
    "Desktop entry must not use root-absolute asset paths under file://",
  );
  for (const asset of ["realty.js", "realty.css"]) {
    assert.match(html, new RegExp(`(?:\\./)?${asset.replace(".", "\\.")}`));
    assert.ok((await fs.stat(path.join(root, "src", asset))).isFile());
  }
});

test("desktop workspace files stay inside the selected folder", () => {
  const root = "C:\\Users\\Realty\\Documents\\AARTHA Realty";
  assert.equal(
    workspacePath(root, "realty.sqlite", path.win32),
    root + "\\realty.sqlite",
  );
  assert.throws(
    () => workspacePath(root, "../other.sqlite", path.win32),
    /Invalid/,
  );
});

test("desktop registration, setup and login work without a localhost server", async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "realty-startup-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const workspace = openWorkspace(root);
  t.after(() => workspace.close());
  assert.equal(workspace.file, path.join(root, "realty.sqlite"));
  const session = {};
  const call = (message) => request(workspace, message, session);
  const fresh = await call({ action: "read" });
  assert.equal(fresh.setup, true);
  assert.equal(fresh.directSetup, true);
  const setup = await call({
    action: "setup",
    x: {
      companyName: "Test Realty",
      city: "Rajkot",
      phone: "9000000000",
      login: "realty",
      password: "example-password",
    },
  });
  assert.equal(setup.error, undefined);
  assert.equal(setup.user.role, "Admin");
  assert.equal(setup.name, "Test Realty");
  assert.equal(setup.mode, "Local");
  assert.equal(setup.Clients, undefined);
  await call({ action: "logout" });
  assert.equal((await call({ action: "read" })).setup, false);
  const login = await call({
    action: "login",
    x: { login: "realty", password: "example-password" },
  });
  assert.equal(login.user.login, "realty");
  assert.equal(login.user.role, "Admin");
  assert.equal(login.name, "Test Realty");
  assert.equal(login.Clients, undefined);
  const backup = await call({ action: "backup", version: login.version });
  assert.equal(backup.company.name, "Test Realty");
  assert.equal(backup.company.data.Projects.length, 0);
  assert.equal(backup.schema, "aartha-realty-backup");
  const otherRoot = await fs.mkdtemp(path.join(os.tmpdir(), "realty-other-"));
  const other = openWorkspace(otherRoot);
  t.after(async () => {
    other.close();
    await fs.rm(otherRoot, { recursive: true, force: true });
  });
  const otherFresh = await request(other, { action: "read" }, {});
  assert.equal(otherFresh.setup, true);
  assert.equal(otherFresh.directSetup, true);
});
