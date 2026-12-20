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
  assert.equal((await call({ action: "read" })).setup, true);
  const setup = await call({
    action: "setup",
    x: { key: workspace.setupKey, login: "owner", password: "example-password" },
  });
  assert.equal(setup.error, undefined);
  assert.equal(setup.user.role, "Owner");
  const created = await call({
    action: "post",
    k: "Clients",
    x: {
      name: "Test Realty",
      mode: "Local",
      login: "realty",
      password: "example-password",
    },
    version: setup.version,
  });
  assert.equal(created.Clients[0].name, "Test Realty");
  const login = await call({
    action: "login",
    x: { login: "realty", password: "example-password" },
  });
  assert.equal(login.user.login, "realty");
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
  assert.equal((await request(other, { action: "read" }, {})).setup, true);
});
