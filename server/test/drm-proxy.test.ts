import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// db.ts opens SQLite in DATA_DIR at import time, so point it at a throwaway dir first.
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "jtv-drm-test-"));

function withMockFetch(
  handler: (url: string, init?: RequestInit) => Response | Promise<Response>
) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    return handler(url, init);
  }) as typeof fetch;
  return {
    calls,
    restore: () => {
      globalThis.fetch = realFetch;
    },
  };
}

test("proxyConfiguredDrmLicense: rejects when DRM_LICENSE_URL is not configured", async () => {
  const { config } = await import("../src/config");
  const { proxyConfiguredDrmLicense } = await import("../src/proxy/streamProxy");
  const prev = { ...config.drm };
  try {
    config.drm.licenseUrl = "";
    await assert.rejects(
      proxyConfiguredDrmLicense(Buffer.from("challenge")),
      /DRM_LICENSE_URL/
    );
  } finally {
    Object.assign(config.drm, prev);
  }
});

test("proxyConfiguredDrmLicense: rejects private/loopback license URLs", async () => {
  const { config } = await import("../src/config");
  const { proxyConfiguredDrmLicense } = await import("../src/proxy/streamProxy");
  const prev = { ...config.drm };
  const f = withMockFetch(() => new Response("nope"));
  try {
    for (const bad of ["http://127.0.0.1:8080/license", "http://localhost/license", "https://169.254.169.254/latest"]) {
      config.drm.licenseUrl = bad;
      await assert.rejects(
        proxyConfiguredDrmLicense(Buffer.from("challenge")),
        /private, loopback, or link-local/
      );
    }
    assert.equal(f.calls.length, 0);
  } finally {
    f.restore();
    Object.assign(config.drm, prev);
  }
});

test("proxyConfiguredDrmLicense: rejects invalid auth header names", async () => {
  const { config } = await import("../src/config");
  const { proxyConfiguredDrmLicense } = await import("../src/proxy/streamProxy");
  const prev = { ...config.drm };
  const f = withMockFetch(() => new Response("nope"));
  try {
    config.drm.licenseUrl = "https://drm.example.com/widevine";
    config.drm.authHeader = "Bad Header\r\nX-Injected";
    config.drm.authToken = "Bearer short-lived";
    await assert.rejects(
      proxyConfiguredDrmLicense(Buffer.from("challenge")),
      /Invalid DRM_LICENSE_AUTH_HEADER/
    );
    assert.equal(f.calls.length, 0);
  } finally {
    f.restore();
    Object.assign(config.drm, prev);
  }
});

test("proxyConfiguredDrmLicense: forwards challenge with configured auth header and returns license bytes", async () => {
  const { config } = await import("../src/config");
  const { proxyConfiguredDrmLicense } = await import("../src/proxy/streamProxy");
  const prev = { ...config.drm };
  const licenseBytes = Buffer.from([0xde, 0xad, 0xbe, 0xef]);
  const f = withMockFetch(() => new Response(licenseBytes, { status: 200 }));
  try {
    config.drm.licenseUrl = "https://drm.example.com/license";
    config.drm.authHeader = "X-Drm-Auth";
    config.drm.authToken = "tok-123";
    const out = await proxyConfiguredDrmLicense(Buffer.from("req-bytes"));
    assert.deepEqual(out, licenseBytes);
    assert.equal(f.calls.length, 1);
    assert.equal(f.calls[0].url, "https://drm.example.com/license");
    assert.equal(f.calls[0].init?.method, "POST");
    assert.equal(f.calls[0].init?.redirect, "manual");
    const headers = f.calls[0].init?.headers as Record<string, string>;
    assert.equal(headers["Content-Type"], "application/octet-stream");
    assert.equal(headers["X-Drm-Auth"], "tok-123");
  } finally {
    f.restore();
    Object.assign(config.drm, prev);
  }
});

test("proxyConfiguredDrmLicense: blocks cross-origin redirects and allows same-origin redirects", async () => {
  const { config } = await import("../src/config");
  const { proxyConfiguredDrmLicense } = await import("../src/proxy/streamProxy");
  const prev = { ...config.drm };
  try {
    config.drm.licenseUrl = "https://drm.example.com/license";
    config.drm.authHeader = "Authorization";
    config.drm.authToken = "Bearer secret";

    const cross = withMockFetch((url) =>
      url === "https://drm.example.com/license"
        ? new Response(null, { status: 302, headers: { location: "https://other.example.net/steal" } })
        : new Response("leaked", { status: 200 })
    );
    try {
      await assert.rejects(
        proxyConfiguredDrmLicense(Buffer.from("challenge")),
        /different origin/
      );
      assert.equal(cross.calls.length, 1);
    } finally {
      cross.restore();
    }

    const same = withMockFetch((url) =>
      url === "https://drm.example.com/license"
        ? new Response(null, { status: 307, headers: { location: "/v2/license" } })
        : new Response(Buffer.from("ok-lic"), { status: 200 })
    );
    try {
      const out = await proxyConfiguredDrmLicense(Buffer.from("challenge"));
      assert.equal(out.toString("utf8"), "ok-lic");
      assert.equal(same.calls.length, 2);
      assert.equal(same.calls[1].url, "https://drm.example.com/v2/license");
    } finally {
      same.restore();
    }
  } finally {
    Object.assign(config.drm, prev);
  }
});
