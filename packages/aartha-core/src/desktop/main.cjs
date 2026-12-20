// Shared Electron desktop runtime. Each edition only passes its name, files,
// bridge key and release settings.
const path = require("node:path");
const fs = require("node:fs/promises");
const { randomUUID } = require("node:crypto");
const { pathToFileURL } = require("node:url");

function startDesktop(config) {
  const { app, BrowserWindow, ipcMain, shell, dialog, Menu } = require("electron");
  const home = pathToFileURL(config.htmlFile).href;
  let win, folder, workspace, updateLocked = false, writes = 0;
  const session = {};
  const { openWorkspace, request } = require(config.workspaceModule);
  const externalHosts = config.externalHosts || ["github.com"];
  const external = (url) => {
    try {
      const target = new URL(url);
      if (target.protocol === "https:" && externalHosts.includes(target.hostname)) shell.openExternal(url);
    } catch {}
  };
  function guarded(name, fn) {
    ipcMain.handle(name, (event, ...args) => {
      if (event.senderFrame !== win.webContents.mainFrame || event.senderFrame.url !== home) throw Error("Invalid window");
      return fn(...args);
    });
  }
  app.on("web-contents-created", (_, contents) => {
    contents.on("will-navigate", (event, url) => {
      if (url === home || url.startsWith(home + "#")) return;
      event.preventDefault();
      external(url);
    });
    contents.setWindowOpenHandler(({ url }) => {
      external(url);
      return { action: "deny" };
    });
  });
  if (!app.requestSingleInstanceLock()) app.quit();
  else
    app.whenReady().then(async () => {
      const configFile = path.join(app.getPath("userData"), "workspace-path.json");
      if (app.isPackaged) {
        const updates = require(config.updatesModule || "./updates.cjs").createUpdates({
          releaseRepo: config.updates.releaseRepo,
          appName: config.appName,
          dataFile: config.updates.dataFile,
          assetNames: config.updates.assetNames,
          tagPrefix: config.updates.tagPrefix,
          publicKey: config.updates.publicKey,
        });
        const ok = await updates
          .setup({
            app,
            session: require("electron").session.defaultSession,
            dialog,
            shell,
            BrowserWindow,
            guarded,
            windowFor: () => win,
            workspace: () => folder?.dir,
            lock(value) {
              if (value && writes) throw Error("A save is in progress. Try again.");
              updateLocked = value;
            },
          })
          .catch((error) => {
            dialog.showErrorBox("Cannot verify update", error.message);
            app.quit();
            return false;
          });
        if (!ok) return;
      } else {
        for (const action of ["check", "choose", "backups", "install"])
          guarded(`updates:${action}`, () => {
            throw Error("Updates are available in packaged desktop builds only.");
          });
      }
      async function openFolder(pick) {
        if (updateLocked) throw Error("Update in progress.");
        let dir;
        if (pick) {
          const result = await dialog.showOpenDialog(win, { title: `Select an ${config.appName} data folder`, properties: ["openDirectory", "createDirectory"] });
          if (result.canceled) return null;
          dir = result.filePaths[0];
        } else {
          try {
            dir = JSON.parse(await fs.readFile(configFile, "utf8"));
          } catch {
            return null;
          }
        }
        try {
          dir = await fs.realpath(dir);
          await fs.access(dir, 6);
        } catch {
          return null;
        }
        if (!pick && folder && workspace && folder.dir === dir) return { id: folder.id, name: path.basename(dir) };
        const nextWorkspace = openWorkspace(dir);
        if (workspace) workspace.close();
        workspace = nextWorkspace;
        if (pick) await fs.writeFile(configFile, JSON.stringify(dir), { mode: 0o600 });
        folder = { dir, id: randomUUID() };
        return { id: folder.id, name: path.basename(dir) };
      }
      guarded("folder", openFolder);
      guarded("workspace:setup-code", () => folder && workspace && !workspace.read() ? workspace.setupKey : null);
      guarded("workspace:backup", () => {
        if (!folder || !workspace) throw Error(`Select an ${config.appName} workspace first`);
        return request(workspace, { action: "backup" }, session);
      });
      guarded("workspace:request", async (message) => {
        if (!folder || !workspace) return { setup: true };
        return request(workspace, message, session);
      });
      guarded("record", async (id, name, data) => {
        if (!folder || folder.id !== id || name !== config.updates.dataFile || updateLocked) throw Error("Invalid workspace file");
        writes++;
        try {
          const target = path.join(folder.dir, name),
            stat = await fs.lstat(target).catch((error) => {
              if (error.code !== "ENOENT") throw error;
            });
          if (stat && !stat.isFile()) throw Error("Expected a regular file");
          if (data === undefined) return stat ? fs.readFile(target) : null;
          const temp = `${target}.${randomUUID()}.tmp`;
          await fs.writeFile(temp, data, { flag: "wx", mode: 0o600 });
          await fs.rename(temp, target);
        } finally {
          writes--;
        }
      });
      Menu.setApplicationMenu(
        Menu.buildFromTemplate([
          ...(process.platform === "darwin" ? [{ role: "appMenu" }] : []),
          { role: "fileMenu" },
          { role: "editMenu" },
          { role: "viewMenu" },
          { role: "windowMenu" },
        ]),
      );
      win = new BrowserWindow({
        width: 1400,
        height: 900,
        title: config.windowTitle || config.appName,
        webPreferences: { preload: config.preloadFile, sandbox: false, contextIsolation: true, nodeIntegration: false },
      });
      app.on("second-instance", () => win.focus());
      win.on("closed", () => app.quit());
      await openFolder(false);
      await win.loadURL(home);
    })
      .catch((error) => {
        dialog.showErrorBox(`${config.appName} could not open`, error.message);
        app.quit();
      });
}

module.exports = { startDesktop };
