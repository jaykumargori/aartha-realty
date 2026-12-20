// Only Node built-ins run in the signing job. No npm install or lifecycle scripts.
const fs = require("node:fs"),
  crypto = require("node:crypto"),
  { execFileSync } = require("node:child_process");
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const json = (path) => JSON.parse(fs.readFileSync(path, "utf8"));
const baselineNotes = [
  {
    kind: "New",
    text: "AARTHA Realty edition with projects, unit inventory, leads, customers, bookings, collections, site progress and handover workflow.",
  },
  {
    kind: "New",
    text: "Reused AARTHA platform modules for procurement, site stock, expenses, vehicles, maintenance, employees, reports, access control, backups and signed desktop updates.",
  },
  {
    kind: "Improved",
    text: "Common platform code lives in the shared aartha-core package so future AARTHA editions reuse the same runtime, shell, local server, desktop shell and updater.",
  },
];
function baselineCommit() {
  if (process.env.REALTY_RELEASE_BASELINE) return process.env.REALTY_RELEASE_BASELINE;
  const roots = git("rev-list", "--max-parents=0", "HEAD").split("\n").filter(Boolean);
  if (!roots.length) throw Error("Unable to find the release baseline commit");
  return roots.at(-1);
}
function next(version, title) {
  const [a, b, c] = version.split(".").map(Number);
  if (/^(BREAKING CHANGE:|\w+(\([^)]+\))?!:)/i.test(title))
    return [a + 1, 0, 0].join(".");
  if (/^feat(\([^)]+\))?:/i.test(title)) return [a, b + 1, 0].join(".");
  return [a, b, c + 1].join(".");
}
function generate() {
  const baseline = baselineCommit();
  const baselineRelease = {
    version: "1.0.0",
    date: git("show", "-s", "--format=%cs", baseline),
    sha: baseline,
    notes: baselineNotes,
  };
  const commits = git(
    "log",
    "--first-parent",
    "--reverse",
    "--format=%H%x00%cs%x00%s%x00%b%x1e",
    baseline + "..HEAD",
  )
    .split("\x1e")
    .filter((v) => v.trim());
  if (!commits.length)
    return { version: baselineRelease.version, releases: [baselineRelease] };
  let version = baselineRelease.version;
  const releases = commits
    .map((line) => {
      const [sha, date, subject, body] = line.trim().split("\0");
      const title =
        (/^Merge pull request /.test(subject) && body?.trim().split("\n")[0]) ||
        subject;
      version = next(version, title);
      const kind = /^feat[(!:]/i.test(title)
        ? "New"
        : /^fix[(!:]/i.test(title)
          ? "Fixed"
          : "Improved";
      return {
        sha,
        date,
        version,
        notes: [
          {
            kind,
            text: title.replace(/^\w+(\([^)]+\))?!?:\s*/, "").slice(0, 240),
          },
        ],
      };
    })
    .reverse();
  releases.push(baselineRelease);
  releases.length = Math.min(30, releases.length);
  if (version.split(".").some((v) => Number(v) > 65535))
    throw Error("Version exceeds platform limits");
  return { version, releases };
}
function stamp(info) {
  const { version } = info;
  for (const file of [
    "package.json",
    ...(fs.existsSync("package-lock.json") ? ["package-lock.json"] : []),
  ]) {
    const meta = json(file);
    meta.version = version;
    if (file === "package-lock.json") meta.packages[""].version = version;
    fs.writeFileSync(file, JSON.stringify(meta, null, 2) + "\n");
  }
  fs.writeFileSync(
    "src/release.generated.json",
    JSON.stringify(info, null, 2) + "\n",
  );
}
function sign(info) {
  const assets = {};
  for (const name of [
    "AARTHA-Realty-macOS-arm64.dmg",
    "AARTHA-Realty-Windows-x64.exe",
  ]) {
    const bytes = fs.readFileSync("packages/" + name);
    assets[name] = {
      size: bytes.length,
      sha256: crypto.createHash("sha256").update(bytes).digest("hex"),
    };
  }
  const payload = JSON.stringify({ ...info, assets });
  const privateKey = crypto.createPrivateKey({
    key: Buffer.from(process.env.UPDATE_KEY, "base64"),
    type: "pkcs8",
    format: "der",
  });
  const digest = ["ed25519", "ed448"].includes(privateKey.asymmetricKeyType) ? null : "sha256";
  const signature = crypto.sign(digest, Buffer.from(payload), privateKey);
  if (
    !crypto.verify(
      digest,
      Buffer.from(payload),
      fs.readFileSync("platforms/desktop/update-public.pub"),
      signature,
    )
  )
    throw Error("Update signing key mismatch");
  fs.writeFileSync(
    "packages/update.json",
    JSON.stringify({ payload, signature: signature.toString("base64") }),
  );
  fs.writeFileSync(
    "notes.md",
    info.releases[0].notes
      .map((n) => "- **" + n.kind + "** " + n.text.replace(/[<>@]/g, ""))
      .join("\n") +
      "\n\nAARTHA Realty desktop release for macOS (Apple Silicon, ad hoc signed) and Windows x64 (unsigned). The app verifies signed update.json and installer checksums before opening the installer.\n",
  );
}
if (require.main === module) {
  const info = generate();
  if (process.argv[2] === "sign") sign(info);
  else stamp(info);
  console.log(info.version);
}
module.exports = { next, stamp, generate, baselineCommit };
