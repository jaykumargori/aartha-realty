// Shared local/preview HTTP server. Runs the same edition service as cloud and
// desktop against Node's built-in SQLite.
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import path from "node:path";

export function startServer({ handle, edition, port = 4176, db = edition.dbFile, previewData, staticDir }) {
  const base = staticDir || path.resolve(process.cwd(), "src");
  const sqlite = new DatabaseSync(db);
  sqlite.exec("CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY, body TEXT, version INTEGER)");
  const store = {
    read: () => sqlite.prepare("SELECT * FROM state WHERE id=1").get(),
    write: (body, v) => {
      if (
        !(
          v
            ? sqlite.prepare("UPDATE state SET body=?, version=version+1 WHERE version=?").run(body, v)
            : sqlite.prepare("INSERT OR IGNORE INTO state VALUES(1,?,1)").run(body)
        ).changes
      )
        throw Error("Refresh and retry");
    },
  };
  if (db === ":memory:" && previewData) store.write(previewData, 0);
  const key = crypto.randomUUID();
  if (!store.read() && !edition.directSetup) console.log("Owner setup code", key);
  const cookieName = edition.cookieName;
  const server = createServer(async (req, res) => {
    try {
      if (req.headers.host !== "127.0.0.1:" + port) {
        res.writeHead(403);
        return res.end();
      }
      if (req.url === "/api") {
        const b = [];
        for await (const chunk of req) b.push(chunk);
        const r = await handle(
          new Request("http://127.0.0.1/api", { method: "POST", body: Buffer.concat(b), headers: req.headers }),
          store,
          key,
        );
        res.writeHead(r.status, Object.fromEntries(r.headers));
        return res.end(await r.text());
      }
      if (req.url === "/api/backup") {
        const row = store.read();
        if (!row) {
          res.writeHead(404);
          return res.end();
        }
        const body = JSON.parse(row.body),
          token = req.headers.cookie?.match(new RegExp(`(?:^|; )${cookieName}=([\\w-]+)`))?.[1],
          session = body.sessions.find((item) => item.token === token),
          user = body.users.find((item) => item.id === session?.user),
          company = body.clients.find((item) => item.id === user?.client);
        if (!company) {
          res.writeHead(403);
          return res.end();
        }
        res.writeHead(200, {
          "Content-Type": "application/json",
          "Content-Disposition": `attachment; filename=${edition.backupFile}`,
          "Cache-Control": "no-store",
        });
        return res.end(JSON.stringify({ schema: edition.backupSchema, format: 1, company }));
      }
      if (req.url === "/api/workspace-proof") {
        const row = store.read();
        if (!row) {
          res.writeHead(404);
          return res.end();
        }
        const raw = sqlite.prepare("SELECT body FROM state WHERE id=1").get()?.body;
        const state = JSON.parse(raw),
          token = req.headers.cookie?.match(new RegExp(`(?:^|; )${cookieName}=([\\w-]+)`))?.[1],
          session = state.sessions.find((item) => item.token === token),
          user = state.users.find((item) => item.id === session?.user);
        if (!user || user.role !== "Admin") {
          res.writeHead(403);
          return res.end();
        }
        const proof = { name: edition.dbFile, hash: createHash("sha256").update(raw).digest("hex") };
        res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        return res.end(JSON.stringify(proof));
      }
      const js = req.url === edition.bundleJs,
        css = req.url === edition.bundleCss;
      res.setHeader("Content-Type", js ? "text/javascript" : css ? "text/css" : "text/html; charset=utf-8");
      res.end(js || css ? readFileSync(path.join(base, req.url)) : readFileSync(path.join(base, "index.html")));
    } catch {
      res.writeHead(500);
      res.end();
    }
  });
  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () => {
      console.log("http://127.0.0.1:" + port);
      resolve(server);
    });
  });
}
