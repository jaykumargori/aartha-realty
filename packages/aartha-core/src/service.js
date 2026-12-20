// Edition-neutral AARTHA service engine.
// One implementation of authentication, sessions, access control, companies,
// backup/restore and versioned writes for every AARTHA edition.
//
// An edition supplies:
//   key, cookieName, headerName, backupSchema, backupFile, dataLabel
//   directSetup?: true creates the first company and administrator in one step
//   modules: permission module names shown in Users
//   init(): default company data
//   apply(data, collection, action, payload, id, date): validated mutation
//   read(data, can, admin): project company data for a signed-in user
//   summary?(data): aggregate snapshot for Dashboard/Reports

export async function hash(password, salt) {
  if (typeof password !== "string" || password.length < 10)
    throw Error("Use 10 or more characters");
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(salt), iterations: 100000, hash: "SHA-256" },
    key,
    256,
  );
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}

function requireOk(test, message = "Access denied") {
  if (!test) throw Error(message);
}

export function createService(edition) {
  const uid = () => crypto.randomUUID();
  const headerName = edition.headerName || "X-Aartha";
  const cookieName = edition.cookieName || "aartha";
  const backupSchema = edition.backupSchema || "aartha-backup";
  const backupFile = edition.backupFile || "aartha-company.json";
  const modules = edition.modules || [];

  async function handle(req, store, setup, options = {}) {
    const reply = (body, cookie) =>
      Response.json(body, {
        headers: {
          "Cache-Control": "no-store",
          ...(cookie
            ? {
                "Set-Cookie":
                  cookieName +
                  "=" +
                  cookie +
                  "; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800" +
                  (req.url.startsWith("https") ? "; Secure" : ""),
              }
            : {}),
        },
      });
    try {
      requireOk(req.method === "POST" && req.headers.get(headerName) === "1");
      const { action, k, x = {}, version } = await req.json(),
        row = await store.read(),
        s = row ? JSON.parse(row.body) : { users: [], clients: [], sessions: [] };
      const token = req.headers.get("cookie")?.match(new RegExp(`(?:^|; )${cookieName}=([\\w-]+)`))?.[1];
      s.sessions = (s.sessions || []).filter((t) => t.until > Date.now());
      s.clients ||= [];
      let u = s.users.find((v) => v.id === s.sessions.find((t) => t.token === token)?.user),
        cookie;
      async function create(client, role) {
        const id = uid();
        requireOk(x.login?.trim() && !s.users.some((v) => v.login === x.login), "Choose a unique login");
        s.users.push({
          id,
          client,
          role,
          login: x.login,
          salt: id,
          hash: await hash(x.password, id),
          rights: x.rights || {},
        });
      }
      if (action === "setup") {
        if (edition.directSetup) {
          requireOk(!row && !s.users.length, "Workspace already has an owner");
          const companyName = typeof x.companyName === "string" ? x.companyName.trim() : "";
          requireOk(companyName && companyName.length <= 160, "Enter a company name");
          requireOk(x.city === undefined || (typeof x.city === "string" && x.city.length <= 160), "Enter a valid city");
          requireOk(x.phone === undefined || (typeof x.phone === "string" && x.phone.length <= 40), "Enter a valid phone");
          const mode = ["Local", "Cloud"].includes(x.mode)
            ? x.mode
            : ["Local", "Cloud"].includes(options.mode)
              ? options.mode
              : "Local";
          const id = uid();
          await create(id, "Admin");
          s.clients.push({
            id,
            name: companyName,
            phone: typeof x.phone === "string" ? x.phone.trim() : "",
            city: typeof x.city === "string" ? x.city.trim() : "",
            mode,
            created: new Date(Date.now() + 19800000).toISOString().slice(0, 10),
            data: edition.init(),
          });
        } else {
          requireOk(!row && setup && setup === x.key, "Invalid setup code");
          requireOk(!s.users.length, "Workspace already has an owner");
          await create(null, "Owner");
        }
      }
      if (action === "login" || action === "setup") {
        u = s.users.find((v) => v.login === x.login);
        requireOk(u && u.hash === (await hash(x.password, u.salt)), "Check login details");
        cookie = uid();
        s.sessions.push({ token: cookie, user: u.id, until: Date.now() + 28800000 });
      }
      if (action === "logout") {
        s.sessions = s.sessions.filter((t) => t.token !== token);
        u = null;
        cookie = "";
      }
      const c = s.clients.find((v) => v.id === u?.client),
        owner = u?.role === "Owner",
        admin = u?.role === "Admin";
      if (action === "backup") {
        requireOk(u && c, "Sign in to download a company backup");
        const backup = { schema: backupSchema, format: 1, company: c };
        return new Response(JSON.stringify(backup, null, 2), {
          headers: {
            "Content-Type": "application/json",
            "Content-Disposition": `attachment; filename=${backupFile}`,
            "Cache-Control": "no-store",
            ...(cookie
              ? { "Set-Cookie": `${cookieName}=${cookie}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800` }
              : {}),
          },
        });
      }
      if (action === "restore") {
        requireOk(admin && c, "Only the company administrator can restore a backup");
        requireOk(row.version === version, "Data changed. Refresh before restoring.");
        const backup = x;
        requireOk(backup?.schema === backupSchema && backup.format === 1, "Invalid AARTHA backup");
        const incoming = backup.company;
        requireOk(incoming?.id === c.id && incoming.data && Array.isArray(incoming.data.Masters), "This backup belongs to another company");
        c.data = edition.normalize ? edition.normalize(incoming.data) : incoming.data;
        c.name = incoming.name;
        c.city = incoming.city;
        c.phone = incoming.phone;
        c.mode = incoming.mode;
        await store.write(JSON.stringify(s), row.version);
        return reply({ ok: true }, cookie);
      }
      if (action === "post") {
        requireOk(u && row.version === version, "Data changed. Refresh before posting.");
        if (owner && k === "Clients" && x.action === "Register offline workspace") {
          const v = JSON.parse(x.record);
          requireOk(
            v.mode === "Local" &&
              typeof v.id === "string" &&
              /^[a-f0-9-]{36}$/.test(v.id) &&
              ["name", "city", "phone", "created"].every((key) => typeof v[key] === "string" && v[key].length <= 160) &&
              Number.isInteger(v.users),
            "Use a local directory record",
          );
          const prior = s.clients.find((client) => client.id === v.id);
          requireOk(!prior || prior.offline, "This workspace already has an account here");
          const copy = { id: v.id, name: v.name, phone: v.phone, city: v.city, created: v.created, mode: "Local", offline: true, users: v.users };
          if (prior) Object.assign(prior, copy);
          else s.clients.push(copy);
        } else if (owner) {
          requireOk(k === "Clients" && x.name?.trim(), "Enter a client name");
          const id = uid();
          await create(id, "Admin");
          s.clients.push({
            id,
            name: x.name,
            phone: x.phone,
            city: x.city,
            mode: x.mode,
            created: new Date(Date.now() + 19800000).toISOString().slice(0, 10),
            data: edition.init(),
          });
        } else if (k === "Users") {
          requireOk(admin, "Only the company administrator can manage users");
          const rights = x.rights || {};
          for (const [key, value] of Object.entries(rights)) {
            requireOk(modules.includes(key), `Unknown module: ${key}`);
            requireOk(["None", "Read", "Write"].includes(value), `Invalid permission for ${key}`);
          }
          if (x.id) {
            const user = s.users.find((v) => v.id === x.id && v.client === c.id && v.role === "Staff");
            requireOk(user, "Staff user not found");
            user.rights = rights;
          } else {
            x.rights = rights;
            await create(c.id, "Staff");
          }
        } else {
          const moduleKey = k === "Business" ? "Masters" : k;
          requireOk(admin || u.rights?.[moduleKey] === "Write", "You do not have write access for this module");
          const date = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
          edition.apply(c.data, k, x.action, x, uid(), date);
        }
      }
      if (action !== "read") {
        requireOk(["post", "login", "setup", "logout"].includes(action));
        await store.write(JSON.stringify(s), row?.version || 0);
      }
      if (!u) return reply({ setup: !row, directSetup: Boolean(edition.directSetup) }, cookie);
      const publicUser = ({ login, role, rights, id }) => ({ login, role, rights, id });
      const result = {
        user: publicUser(u),
        version: (row?.version || 0) + (action === "read" ? 0 : 1),
        name: c?.name,
        mode: c?.mode,
        city: c?.city,
        phone: c?.phone,
      };
      if (owner)
        result.Clients = s.clients.map(({ data, ...v }) => ({
          ...v,
          users: v.offline ? v.users : s.users.filter((w) => w.client === v.id).length,
        }));
      else {
        const can = (key) => admin || ["Read", "Write"].includes(u.rights?.[key]);
        if (admin) result.Users = s.users.filter((v) => v.client === c.id).map(publicUser);
        Object.assign(result, edition.read(c.data, can, admin));
        if ((can("Dashboard") || can("Reports")) && edition.summary) result.summary = edition.summary(c.data);
      }
      return reply(result, cookie);
    } catch (e) {
      return reply({ error: e.message });
    }
  }

  return { handle, hash, cookieName, headerName };
}

// Resolve a module collection for an edition using a simple map. Modules that
// are readable but not transaction collections are listed in `extra`.
export function filterEditionData(data, can, map, extra = {}) {
  const out = {};
  for (const key of Object.keys(data)) {
    if (key === "Business" || key === "summary") continue;
    const permission = map[key] || key;
    if (can(permission)) out[key] = data[key];
  }
  for (const [key, permission] of Object.entries(extra)) if (can(permission) || permission === true) out[key] = data[key];
  if (can("Masters")) out.Business = data.Business || {};
  return out;
}
