// AARTHA Realty desktop entry. Window, workspace, IPC, security and update
// verification all come from the shared aartha-core desktop runtime.
const path = require("node:path");
const fs = require("node:fs");
const { startDesktop } = require("../../packages/aartha-core/src/desktop/main.cjs");

startDesktop({
  appName: "AARTHA Realty",
  windowTitle: "AARTHA Realty",
  appVersion: require("../../src/release.generated.json").version,
  licenseProduct: "realty",
  licenseEdition: "Realty Edition",
  htmlFile: path.join(__dirname, "../../src/index.html"),
  preloadFile: path.join(__dirname, "preload.cjs"),
  workspaceModule: path.join(__dirname, "../../local/desktop.cjs"),
  updatesModule: path.join(__dirname, "updates.cjs"),
  externalHosts: ["github.com"],
  updates: {
    releaseRepo: "https://github.com/jaykumargori/aartha-realty-releases",
    dataFile: "realty.sqlite",
    assetNames: {
      macArm: "AARTHA-Realty-macOS-arm64.dmg",
      winX64: "AARTHA-Realty-Windows-x64.exe",
    },
    tagPrefix: "realty-main-",
    publicKey: fs.readFileSync(path.join(__dirname, "update-public.pub")),
  },
});
