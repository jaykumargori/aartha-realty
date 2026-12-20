// Shared desktop workspace bridge: one SQLite file per company folder, no
// localhost server, all writes versioned through the edition service.
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

function workspacePath(folder, name, platform = path) {
  const root = platform.resolve(folder);
  const file = platform.resolve(root, name);
  const relative = platform.relative(root, file);
  if (!relative || relative.startsWith(".." + platform.sep) || platform.isAbsolute(relative))
    throw Error("Invalid workspace path");
  return file;
}

function openWorkspace(folder, { dbFile, handle } = {}) {
  if (!folder) return null;
  const file = workspacePath(folder, dbFile);
  const db = new DatabaseSync(file);
  db.exec("CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY, body TEXT, version INTEGER)");
  const setupKey = require("node:crypto").randomUUID();
  return {
    file,
    setupKey,
    close: () => db.close(),
    read: () => db.prepare("SELECT * FROM state WHERE id=1").get(),
    write: (body, version) => {
      const result = version
        ? db.prepare("UPDATE state SET body=?, version=version+1 WHERE id=1 AND version=?").run(body, version)
        : db.prepare("INSERT OR IGNORE INTO state VALUES(1,?,1)").run(body);
      if (!result.changes) throw Error("Refresh and retry");
    },
  };
}

function makeRequest(handle, headerName = "X-Aartha") {
  return async function request(workspace, message, session = {}) {
    const response = await handle(
      new Request("http://localhost/api", {
        method: "POST",
        headers: { [headerName]: "1", "Content-Type": "application/json", ...(session.cookie ? { cookie: session.cookie } : {}) },
        body: JSON.stringify(message),
      }),
      workspace,
      workspace.setupKey,
    );
    const cookie = response.headers.get("set-cookie");
    if (cookie) session.cookie = cookie.split(";")[0];
    return response.json();
  };
}

async function backup(workspace, session, request) {
  const response = await request(workspace, { action: "backup" }, session);
  if (response.error) throw Error(response.error);
  return response;
}

module.exports = { workspacePath, openWorkspace, makeRequest, backup };
