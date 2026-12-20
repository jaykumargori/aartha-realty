const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const { version } = require("../package.json");
const app = "dist/mac-arm64/AARTHA Realty.app",
  output = `dist/AARTHA-Realty-${version}-arm64.dmg`,
  stage = fs.mkdtempSync("dist/realty-image-");
try {
  execFileSync("codesign", ["--force", "--deep", "--sign", "-", app]);
  execFileSync("codesign", ["--verify", "--deep", "--strict", app]);
  execFileSync("ditto", [app, stage + "/AARTHA Realty.app"]);
  fs.symlinkSync("/Applications", stage + "/Applications");
  execFileSync(
    "hdiutil",
    [
      "create",
      "-ov",
      "-volname",
      "AARTHA Realty",
      "-srcfolder",
      stage,
      "-format",
      "UDZO",
      output,
    ],
    { stdio: "inherit" },
  );
  execFileSync("hdiutil", ["verify", output], { stdio: "inherit" });
} finally {
  fs.rmSync(stage, { recursive: true });
}
