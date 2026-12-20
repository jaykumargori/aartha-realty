// AARTHA Realty local desktop wiring. All behaviour lives in aartha-core;
// this file only supplies edition identity and the packaged domain model.
const path = require("node:path");
const core = require("../packages/aartha-core/local/desktop.cjs");
const { createService } = require("../packages/aartha-core/src/service.js");
const { edition } = require("../src/edition.js");

const { handle } = createService(edition);
const send = core.makeRequest(handle, edition.headerName);

async function request(workspace, message, session = {}) {
  const result = await send(workspace, message, session);
  if (message?.action === "backup" && result?.error) throw Error(result.error);
  return result;
}

function openWorkspace(folder) {
  return core.openWorkspace(folder, { dbFile: edition.dbFile, handle });
}

function backup(workspace, session = {}) {
  return request(workspace, { action: "backup" }, session);
}

module.exports = { workspacePath: core.workspacePath, openWorkspace, request, backup };
