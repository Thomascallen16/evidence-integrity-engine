import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import type { CaptureManifest, PreviousProbeState, ProbeResult, SourceDefinition } from "./types";

export interface ProbeOptions {
  captureDirectory: string;
  previous?: PreviousProbeState;
  fetchImpl?: typeof fetch;
  now?: () => Date;
}
function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}
function safeId(value: string): string {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(value))
    throw new Error("Source id must contain only letters, numbers, dots, underscores, or hyphens.");
  return value;
}
function selectedHeaders(headers: Headers): Record<string, string> {
  const result: Record<string, string> = {};
  for (const name of ["content-type", "content-length", "etag", "last-modified", "date", "cache-control", "content-encoding"]) {
    const value = headers.get(name);
    if (value !== null) result[name] = value;
  }
  return result;
}
async function preserveResponse(source: SourceDefinition, response: Response, bytes: Uint8Array,
  retrievedAt: string, digest: string, captureDirectory: string): Promise<string> {
  const id = safeId(source.id);
  const stamp = retrievedAt.replace(/[:.]/g, "-");
  const directory = resolve(captureDirectory, id);
  await mkdir(directory, { recursive: true });
  const bodyName = `${stamp}-${digest}.body`;
  const manifestName = `${stamp}-${digest}.json`;
  const bodyPath = join(directory, bodyName);
  const manifestPath = join(directory, manifestName);
  // Exclusive creation prevents silently overwriting an existing capture.
  await writeFile(bodyPath, bytes, { flag: "wx" });
  const manifest: CaptureManifest = {
    schemaVersion: 1, sourceId: source.id, sourceName: source.name, requestedUrl: source.url,
    finalUrl: response.url || source.url, retrievedAt, retrievalMethod: "HTTP_GET", httpStatus: response.status,
    responseHeaders: selectedHeaders(response.headers), contentType: response.headers.get("content-type"),
    byteLength: bytes.byteLength, sha256: digest, bodyFile: relative(resolve(captureDirectory), bodyPath),
    captureRepresentation: "FETCH_RESPONSE_ENTITY_BYTES",
    note: "Captured response bytes; no interpretation or truth classification performed.",
  };
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n", { flag: "wx" });
  return manifestPath;
}

/** One conditional GET. Records transport/byte observations only; never parses or classifies content. */
export async function probeSource(source: SourceDefinition, options: ProbeOptions): Promise<ProbeResult> {
  const now = options.now ?? (() => new Date());
  const started = Date.now();
  const checkedAt = now().toISOString();
  const base = { sourceId: source.id, checkedAt };
  const headers = new Headers({ "user-agent": "EvidenceIntegrityEngine-SourceMonitor/0.1 (+read-only)" });
  if (options.previous?.etag) headers.set("if-none-match", options.previous.etag);
  if (options.previous?.lastModified) headers.set("if-modified-since", options.previous.lastModified);
  let response: Response;
  try {
    response = await (options.fetchImpl ?? fetch)(source.url, {
      method: "GET", headers, redirect: "follow", signal: AbortSignal.timeout(source.timeoutMs ?? 15000),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ...base, durationMs: Date.now() - started,
      outcome: /timeout|abort/i.test(message) ? "TIMEOUT" : "NETWORK_ERROR", changed: null, error: message };
  }
  if (response.status === 304) {
    return { ...base, durationMs: Date.now() - started, outcome: "NOT_MODIFIED", httpStatus: 304,
      finalUrl: response.url || source.url, changed: false,
      etag: response.headers.get("etag") ?? options.previous?.etag,
      lastModified: response.headers.get("last-modified") ?? options.previous?.lastModified };
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  const digest = sha256(bytes);
  const previousHash = options.previous?.sha256;
  const changed = previousHash ? digest !== previousHash : null;
  const retrievedAt = now().toISOString();
  let captureManifestPath: string | undefined;
  let captureError: string | undefined;
  try {
    captureManifestPath = await preserveResponse(source, response, bytes, retrievedAt, digest, options.captureDirectory);
  } catch (error) { captureError = error instanceof Error ? error.message : String(error); }
  const outcome = !response.ok ? "HTTP_ERROR" : changed === null ? "CONNECTED" :
    changed ? "CONTENT_CHANGED" : "CONTENT_UNCHANGED";
  return { ...base, durationMs: Date.now() - started, outcome, httpStatus: response.status,
    finalUrl: response.url || source.url, contentType: response.headers.get("content-type"),
    byteLength: bytes.byteLength, sha256: digest, previousSha256: previousHash, changed,
    etag: response.headers.get("etag") ?? undefined,
    lastModified: response.headers.get("last-modified") ?? undefined,
    captureManifestPath, error: captureError };
}
