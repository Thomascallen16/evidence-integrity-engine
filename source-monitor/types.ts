export type SourceAccessMethod = "rss" | "atom" | "json" | "xml" | "html" | "api";
export type SourceAuthority = "government_primary" | "court_primary" | "regulator_primary" | "project_primary" | "secondary" | "unknown";
export type SourceHealthStatus = "untested" | "healthy" | "degraded" | "unreachable" | "unknown";
export type ArchiveStatus = "unknown" | "captured" | "not_captured";

export interface SourceDefinition {
  source_id: string;
  publisher: string;
  authority: SourceAuthority;
  access_method: SourceAccessMethod;
  canonical_url: string;
  /** Endpoint used for machine retrieval; canonical_url remains the publisher's authoritative landing page. */
  acquisition_url?: string;
  /** Optional discovery feed. Discovery notices are not treated as acquired publications. */
  discovery_url?: string;
  poll_interval_minutes: number;
  verification_required: boolean;
  content_hash: "sha256";
  last_content_hash: string | null;
  last_successful_fetch: string | null;
  health_status: SourceHealthStatus;
  /** Explicit archive state for known follow-up items; never inferred from a feed notice. */
  archive_status?: ArchiveStatus;
  notes?: string;
  enabled: boolean;
}
export interface SourceRegistry { schema_version: 2; sources: SourceDefinition[]; }
export interface PreviousProbeState { etag?: string; lastModified?: string; sha256?: string; }
export type ProbeOutcome = "CONNECTED" | "NOT_MODIFIED" | "CONTENT_CHANGED" | "CONTENT_UNCHANGED" | "HTTP_ERROR" | "NETWORK_ERROR" | "TIMEOUT" | "CAPTURE_ERROR";
export interface CaptureManifest {
  schemaVersion: 1;
  sourceId: string;
  publisher: string;
  authority: SourceAuthority;
  canonicalUrl: string;
  requestedUrl: string;
  finalUrl: string;
  retrievedAt: string;
  retrievalMethod: "HTTP_GET";
  httpStatus: number;
  responseHeaders: Record<string, string>;
  contentType: string | null;
  byteLength: number;
  sha256: string;
  bodyFile: string;
  captureRepresentation: "FETCH_RESPONSE_ENTITY_BYTES";
  note: "Captured response bytes; no interpretation or truth classification performed.";
}
export interface ProbeResult {
  sourceId: string;
  checkedAt: string;
  durationMs: number;
  outcome: ProbeOutcome;
  httpStatus?: number;
  finalUrl?: string;
  contentType?: string | null;
  byteLength?: number;
  sha256?: string;
  previousSha256?: string;
  changed: boolean | null;
  etag?: string;
  lastModified?: string;
  captureManifestPath?: string;
  error?: string;
}
