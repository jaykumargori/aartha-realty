// Local / preview HTTP server for AARTHA Realty. The shared core server
// handles HTTP, SQLite, backups and static serving; this entry supplies the
// edition service handler.
import { fileURLToPath } from "node:url";
import { createService } from "../packages/aartha-core/src/service.js";
import { startServer } from "../packages/aartha-core/local/server.mjs";
import { edition } from "../src/edition.js";

const { handle } = createService(edition);

await startServer({
  handle,
  edition,
  port: Number(process.env.PORT || 4176),
  db: process.env.REALTY_DB || edition.dbFile,
  previewData: process.env.PREVIEW_DATA,
  staticDir: fileURLToPath(new URL("../src/", import.meta.url)),
});
