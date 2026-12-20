import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import { sql } from "drizzle-orm";
import { createService } from "../packages/aartha-core/src/service.js";
import { edition } from "./edition.js";

const { handle } = createService(edition);

export function post(req) {
  const db = drizzle(env.DB);
  return handle(
    req,
    {
      read: () => db.get(sql`SELECT * FROM state WHERE id=1`),
      write: async (body, v) => {
        const r = await db.run(
          v
            ? sql`UPDATE state SET body=${body},version=version+1 WHERE id=1 AND version=${v}`
            : sql`INSERT OR IGNORE INTO state VALUES(1,${body},1)`,
        );
        if (!r.meta.changes) throw Error("Refresh and retry");
      },
    },
    env.SETUP_KEY,
    { mode: "Cloud" },
  );
}
