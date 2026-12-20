import generated from "./release.generated.json";
import { loadRelease } from "../packages/aartha-core/src/release.js";

export const REALTY_VERSION = generated.version;
export const release = loadRelease(generated, {
  releasesUrl: "https://github.com/jaykumargori/aartha-realty-releases/releases",
  releasesLabel: "public releases",
});
