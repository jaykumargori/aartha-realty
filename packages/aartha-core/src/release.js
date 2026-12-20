// Builds release metadata for an edition from its generated JSON.
export function loadRelease(generated, { releasesUrl, releasesLabel = "releases" }) {
  return {
    version: generated.version,
    releasesUrl,
    releasesLabel,
    releaseNotes: generated.releases.map((release) => ({
      version: release.version,
      date: new Date(release.date + "T00:00:00Z").toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
      notes: release.notes.map((note) => `${note.kind} · ${note.text}`),
    })),
  };
}
