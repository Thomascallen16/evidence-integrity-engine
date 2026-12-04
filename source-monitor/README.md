# Read-only Source Registry and Feed Health Probe

The registry is the control plane for source identity and acquisition metadata. This is deliberately not an agent registry.

## Source record

Each source has a stable `source_id`, publisher, authority designation, access method, canonical publisher URL, optional machine acquisition endpoint, optional discovery feed, polling interval, verification requirement, hash algorithm, last observed hash, last successful fetch, and health status.

The initial state is explicit: `last_content_hash: null`, `last_successful_fetch: null`, and `health_status: "untested"`. The CISA KEV record additionally preserves `archive_status: "unknown"` for the December 3, 2026 item until a primary-source capture can be confirmed.

## Three distinct operations

1. **Discovery:** `discovery_url` can indicate that an item may have changed. A feed entry is not the publication.
2. **Acquisition:** retrieve from `acquisition_url` or the canonical publisher page and preserve the response entity bytes with a provenance manifest.
3. **Verification:** a later independent process evaluates what the acquired evidence supports. This module does not implement verification.

No feed event is promoted into an acquired publication. No acquired publication is automatically verified. No automatic FACT classification is performed.

## Probe behavior

- Conditional GET using ETag and Last-Modified where available.
- Records HTTP status, duration, final URL, selected headers, byte count, and SHA-256.
- Preserves non-304 response entity bytes and a manifest using exclusive-write semantics.
- Compares response hashes against caller-supplied prior state or the registry's last_content_hash.
- Does not parse, summarize, rank, or interpret the response.

A successful probe means only that the endpoint responded. A content hash establishes byte identity, not truth. The starter registry is configuration only: all entries remain `untested` until an actual probe result is recorded. The CISA December 3 archive state remains `unknown`.

## Capture representation and limitations

The body file contains response entity bytes exposed by the runtime Fetch API, without text decoding or normalization. Fetch may transparently decompress HTTP content-encoding; these are not packet-level/raw wire bytes. Redirect chains are not retained; only the final URL is recorded. TLS/network trust is delegated to the runtime HTTP client.

There is no scheduler, database, agent network, paid feed service, or source-authenticity verdict in this step.
