import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { getEnabledSources, validateRegistry } from "./registry";
import { probeSource } from "./probe";
import type { SourceDefinition, SourceRegistry } from "./types";

const source: SourceDefinition = {
  source_id: "test_feed", publisher: "Test publisher", authority: "unknown", access_method: "rss",
  canonical_url: "https://example.test/canonical", acquisition_url: "https://example.test/feed.xml",
  poll_interval_minutes: 5, verification_required: true, content_hash: "sha256",
  last_content_hash: null, last_successful_fetch: null, health_status: "untested", enabled: true,
};
const directories: string[] = [];
async function captureDir(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "eie-source-monitor-")); directories.push(directory); return directory;
}
afterEach(async () => { await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true }))); });

describe("source registry", () => {
  it("rejects duplicate IDs and non-HTTPS URLs", () => {
    const registry: SourceRegistry = { schema_version: 2, sources: [source, { ...source, canonical_url: "http://example.test" }] };
    expect(validateRegistry(registry).some((error) => error.includes("Duplicate"))).toBe(true);
    expect(validateRegistry(registry).some((error) => error.includes("HTTPS"))).toBe(true);
  });
  it("returns enabled sources only", () => {
    const registry: SourceRegistry = { schema_version: 2, sources: [source, { ...source, source_id: "off", enabled: false }] };
    expect(getEnabledSources(registry).map((item) => item.source_id)).toEqual(["test_feed"]);
  });
  it("preserves the explicit untested and unknown initial state", () => {
    expect(source.health_status).toBe("untested");
    expect(source.last_successful_fetch).toBeNull();
    expect(source.last_content_hash).toBeNull();
  });
});

describe("feed health probe", () => {
  it("captures response bytes and writes a provenance manifest", async () => {
    const directory = await captureDir();
    const body = new TextEncoder().encode("<rss>hello</rss>");
    const fetchImpl: typeof fetch = async () => new Response(body, { status: 200,
      headers: { "content-type": "application/rss+xml", etag: '"v1"', "last-modified": "Wed, 01 Jan 2025 00:00:00 GMT" } });
    const result = await probeSource(source, { captureDirectory: directory, fetchImpl });
    expect(result.outcome).toBe("CONNECTED");
    expect(result.changed).toBeNull();
    expect(result.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(result.captureManifestPath).toBeTruthy();
    const manifest = JSON.parse(await readFile(result.captureManifestPath!, "utf8"));
    const captured = await readFile(join(directory, manifest.bodyFile));
    expect(new Uint8Array(captured)).toEqual(body);
    expect(manifest.canonicalUrl).toBe(source.canonical_url);
    expect(manifest.retrievalMethod).toBe("HTTP_GET");
  });
  it("probes the acquisition URL, not the canonical landing page", async () => {
    let requested = "";
    await probeSource(source, { captureDirectory: await captureDir(),
      fetchImpl: async (input) => { requested = String(input); return new Response("ok", { status: 200 }); } });
    expect(requested).toBe(source.acquisition_url);
  });
  it("detects byte-level changes without interpreting content", async () => {
    const result = await probeSource(source, { captureDirectory: await captureDir(),
      previous: { sha256: "0".repeat(64), etag: '"old"' },
      fetchImpl: async () => new Response("changed", { status: 200 }) });
    expect(result.outcome).toBe("CONTENT_CHANGED");
    expect(result.changed).toBe(true);
  });
  it("uses conditional validators and records a 304 without a new capture", async () => {
    const directory = await captureDir(); let conditionalHeader = "";
    const fetchImpl: typeof fetch = async (_input, init) => {
      conditionalHeader = new Headers(init?.headers).get("if-none-match") ?? "";
      return new Response(null, { status: 304, headers: { etag: '"v1"' } });
    };
    const result = await probeSource(source, { captureDirectory: directory,
      previous: { etag: '"v1"', sha256: "abc" }, fetchImpl });
    expect(conditionalHeader).toBe('"v1"');
    expect(result.outcome).toBe("NOT_MODIFIED");
    expect(result.changed).toBe(false);
    expect(result.captureManifestPath).toBeUndefined();
  });
  it("records transport failures as observations", async () => {
    const result = await probeSource(source, { captureDirectory: await captureDir(),
      fetchImpl: async () => { throw new Error("connection refused"); } });
    expect(result.outcome).toBe("NETWORK_ERROR");
    expect(result.changed).toBeNull();
  });
});
