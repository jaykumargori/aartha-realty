const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");

const {
  createCloudLicenseManager,
  createLicenseStateSealer,
  DEFAULT_API_BASE,
  DEFAULT_KEY_ID,
} = require("../packages/aartha-core/local/cloud-license.cjs");

const DAY = 86400000;
const HOUR = 3600000;
const START = Date.parse("2026-12-21T00:00:00.000Z");

function makeKeys() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  const publicKeySpki = publicKey.export({ type: "spki", format: "der" }).toString("base64");
  return { privateKey, publicKeySpki };
}

function b64url(buffer) {
  return Buffer.from(buffer).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function signLease(privateKey, payload) {
  const signature = crypto.sign("sha256", Buffer.from(JSON.stringify(payload), "utf8"), {
    key: privateKey,
    dsaEncoding: "ieee-p1363",
  });
  return {
    schema: "aartha-cloud-lease",
    key_id: DEFAULT_KEY_ID,
    payload,
    signature: b64url(signature),
  };
}

function leasePayload(installationId, overrides = {}) {
  return {
    version: 1,
    lease_id: "lease-1",
    product: "realty",
    installation_id: installationId,
    client_id: "client-1",
    client_name: "Test Client",
    license_id: "license-1",
    plan_type: "demo",
    demo_days: 15,
    status: "active",
    starts_at: new Date(START).toISOString(),
    expires_at: new Date(START + 15 * DAY).toISOString(),
    issued_at: new Date(START).toISOString(),
    server_time: new Date(START).toISOString(),
    valid_until: new Date(START + 48 * HOUR).toISOString(),
    offline_grace_hours: 48,
    revision: 1,
    ...overrides,
  };
}

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

function makeManager(dir, key, nowRef, fetchImpl, extra = {}) {
  return createCloudLicenseManager({
    product: "realty",
    appVersion: "1.2.3",
    stateDir: dir,
    publicKeySpki: key.publicKeySpki,
    now: () => nowRef.value,
    fetch: fetchImpl,
    edition: "Realty Edition",
    ...extra,
  });
}

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "aartha-cloud-license-"));
}

function enrollmentResponse(key, body, overrides = {}) {
  const installationId = body.installation_id;
  const payload = leasePayload(installationId, overrides.payload || {});
  const lease = signLease(key.privateKey, payload);
  if (overrides.badSignature) lease.signature = b64url(Buffer.alloc(64, 7));
  return jsonResponse({
    device_token: "device-token-1",
    lease,
    client: { id: "client-1", name: "Test Client" },
    license: { id: "license-1", plan_type: "demo", demo_days: 15 },
    server_time: "2026-12-21T00:00:00.000Z",
  });
}

test("un-enrolled installations stay usable and expose installation info", async () => {
  const dir = tempDir();
  try {
    const key = makeKeys();
    const nowRef = { value: START };
    const manager = makeManager(dir, key, nowRef, async () => assert.fail("no network expected"));
    const status = manager.getStatus();
    assert.equal(status.enrolled, false);
    assert.equal(status.locked, false);
    assert.match(status.installation_id, /^[0-9a-f-]{36}$/);
    const info = manager.getInfo();
    assert.equal(info.product, "realty");
    assert.equal(info.enrolled, false);
    // Sync before enrollment is a safe no-op.
    const result = await manager.syncOnStartup();
    assert.equal(result.skipped, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("enroll verifies signed lease, filters metadata and persists state outside company data", async () => {
  const dir = tempDir();
  try {
    const key = makeKeys();
    const nowRef = { value: START };
    let requestBody = null;
    const manager = makeManager(
      dir,
      key,
      nowRef,
      async (url, init) => {
        assert.equal(url, `${DEFAULT_API_BASE}/enroll`);
        requestBody = JSON.parse(init.body);
        return enrollmentResponse(key, requestBody);
      },
      { metadata: { channel: "stable" } },
    );
    manager.getStatus();
    const result = await manager.enroll("AAR-1234-5678-9012", {
      local_config: {
        app_edition: "Realty Edition",
        local_license_state: "trial",
        company_name: "Secret Builders Pvt Ltd",
        customers: ["Private customer"],
        invoice_items: [{ name: "Unit A" }],
      },
    });
    assert.equal(result.ok, true, result.error);
    assert.equal(result.status.enrolled, true);
    assert.equal(result.status.locked, false);
    assert.equal(result.status.plan_type, "demo");
    assert.equal(result.status.days_remaining, 15);
    assert.match(result.status.label, /Demo license/);

    // Metadata-only payload: allowlisted scalars pass, company data never does.
    assert.equal(requestBody.product, "realty");
    assert.equal(requestBody.app_version, "1.2.3");
    assert.equal(requestBody.local_config.app_edition, "Realty Edition");
    assert.equal(requestBody.local_config.company_name, undefined);
    assert.equal(requestBody.local_config.customers, undefined);
    assert.equal(requestBody.local_config.invoice_items, undefined);
    assert.equal(requestBody.metadata.channel, "stable");
    assert.equal(JSON.stringify(requestBody).includes("Secret Builders"), false);

    const stateFile = path.join(dir, "aartha-cloud-license.json");
    const state = JSON.parse(fs.readFileSync(stateFile, "utf8"));
    assert.equal(state.device_token, "device-token-1");
    assert.equal(state.local_config.company_name, undefined);
    assert.equal(fs.statSync(stateFile).mode & 0o777, 0o600);

    // Invalid activation codes never hit the network.
    const bad = await manager.enroll("short");
    assert.equal(bad.ok, false);
    assert.match(bad.error, /valid activation code/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("offline grace expiry locks until a sync refreshes the lease, then demo expiry locks", async () => {
  const dir = tempDir();
  try {
    const key = makeKeys();
    const nowRef = { value: START };
    let syncResponse = null;
    let syncCalls = 0;
    const manager = makeManager(dir, key, nowRef, async (url, init) => {
      if (url.endsWith("/enroll")) return enrollmentResponse(key, JSON.parse(init.body));
      assert.ok(url.endsWith("/sync"));
      syncCalls += 1;
      return jsonResponse(syncResponse);
    });
    manager.getStatus();
    assert.equal((await manager.enroll("AAR-1234-5678-9012")).ok, true);

    // 49 hours later: past 48h offline grace but before 15-day expiry.
    nowRef.value += 49 * HOUR;
    let status = manager.getStatus();
    assert.equal(status.locked, true);
    assert.equal(status.state, "offline-expired");
    assert.equal(status.enrolled, true);

    const installationId = status.installation_id;
    syncResponse = {
      lease: signLease(
        key.privateKey,
        leasePayload(installationId, {
          issued_at: new Date(nowRef.value).toISOString(),
          server_time: new Date(nowRef.value).toISOString(),
          valid_until: new Date(nowRef.value + 48 * HOUR).toISOString(),
          revision: 2,
        }),
      ),
      server_time: new Date(nowRef.value).toISOString(),
    };
    const synced = await manager.sync("manual");
    assert.equal(synced.ok, true, synced.error);
    assert.equal(synced.status.locked, false);
    assert.equal(synced.status.state, "active");
    assert.equal(syncCalls, 1);

    // Demo expiry locks even before the refreshed offline grace ends.
    nowRef.value += 15 * DAY;
    status = manager.getStatus();
    assert.equal(status.locked, true);
    assert.equal(status.state, "expired");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("clock rollback locks and stays flagged until re-activation", async () => {
  const dir = tempDir();
  try {
    const key = makeKeys();
    const nowRef = { value: START };
    const manager = makeManager(dir, key, nowRef, async (url, init) => {
      return enrollmentResponse(key, JSON.parse(init.body));
    });
    manager.getStatus();
    assert.equal((await manager.enroll("AAR-1234-5678-9012")).ok, true);

    // Roll the clock back 10 minutes past the server anchor.
    nowRef.value = START - 10 * 60 * 1000;
    let status = manager.getStatus();
    assert.equal(status.locked, true);
    assert.equal(status.state, "clock_tampered");

    // Restoring the clock leaves the flag until the server clears it on re-enroll.
    nowRef.value = START;
    status = manager.getStatus();
    assert.equal(status.locked, true);
    assert.equal(status.state, "clock_tampered");

    // Re-enrolling clears the flag and restores the verified lease.
    const again = await manager.enroll("AAR-9999-8888-7777");
    assert.equal(again.ok, true);
    assert.equal(again.status.locked, false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("revoked leases, tampered signatures and server rejections lock the installation", async () => {
  const revokedDir = tempDir();
  const tamperedDir = tempDir();
  const deniedDir = tempDir();
  try {
    const nowRef = { value: START };

    // Revoked lease locks immediately after enrollment.
    const keyRevoked = makeKeys();
    const revoked = makeManager(revokedDir, keyRevoked, nowRef, async (url, init) => {
      return enrollmentResponse(keyRevoked, JSON.parse(init.body), { payload: { status: "revoked" } });
    });
    revoked.getStatus();
    const revokedResult = await revoked.enroll("AAR-1234-5678-9012");
    assert.equal(revokedResult.ok, true);
    assert.equal(revokedResult.status.locked, true);
    assert.equal(revokedResult.status.state, "revoked");

    // Tampered lease signature locks as invalid.
    const keyTampered = makeKeys();
    const tampered = makeManager(tamperedDir, keyTampered, nowRef, async (url, init) => {
      return enrollmentResponse(keyTampered, JSON.parse(init.body), { badSignature: true });
    });
    tampered.getStatus();
    const tamperedResult = await tampered.enroll("AAR-1234-5678-9012");
    assert.equal(tamperedResult.ok, true);
    assert.equal(tamperedResult.status.locked, true);
    assert.equal(tamperedResult.status.state, "invalid");

    // Server 401 on sync marks access revoked.
    const keyDenied = makeKeys();
    const denied = makeManager(deniedDir, keyDenied, nowRef, async (url, init) => {
      if (url.endsWith("/enroll")) return enrollmentResponse(keyDenied, JSON.parse(init.body));
      return jsonResponse({ error: "Installation revoked" }, 401);
    });
    denied.getStatus();
    assert.equal((await denied.enroll("AAR-1234-5678-9012")).ok, true);
    const deniedSync = await denied.sync("manual");
    assert.equal(deniedSync.ok, false);
    assert.equal(deniedSync.status.locked, true);
    assert.equal(deniedSync.status.state, "revoked");
  } finally {
    for (const dir of [revokedDir, tamperedDir, deniedDir]) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

test("sealer encrypts local state (safeStorage or local AES-GCM fallback)", () => {
  const dir = tempDir();
  try {
    const local = createLicenseStateSealer({ markerDir: dir, product: "realty" });
    const sealed = local.seal('{"hello":"secret-company"}');
    assert.equal(sealed.includes("secret-company"), false);
    assert.equal(local.unseal(sealed), '{"hello":"secret-company"}');
    assert.equal(fs.statSync(path.join(dir, "realty.key")).mode & 0o777, 0o600);

    const mockStorage = {
      isEncryptionAvailable: () => true,
      getSelectedStorageBackend: () => "keychain",
      encryptString: (text) => Buffer.from("mock:" + Buffer.from(text, "utf8").toString("base64")),
      decryptString: (buf) => Buffer.from(buf.toString("utf8").slice(5), "base64").toString("utf8"),
    };
    const osSealer = createLicenseStateSealer({ safeStorage: mockStorage, markerDir: dir, product: "realty" });
    const osSealed = osSealer.seal('{"hello":"keychain-secret"}');
    assert.equal(osSealed.includes("keychain-secret"), false);
    assert.equal(osSealer.unseal(osSealed), '{"hello":"keychain-secret"}');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("hardened state seals secrets and locks on tamper, deletion, marker loss and rollback", async () => {
  const stateDir = tempDir();
  const markerDir = tempDir();
  const snapshotDirs = [];
  try {
    const key = makeKeys();
    const nowRef = { value: START };
    let installationId = null;
    const sealer = createLicenseStateSealer({ markerDir, product: "realty" });
    const fetchImpl = async (url, init) => {
      const body = JSON.parse(init.body);
      if (url.endsWith("/enroll")) {
        installationId = body.installation_id;
        return enrollmentResponse(key, body);
      }
      const nowIso = new Date(nowRef.value).toISOString();
      return jsonResponse({
        lease: signLease(
          key.privateKey,
          leasePayload(installationId, {
            issued_at: nowIso,
            server_time: nowIso,
            valid_until: new Date(nowRef.value + 48 * HOUR).toISOString(),
            revision: 2,
          }),
        ),
        server_time: nowIso,
      });
    };
    const makeHardened = (dir, md) =>
      makeManager(dir, key, nowRef, fetchImpl, {
        sealer,
        markerDir: md,
      });

    const manager = makeHardened(stateDir, markerDir);
    // Fresh un-enrolled install stays un-enrolled and does not create a marker.
    const fresh = manager.getStatus();
    assert.equal(fresh.enrolled, false);
    assert.equal(fresh.locked, false);
    assert.equal(fs.existsSync(path.join(markerDir, "aartha-cloud-license-realty.marker")), false);

    const enrolled = await manager.enroll("AAR-1234-5678-9012", {
      local_config: { app_edition: "Realty Edition", company_name: "Secret Company" },
    });
    assert.equal(enrolled.ok, true, enrolled.error);
    assert.equal(enrolled.status.locked, false);

    const stateFile = path.join(stateDir, "aartha-cloud-license.json");
    const markerFile = path.join(markerDir, "aartha-cloud-license-realty.marker");
    const sealedStateText = fs.readFileSync(stateFile, "utf8");
    assert.match(sealedStateText, /aartha-cloud-license-sealed/);
    assert.equal(sealedStateText.includes("device-token-1"), false);
    assert.equal(sealedStateText.includes('"lease"'), false);
    assert.equal(sealedStateText.includes("Secret Company"), false);
    assert.equal(fs.existsSync(markerFile), true);
    assert.equal(fs.readFileSync(markerFile, "utf8").includes(installationId), false);
    assert.equal(fs.statSync(stateFile).mode & 0o777, 0o600);
    assert.equal(fs.statSync(markerFile).mode & 0o777, 0o600);

    function snapshot(tag) {
      const sd = tempDir(tag + "-state");
      const md = tempDir(tag + "-marker");
      fs.copyFileSync(stateFile, path.join(sd, "aartha-cloud-license.json"));
      fs.copyFileSync(markerFile, path.join(md, "aartha-cloud-license-realty.marker"));
      snapshotDirs.push(sd, md);
      return { stateDir: sd, markerDir: md };
    }

    // Editing the sealed state invalidates it.
    {
      const snap = snapshot("tamper");
      const file = path.join(snap.stateDir, "aartha-cloud-license.json");
      const raw = JSON.parse(fs.readFileSync(file, "utf8"));
      raw.data = raw.data.slice(0, -4) + "AAAA";
      fs.writeFileSync(file, JSON.stringify(raw));
      const status = makeHardened(snap.stateDir, snap.markerDir).getStatus();
      assert.equal(status.locked, true);
      assert.equal(status.state, "invalid");
    }

    // Deleting the state file does not fall back to an unlicensed client.
    {
      const snap = snapshot("delete-state");
      fs.rmSync(path.join(snap.stateDir, "aartha-cloud-license.json"));
      const status = makeHardened(snap.stateDir, snap.markerDir).getStatus();
      assert.equal(status.enrolled, true);
      assert.equal(status.locked, true);
      assert.equal(status.state, "invalid");
      assert.match(status.label, /missing/i);
      // Re-activation with a valid code recovers the installation.
      const recovered = await makeHardened(snap.stateDir, snap.markerDir).enroll("AAR-9999-8888-7777");
      assert.equal(recovered.ok, true, recovered.error);
      assert.equal(recovered.status.locked, false);
      assert.equal(recovered.status.installation_id, installationId);
    }

    // Deleting only the guard marker locks the install.
    {
      const snap = snapshot("delete-marker");
      fs.rmSync(path.join(snap.markerDir, "aartha-cloud-license-realty.marker"));
      const status = makeHardened(snap.stateDir, snap.markerDir).getStatus();
      assert.equal(status.locked, true);
      assert.equal(status.state, "invalid");
      assert.match(status.label, /guard/i);
    }

    // Restoring an older sealed state snapshot while the newer marker remains is rollback tampering.
    {
      const oldState = fs.readFileSync(stateFile);
      nowRef.value += HOUR;
      const synced = await manager.sync("manual");
      assert.equal(synced.ok, true, synced.error);
      const newerMarker = fs.readFileSync(markerFile);
      const snap = snapshot("rollback");
      fs.writeFileSync(path.join(snap.stateDir, "aartha-cloud-license.json"), oldState);
      fs.writeFileSync(path.join(snap.markerDir, "aartha-cloud-license-realty.marker"), newerMarker);
      const status = makeHardened(snap.stateDir, snap.markerDir).getStatus();
      assert.equal(status.locked, true);
      assert.equal(status.state, "invalid");
      assert.match(status.label, /rollback/i);
    }

    // Plaintext fake state is rejected in hardened mode.
    {
      const snap = snapshot("plaintext");
      const fake = fs.readFileSync(stateFile, "utf8");
      assert.equal(fake.includes("aartha-cloud-license-sealed"), true);
      fs.writeFileSync(
        path.join(snap.stateDir, "aartha-cloud-license.json"),
        JSON.stringify({ schema: "aartha-cloud-license-state", version: 1, installation_id: installationId, device_token: "fake", lease: null }),
      );
      const status = makeHardened(snap.stateDir, snap.markerDir).getStatus();
      assert.equal(status.locked, true);
      assert.equal(status.state, "invalid");
    }
  } finally {
    fs.rmSync(stateDir, { recursive: true, force: true });
    fs.rmSync(markerDir, { recursive: true, force: true });
    for (const dir of snapshotDirs) fs.rmSync(dir, { recursive: true, force: true });
  }
});
