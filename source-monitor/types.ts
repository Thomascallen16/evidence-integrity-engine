export type SourceFormat = "RSS" | "ATOM" | "JSON" | "XML" | "HTML" | "API";
export type SourceDesignation = "PRIMARY" | "SECONDARY" | "UNKNOWN";
export interface SourceDefinition { id: string; name: string; url: string; format: SourceFormat; designation: SourceDesignation; expectedIntervalSeconds: number; timeoutMs?: number; enabled: boolean; }
export interface SourceRegistry { version: 1; sources: SourceDefinition[]; }
export interface PreviousProbeState { etag?: string; lastModified?: string; sha256?: string; }
export type ProbeOutcome = "CONNECTED" | "NOT_MODIFIED" | "CONTENT_CHANGED" | "CONTENT_UNCHANGED" | "HTTP_ERROR" | "NETWORK_ERROR" | "TIMEOUT";
export interface CaptureManifest {
  schemaVersion: 1; sourceId: string; sourceName: string; requestedUrl: string; finalUrl: string;
  retrievedAt: string; retrievalMethod: "HTTP_GET"; httpStatus: number; responseHeaders: Record<string, string>;
  contentType: string | null; byteLength: number; sha256: string; bodyFile: string;
  captureRepresentation: "FETCH_RESPONSE_ENTITY_BYTES";
  note: "Captured response bytes; no interpretation or truth classification performed.";
}
export interface ProbeResult {
  sourceId: string; checkedAt: string; durationMs: number; outcome: ProbeOutcome;
  httpStatus?: number; finalUrl?: string; contentType?: string | null; byteLength?: number;
  sha256?: string; previousSha256?: string; changed: boolean | null; etag?: string;
  lastModified?: string; captureManifestPath?: string; error?: string;
}
