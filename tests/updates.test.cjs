const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs/promises"),
  os = require("node:os"),
  path = require("node:path"),
  crypto = require("node:crypto");
const {
  createUpdates,
  parseManifest,
  newer,
  digest,
} = require("../platforms/desktop/updates.cjs");
const { next } = require("../scripts/release.cjs");
const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519");
const installer = Buffer.from("sample installer");
const asset = { size: installer.length, sha256: digest(installer) };
const manifest = {
  version: "1.4.1",
  releases: [{ version: "1.4.1", sha: "a".repeat(40) }],
  assets: {
    "AARTHA-Realty-Windows-x64.exe": asset,
    "AARTHA-Realty-macOS-arm64.dmg": asset,
  },
};
const payload = JSON.stringify(manifest),
  signature = crypto
    .sign(null, Buffer.from(payload), privateKey)
    .toString("base64");
const updatesFor = (key = publicKey) =>
  createUpdates({
    releaseRepo: "https://github.com/jaykumargori/aartha-realty-releases",
    appName: "AARTHA Realty",
    dataFile: "realty.sqlite",
    assetNames: {
      macArm: "AARTHA-Realty-macOS-arm64.dmg",
      winX64: "AARTHA-Realty-Windows-x64.exe",
    },
    tagPrefix: "realty-main-",
    publicKey: key,
  });
async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "aartha-realty-test-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const dir = path.join(root, "records");
  await fs.mkdir(dir);
  const data = Buffer.concat([Buffer.from("SQLite format 3"), Buffer.from([0])]);
  const files = { "realty.sqlite": data };
  for (const [name, value] of Object.entries(files))
    await fs.writeFile(path.join(dir, name), value);
  await fs.writeFile(
    path.join(root, "workspace-path.json"),
    JSON.stringify(dir),
  );
  return {
    root,
    dir,
    active: { name: "realty.sqlite", hash: digest(data) },
  };
}
test("updates download anonymously from the public release repository without login UI", async () => {
  const updates = await fs.readFile(
    path.join(__dirname, "..", "packages/aartha-core/src/desktop/updates.cjs"),
    "utf8",
  );
  const main = await fs.readFile(
    path.join(__dirname, "..", "platforms/desktop/main.cjs"),
    "utf8",
  );
  const preload = await fs.readFile(
    path.join(__dirname, "..", "platforms/desktop/preload.cjs"),
    "utf8",
  );
  const corePreload = await fs.readFile(
    path.join(__dirname, "..", "packages/aartha-core/src/desktop/preload.cjs"),
    "utf8",
  );
  assert.match(main, /aartha-realty-releases/);
  assert.match(main, /AARTHA-Realty-macOS-arm64\.dmg/);
  assert.match(main, /realty-main-/);
  assert.match(updates, /credentials: "omit"/);
  assert.doesNotMatch(
    updates,
    /updates:login|updates:logout|credentials: "include"|fromPartition\("persist:aartha/,
  );
  assert.doesNotMatch(
    preload + corePreload,
    /updates:login|updates:logout|login: \(\)|logout: \(\)/,
  );
});
test("semantic increments and rollback rejection", () => {
  assert.equal(next("1.4.9", "fix: display"), "1.4.10");
  assert.equal(next("1.4.9", "feat(ui): field"), "1.5.0");
  assert.equal(next("1.4.9", "feat!: breaking"), "2.0.0");
  assert.ok(newer("1.4.10", "1.4.9"));
  assert.ok(!newer("1.4.1", "1.4.1"));
  assert.ok(!newer("1.4.1", "1.5.1"));
  assert.throws(() => newer("latest", "1.5.1"));
});
test("accepts ECDSA P-256 manifests with an explicit digest", () => {
  const ec = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const digest = "sha256";
  const signature = crypto.sign(digest, Buffer.from(payload), ec.privateKey).toString("base64");
  const publicPem = ec.publicKey.export({ format: "pem", type: "spki" });
  assert.deepEqual(
    parseManifest(JSON.stringify({ payload, signature }), publicPem),
    manifest,
  );
  assert.deepEqual(
    parseManifest(JSON.stringify({ payload, signature }), ec.publicKey),
    manifest,
  );
  assert.throws(() =>
    parseManifest(JSON.stringify({ payload: payload + " ", signature }), publicPem),
  );
});
test("reject tampered or untrusted manifests and corrupt or truncated installers", async (t) => {
  const { root } = await fixture(t);
  const updates = updatesFor();
  assert.deepEqual(
    updates.parseManifest(JSON.stringify({ payload, signature }), publicKey),
    manifest,
  );
  assert.throws(() =>
    updates.parseManifest(
      JSON.stringify({ payload: payload + " ", signature }),
      publicKey,
    ),
  );
  assert.throws(() =>
    updates.parseManifest(
      JSON.stringify({ payload, signature }),
      crypto.generateKeyPairSync("ed25519").publicKey,
    ),
  );
  for (const s of ["short", "sample installeX", "too long to be an installer"])
    await assert.rejects(
      updates.download(new Response(s), path.join(root, crypto.randomUUID()), asset),
    );
  assert.throws(
    () => parseManifest(JSON.stringify({ payload, signature })),
    /./,
  );
});
test("fail closed on unsaved work, missing companies and modified copies", async (t) => {
  const { dir, root, active } = await fixture(t);
  const { snapshot, checkCopy } = updatesFor();
  const dest = path.join(root, "copy");
  const hashes = await snapshot(dir, dest, active);
  assert.equal(Object.keys(hashes).length, 1);
  await fs.writeFile(path.join(dest, active.name), "bad");
  await assert.rejects(checkCopy(dest, hashes));
  await assert.rejects(
    snapshot(dir, path.join(root, "stale"), { ...active, hash: "stale" }),
  );
  await fs.unlink(path.join(dir, "realty.sqlite"));
  await assert.rejects(snapshot(dir, path.join(root, "missing"), active));
  await assert.rejects(snapshot(dir, path.join(root, "another"), active));
});
for (const platformName of ["win32", "darwin"])
  test(
    platformName + " cancel, hand off verified files and guard next startup",
    async (t) => {
      const { dir, root, active } = await fixture(t);
      let confirm = 0,
        opened = 0,
        locked = false,
        stopped = false;
      const urls = [];
      const ipc = {};
      const opts = {
        platformName,
        architecture: platformName === "win32" ? "x64" : "arm64",
        app: { getPath: () => root, getVersion: () => "1.4.0", quit() {} },
        session: {
          fetch: async (url, init) => {
            urls.push(url);
            assert.equal(init.credentials, "omit");
            return new Response(
              url.endsWith(".json")
                ? JSON.stringify({ payload, signature })
                : installer,
            );
          },
        },
        dialog: {
          showMessageBox: async () => ({ response: confirm }),
          showErrorBox() {
            stopped = true;
          },
        },
        shell: {
          async openPath(file) {
            assert.ok(locked);
            assert.deepEqual(await fs.readFile(file), installer);
            opened++;
            return "";
          },
        },
        windowFor: () => ({ webContents: { send() {} } }),
        workspace: () => dir,
        lock: (v) => (locked = v),
        guarded: (name, fn) => (ipc[name] = fn),
      };
      const updates = updatesFor();
      assert.equal(await updates.setup(opts), true);
      const offer = await ipc["updates:check"]();
      assert.equal(offer.version, manifest.version);
      assert.equal(ipc["updates:login"], undefined);
      assert.equal(ipc["updates:logout"], undefined);
      assert.equal(
        urls[0],
        "https://github.com/jaykumargori/aartha-realty-releases/releases/latest/download/update.json",
      );
      assert.equal(await ipc["updates:install"](offer.version, active), false);
      assert.equal(opened, 0);
      confirm = 1;
      await assert.rejects(ipc["updates:install"]("9.0.0", active));
      await assert.rejects(
        ipc["updates:install"](offer.version, { ...active, hash: "conflict" }),
      );
      assert.equal(locked, false);
      assert.equal(opened, 0);
      if (platformName === "win32") {
        const file = path.join(root, "update.json");
        opts.dialog.showOpenDialog = async () => ({ filePaths: [file] });
        await fs.writeFile(file, JSON.stringify({ payload, signature }));
        assert.ok((await ipc["updates:choose"]()).local);
        await assert.rejects(
          ipc["updates:install"](offer.version, active),
          /beside/,
        );
        const exe = path.join(root, offer.platform);
        await fs.writeFile(exe, Buffer.alloc(installer.length));
        await assert.rejects(
          ipc["updates:install"](offer.version, active),
          /verification failed/,
        );
        assert.equal(opened, 0);
        await fs.writeFile(exe, installer);
      }
      assert.equal(await ipc["updates:install"](offer.version, active), true);
      assert.equal(opened, 1);
      assert.equal(
        urls.at(-1),
        `https://github.com/jaykumargori/aartha-realty-releases/releases/download/realty-main-${"a".repeat(40)}/${offer.platform}`,
      );
      assert.equal(
        digest(await fs.readFile(path.join(dir, active.name))),
        active.hash,
      );
      if (platformName === "darwin") {
        await fs.writeFile(path.join(dir, active.name), "modified");
        assert.equal(await updates.setup(opts), false);
        assert.equal(stopped, true);
        assert.equal(
          await fs.readFile(path.join(dir, active.name), "utf8"),
          "modified",
        );
      } else assert.equal(await updates.setup(opts), true);
    },
  );

test("CI stamps all clients and signs the same release with a matching EC key", async (t) => {
  const { execFileSync } = require("node:child_process");
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "aartha-realty-release-"));
  t.after(() => fs.rm(tmp, { recursive: true, force: true }));
  const ec = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const { REALTY_RELEASE_BASELINE: _ignoredBaseline, ...baseEnv } = process.env;
  const run = (command, ...args) =>
    execFileSync(command, args, {
      cwd: tmp,
      encoding: "utf8",
      env: {
        ...baseEnv,
        UPDATE_KEY: ec.privateKey
          .export({ type: "pkcs8", format: "der" })
          .toString("base64"),
      },
    }).trim();
  const git = (...args) => run("git", ...args);
  const commit = (...args) =>
    git(
      "-c",
      "user.name=Test",
      "-c",
      "user.email=test@example.com",
      "commit",
      "--allow-empty",
      "-m",
      ...args,
    );
  git("init", "-q");
  commit("baseline");
  const write = (file, content) => fs.writeFile(path.join(tmp, file), content);
  for (const dir of [
    "platforms/chrome-extension",
    "platforms/desktop",
    "src",
    "packages",
  ])
    await fs.mkdir(path.join(tmp, dir), { recursive: true });
  await fs.copyFile(
    require.resolve("../scripts/release.cjs"),
    path.join(tmp, "release.cjs"),
  );
  await fs.copyFile(
    path.join(__dirname, "..", "package.json"),
    path.join(tmp, "package.json"),
  );
  await write(
    "src/release.generated.json",
    JSON.stringify({ version: "1.0.0", releases: [] }),
  );
  commit("feat: software updates");
  assert.equal(run(process.execPath, "release.cjs"), "1.1.0");
  commit("Merge pull request #22 from test", "-m", "fix: Preserve totals");
  assert.equal(run(process.execPath, "release.cjs"), "1.1.1");
  const read = async (name) => fs.readFile(path.join(tmp, name), "utf8");
  assert.equal(JSON.parse(await read("package.json")).version, "1.1.1");
  await write(
    "platforms/desktop/update-public.pub",
    ec.publicKey.export({ format: "pem", type: "spki" }),
  );
  for (const name of Object.keys(manifest.assets))
    await write("packages/" + name, installer);
  assert.equal(run(process.execPath, "release.cjs", "sign"), "1.1.1");
  const info = parseManifest(
    await read("packages/update.json"),
    ec.publicKey.export({ format: "pem", type: "spki" }),
  );
  assert.equal(info.releases[0].sha, git("rev-parse", "HEAD"));
  assert.deepEqual(info.releases[0].notes, [
    { kind: "Fixed", text: "Preserve totals" },
  ]);
  assert.equal(info.releases.at(-1).version, "1.0.0");
  assert.deepEqual(info.assets["AARTHA-Realty-macOS-arm64.dmg"], asset);
  assert.match(await read("notes.md"), /Preserve totals/);
  assert.ok((await read("src/release.generated.json")).includes("1.1.1"));
});
