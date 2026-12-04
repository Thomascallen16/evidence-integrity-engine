# Read-only Source Monitor

This adapter is separate from the deterministic EIE engine. It records transport and byte-level observations; it does not interpret source content.

## Scope

- Validate a versioned, provider-neutral source registry.
- Perform conditional HTTP GET requests using ETag and Last-Modified when available.
- Record connectivity outcome, HTTP status, duration, selected response headers, final URL, byte count, and SHA-256.
- Preserve each received non-304 response body as an immutable file and write a provenance manifest beside it.
- Detect byte-level content changes against a caller-supplied prior SHA-256.

## Explicit non-goals

- No AI or agent interpretation.
- No automatic FACT, AUTHORITY, CLAIM, or other epistemic classification.
- No source-authenticity or truth assessment.
- No parsing, summarization, ranking, or claim extraction.
- No write requests to monitored sources.
- No scheduler or database; callers own scheduling and durable storage.

A successful probe means only that an HTTP response was received. `designation` is descriptive registry metadata, not a trust score.

## Use

Import `getEnabledSources` and `probeSource` from `source-monitor/index.ts`. Load the JSON registry as `SourceRegistry`, then call `probeSource(source, { captureDirectory, previous })` for each enabled source. Persist each result's ETag, Last-Modified, and SHA-256 as the previous state for the next run.

`probeSource` accepts an injectable `fetchImpl` for deterministic tests. Capture files use exclusive-write semantics; existing captures are never overwritten. A 304 response has no new body to preserve and is recorded as `NOT_MODIFIED`.

## Capture layout

```text
source-captures/
  <source-id>/
    <UTC-retrieval-time>-<sha256>.body
    <UTC-retrieval-time>-<sha256>.json
```

The manifest records requested and final URL, UTC retrieval timestamp, HTTP method/status, selected response headers, content type, byte length, SHA-256, and relative body path. The body file contains the response entity bytes exposed by the runtime Fetch API, without text decoding or normalization. Fetch may transparently decompress HTTP content-encoding; these are not packet-level or raw wire bytes.

## Limitations

- Redirect response chains are not retained; the final response URL is recorded.
- TLS/network trust is delegated to the runtime HTTP client and is not an independent source-authentication check.
- A caller must persist returned validators/hash between runs to enable conditional requests and change comparisons.
- The starter registry is configuration, not a statement that any feed has been runtime-tested.
