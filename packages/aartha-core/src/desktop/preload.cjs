// Shared preload bridge. The edition only chooses the window bridge name.
const { ipcRenderer, contextBridge } = require("electron");

function expose(bridgeKey = "aarthaDesktop") {
  contextBridge.exposeInMainWorld(bridgeKey, {
    updates: {
      onProgress: (fn) => ipcRenderer.on("updates:progress", (_event, message) => fn(message)),
      check: () => ipcRenderer.invoke("updates:check"),
      choose: () => ipcRenderer.invoke("updates:choose"),
      backups: () => ipcRenderer.invoke("updates:backups"),
      install: (version, active) => ipcRenderer.invoke("updates:install", version, active),
    },
    folder: (pick) => ipcRenderer.invoke("folder", pick),
    setupCode: () => ipcRenderer.invoke("workspace:setup-code"),
    backup: () => ipcRenderer.invoke("workspace:backup"),
    request: (request) => ipcRenderer.invoke("workspace:request", request),
    record: (id, name, data) => ipcRenderer.invoke("record", id, name, data),
  });
}

module.exports = { expose };
