// Shared signed-update platform used by every AARTHA desktop edition.
const fs = require("node:fs/promises"),
  path = require("node:path"),
  crypto = require("node:crypto");
const { createReadStream, createWriteStream } = require("node:fs");
const { pipeline } = require("node:stream/promises");
const { Readable } = require("node:stream");

const digest = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");

function newer(a, b) {
  if (![a, b].every((v) => /^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(v))) throw Error("Invalid update version");
  const rank = (v) => v.split(".").reduce((x, n) => x * 100000 + Number(n), 0);
  return rank(a) > rank(b);
}

function keyDigest(key) {
  const publicKey = key instanceof crypto.KeyObject ? key : crypto.createPublicKey(key);
  return ["ed25519", "ed448"].includes(publicKey.asymmetricKeyType) ? null : "sha256";
}

function parseManifest(raw, key) {
  const { payload, signature } = JSON.parse(raw);
  if (
    typeof payload !== "string" ||
    !crypto.verify(keyDigest(key), Buffer.from(payload), key, Buffer.from(signature, "base64"))
  )
    throw Error("Invalid update signature");
  const m = JSON.parse(payload);
  if (!/^[0-9a-f]{40}$/.test(m.releases[0].sha) || m.releases[0].version !== m.version)
    throw Error("Inconsistent release");
  return m;
}

async function regular(file) {
  if (!(await fs.lstat(file)).isFile()) throw Error("Expected a regular file");
  return fs.readFile(file);
}

async function write(file, data) {
  const h = await fs.open(file, "wx", 0o600);
  try {
    await h.writeFile(data);
    await h.sync();
  } finally {
    await h.close();
  }
}

function createUpdates(config) {
  const {
    releaseRepo,
    appName,
    dataFile,
    assetNames = { macArm: `${appName.replace(/\s+/g, "-")}-macOS-arm64.dmg`, winX64: `${appName.replace(/\s+/g, "-")}-Windows-x64.exe` },
    tagPrefix = "app-main-",
    publicKey: configuredPublicKey,
  } = config;
  const dataName = new RegExp("^" + dataFile.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$");

  async function checkCopy(dir, hashes) {
    for (const [name, hash] of Object.entries(hashes)) {
      if (!dataName.test(name)) throw Error("Invalid recovery file");
      if (digest(await regular(path.join(dir, name))) !== hash) throw Error("Workspace changed: " + name);
    }
  }

  async function snapshot(dir, dest, active) {
    if (active.name !== dataFile) throw Error(`Reconnect your active ${appName} workspace.`);
    await fs.mkdir(dest, { mode: 0o700 });
    const hashes = {};
    const raw = await regular(path.join(dir, dataFile));
    if (raw.length < 16 || raw.subarray(0, 16).toString() !== "SQLite format 3\0")
      throw Error(`Invalid ${appName} workspace database`);
    if (digest(raw) !== active.hash)
      throw Error("Unsaved or conflicting records. Reconnect the workspace before updating.");
    hashes[dataFile] = digest(raw);
    await write(path.join(dest, dataFile), raw);
    await checkCopy(dest, hashes);
    await checkCopy(dir, hashes);
    return hashes;
  }

  async function download(response, file, asset) {
    if (!response.ok || !Number.isSafeInteger(asset.size) || asset.size < 1 || asset.size > 700 * 1024 * 1024)
      throw Error("Installer unavailable");
    let size = 0;
    await pipeline(
      Readable.fromWeb(response.body),
      async function* (stream) {
        for await (const bytes of stream) {
          size += bytes.length;
          if (size > asset.size) throw Error("Unexpected download size");
          yield bytes;
        }
      },
      createWriteStream(file, { flags: "wx", mode: 0o600 }),
    );
    const hash = crypto.createHash("sha256");
    for await (const chunk of createReadStream(file)) hash.update(chunk);
    if (size !== asset.size || hash.digest("hex") !== asset.sha256)
      throw Error("Installer verification failed. Nothing was installed.");
  }

  async function setup({
    app,
    session,
    dialog,
    shell,
    guarded,
    windowFor,
    workspace,
    lock,
    publicKey,
    platformName = process.platform,
    architecture = process.arch,
  }) {
    const root = path.join(app.getPath("userData"), "Updates");
    await fs.mkdir(root, { recursive: true, mode: 0o700 });
    const pending = path.join(root, "pending.json");
    const current = app.getVersion();
    const previous = await regular(pending).catch((e) => {
      if (e.code !== "ENOENT") throw e;
    });
    if (previous) {
      const { dir, hashes, backup } = JSON.parse(previous);
      if (!/^before-[0-9.]+-[a-f0-9-]+$/.test(backup) || !hashes?.[dataFile])
        throw Error("Invalid recovery marker");
      try {
        if (JSON.parse(await regular(path.join(app.getPath("userData"), "workspace-path.json"))) !== dir)
          throw Error("Folder mismatch");
        await checkCopy(path.join(root, backup), hashes);
        await checkCopy(dir, hashes);
        await fs.rename(pending, path.join(root, backup, "recovery.json"));
      } catch {
        dialog.showErrorBox(
          "Workspace verification stopped",
          `The company files or recovery copy changed. ${appName} stopped before opening any records. Keep both copies and contact support. Recovery folder: ` + root,
        );
        app.quit();
        return false;
      }
    }
    const platform =
      platformName === "darwin" && architecture === "arm64"
        ? assetNames.macArm
        : platformName === "win32" && architecture === "x64"
          ? assetNames.winX64
          : null;
    const fetchAsset = (target, ms) =>
      session.fetch(`${releaseRepo}/releases/${target}`, { credentials: "omit", cache: "no-store", signal: AbortSignal.timeout(ms) });
    const key = publicKey || configuredPublicKey || (await fs.readFile(path.join(__dirname, "update-public.pub")));
    let offer,
      busy = false;
    guarded("updates:backups", async () => {
      await shell.openPath(root);
    });
    guarded("updates:check", async () => {
      if (!platform) throw Error("Updates require macOS Apple Silicon or Windows x64.");
      if (busy) throw Error("An update is already running.");
      offer = null;
      const res = await fetchAsset("latest/download/update.json", 25000);
      if (!res.ok || res.headers.get("content-type")?.includes("text/html"))
        throw Error("Could not retrieve the signed update. Check your connection and try again.");
      return inspect(Buffer.from(await res.arrayBuffer()));
    });
    guarded("updates:choose", async () => {
      if (!platform || busy) throw Error("Cannot open an update right now.");
      const result = await dialog.showOpenDialog(windowFor(), {
        title: `Choose update.json beside your ${appName} installer`,
        properties: ["openFile"],
        filters: [{ name: "Signed update", extensions: ["json"] }],
      });
      if (result.canceled) return null;
      offer = null;
      const file = result.filePaths[0];
      if ((await fs.lstat(file)).size > 256000) throw Error("Update metadata too large.");
      const local = path.join(path.dirname(file), platform);
      const details = inspect(await regular(file), local);
      if (!details) throw Error(`Choose a newer version of ${appName}.`);
      return details;
    });
    function inspect(bytes, local) {
      if (bytes.length > 256000) throw Error("Update metadata too large.");
      const info = parseManifest(bytes, key);
      if (!newer(info.version, current)) return null;
      const asset = info.assets[platform];
      if (!asset || !/^[a-f0-9]{64}$/.test(asset.sha256)) throw Error("No verified installer for this device.");
      offer = { ...info, asset, local };
      return { version: info.version, releases: info.releases, size: asset.size, platform, local: !!local };
    }
    guarded("updates:install", async (version, active) => {
      if (!offer || offer.version !== version || busy) throw Error("Check for updates again.");
      const chosen = offer;
      busy = true;
      let file,
        locked = false,
        marked = false;
      try {
        const { response } = await dialog.showMessageBox(windowFor(), {
          type: "question",
          buttons: ["Cancel", chosen.local ? "Verify and open installer" : "Download and open installer"],
          defaultId: 0,
          cancelId: 0,
          message: `Update ${appName} to ${version}?`,
          detail: `Save all work and close other copies first. ${appName} will back up the local company database and quit. Finish installation in the system installer. On macOS, drag ${appName} to Applications and replace the previous app.`,
        });
        if (response !== 1) return false;
        const progress = (text) => windowFor().webContents.send("updates:progress", text);
        progress(chosen.local ? "Verifying installer…" : "Downloading and verifying the installer…");
        const id = crypto.randomUUID();
        const temp = path.join(root, id);
        await fs.mkdir(temp, { mode: 0o700 });
        file = path.join(temp, platform);
        if (chosen.local && !(await fs.lstat(chosen.local).catch(() => null))?.isFile())
          throw Error("Place " + platform + " beside update.json and try again.");
        await download(
          chosen.local
            ? { ok: true, body: Readable.toWeb(createReadStream(chosen.local)) }
            : await fetchAsset(`download/${tagPrefix}${chosen.releases[0].sha}/${platform}`, 300000),
          file,
          chosen.asset,
        );
        progress("Creating and verifying your recovery copy…");
        const dir = workspace();
        if (!dir) throw Error("Reconnect your company folder.");
        const appRoot = platformName === "darwin" ? path.resolve(process.execPath, "../../..") : path.dirname(process.execPath);
        if (!path.relative(appRoot, dir).startsWith("..") && !path.isAbsolute(path.relative(appRoot, dir)))
          throw Error("Move the workspace outside the installation folder before updating.");
        lock(true);
        locked = true;
        const backup = "before-" + current + "-" + id;
        const hashes = await snapshot(dir, path.join(root, backup), active);
        const marker = path.join(temp, "marker");
        await write(marker, JSON.stringify({ dir, backup, hashes, version }));
        await fs.rename(marker, pending);
        marked = true;
        progress("Opening the installer…");
        const error = await shell.openPath(file);
        if (error) throw Error(error);
        app.quit();
        return true;
      } catch (e) {
        if (marked) {
          await fs.unlink(pending);
          marked = false;
        }
        if (file) await fs.unlink(file).catch(() => {});
        throw e;
      } finally {
        busy = false;
        if (locked && !marked) lock(false);
      }
    });
    return true;
  }

  return { setup, parseManifest, newer, download, snapshot, checkCopy, digest };
}

module.exports = { createUpdates, parseManifest, newer, digest };
