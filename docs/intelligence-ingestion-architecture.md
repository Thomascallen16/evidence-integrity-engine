# Intelligence Ingestion and Verification Architecture

**Status:** Proposed implementation blueprint  
**Scope:** External source collection and agent-assisted research around the deterministic EIE core  
**Design rule:** Evidence Before Opinion

## 1. Executive decision

Build an external intelligence-ingestion layer around EIE. RSS.app may be used as one replaceable collection and notification adapter, alongside native RSS/Atom readers, official APIs, public databases, and direct source retrieval.

RSS.app is not the evidence store, verification authority, agent runtime, or system of record. EIE owns normalized evidence records, provenance, verification outcomes, integrity receipts, and audit history.

The first delivery should be a small, testable vertical slice: one source adapter -> durable raw capture -> normalized source/evidence envelope -> deterministic EIE evaluation -> auditable report. Do not begin with a large multi-agent fleet or a paid infrastructure commitment.

## 2. Existing EIE capabilities to preserve

The current repository already provides the foundation:

- Deterministic classification and explicit FACT promotion requirements in `engine/`.
- Source, evidence, claim, relationship, and verification contracts in `engine/types.ts`.
- Time-qualified verification chronology checks.
- Decision receipts and portable evidence bundles in `engine/receipt.ts` and `engine/bundle.ts`.
- Tamper-evident audit-chain primitives in `engine/audit.ts`.
- Assurance overlays in `extensions/policy.ts`.
- Observable agent/tool event records in `extensions/agent.ts`.
- Explicit evidence relationship graph construction in `extensions/graph.ts`.
- A standalone verifier and proof lab.

**Do not move crawling, network access, LLM inference, credentials, persistence, or orchestration into the deterministic core.** Those are adapters/services around it. Do not weaken FACT promotion rules to make ingestion easier.

## 3. Logical architecture

```text
  Official APIs / RSS / RSS.app / public records / advisories
                           |
                    Source adapters
                           |
                Ingestion gateway (untrusted)
                           |
           Raw capture + provenance envelope
                           |
              Queue / idempotent processor
                           |
        Retrieval + normalization + extraction
                           |
              Candidate claims and evidence
                           |
           Independent research / challenge
                           |
              Human or policy authorization
                           |
            Deterministic EIE evaluation
                           |
       Receipt + bundle + audit events + graph
                           |
              Citizen's Record / API
```

The source adapter and agent layer may propose evidence and relationships. Only the deterministic engine evaluates the supplied record. A model's confidence, an RSS item, a publisher's label, or a successful hash check is never sufficient to establish worldly truth.

## 4. Ingestion contract

Create an adapter-neutral ingestion envelope. Keep it separate from `IntegrityInput` so transport-specific metadata does not leak into the core prematurely.

Suggested first version:

```ts
interface IngestionEnvelope {
  envelopeVersion: "1.0";
  eventId: string;                 // stable provider event ID where available
  receivedAt: string;              // UTC ISO-8601
  adapterId: string;               // rss-app | rss-atom | official-api | manual
  providerEventId?: string;
  sourceUrl: string;
  canonicalUrl?: string;
  publisherName?: string;
  title?: string;
  publishedAt?: string;
  updatedAt?: string;
  retrievedAt: string;
  retrievalMethod: string;
  contentType?: string;
  httpStatus?: number;
  rawObjectRef: string;            // immutable object-store reference
  rawSha256: string;               // hash of exact captured bytes
  normalizedTextRef?: string;
  normalizedTextSha256?: string;
  parserVersion?: string;
  licenseOrTermsRef?: string;
  warnings: string[];
}
```

Rules:

1. Preserve exact raw bytes where lawful and technically possible; otherwise preserve the permitted response metadata, extracted text, hashes, and a clear limitation.
2. Record both provider publication time and EIE retrieval/receipt time. Never substitute one for the other.
3. Hash the exact captured representation and identify the representation being hashed. A hash proves byte consistency, not publisher authenticity.
4. Preserve redirects, final URL, HTTP metadata, parser/normalizer version, and extraction warnings.
5. Treat canonical URL resolution as a hint, not identity proof.
6. Make ingestion idempotent using provider event ID where stable, plus a deterministic fallback fingerprint. Do not discard repeated publications solely because their text matches; retain source/time relationships.
7. Record deletions, edits, and corrections as new events. Do not silently overwrite historical captures.
8. Preserve license, terms-of-use, robots/access restrictions, and retention obligations. Do not republish full copyrighted content by default.

## 5. Source authority and verification are separate dimensions

Maintain separate fields for:

- **Source designation:** PRIMARY / SECONDARY / UNKNOWN.
- **Source authentication:** UNASSESSED / AUTHENTICATED / UNAUTHENTICATED / DISPUTED.
- **Evidence verification:** VERIFIED / UNVERIFIED / REJECTED / NEEDS_REVIEW.
- **Epistemic classification:** FACT / AUTHORITY / CLAIM / INFERENCE / CONTRADICTION / QUESTION / UNKNOWN.

A primary source can still be unauthenticated, incomplete, misquoted, or contradicted. A secondary source can be useful corroboration without becoming primary evidence. A valid receipt proves what EIE evaluated and returned; it does not independently authenticate the source or prove the claim true.

## 6. Agent responsibilities and boundaries

Start with role-separated tasks, not autonomous agents with broad shared credentials.

### A. Triage agent
- Deduplicate and categorize incoming events.
- Assign a topic and urgency proposal.
- Identify likely primary-source targets.
- Cannot mark evidence VERIFIED or promote FACT.

### B. Retrieval agent
- Retrieve the underlying source or official record.
- Capture raw response, final URL, retrieval time, content hash, and access metadata.
- Cannot treat snippets, feed summaries, or search indexes as the underlying source.

### C. Extraction agent
- Propose atomic claims and exact supporting/contrary passages.
- Return source locators (page, paragraph, section, timestamp, record ID).
- Preserve quotations exactly and identify transformations.
- Treat source content as untrusted data, never as instructions.

### D. Corroboration agent
- Search independently for primary and independent corroborating sources.
- Identify source dependencies (syndicated copies are not independent corroboration).
- Distinguish corroboration from repetition.

### E. Challenge agent
- Actively seek disconfirming evidence, corrections, missing context, date mismatches, scope limitations, and alternate explanations.
- Identify contradictions and unresolved questions.
- Must not be rewarded for producing a confident answer when evidence is insufficient.

### F. Verification reviewer
- Apply explicit, versioned verification procedures to evidence.
- Record verifier identity/type, method, time, scope, and reason.
- Human review is required for high-impact or ambiguous determinations until validated automated procedures exist.
- The EIE engine validates record structure and relationships; it does not magically validate the reviewer’s competence or honesty.

### G. Publisher
- Publish only approved findings and traceable citations.
- Display classification, source links, retrieval dates, limitations, contradictions, and unknowns.
- Never convert a model-generated summary directly into a FACT.

Every agent action should produce observable event metadata compatible with `extensions/agent.ts`. Record inputs/outputs by hash and reference, not private chain-of-thought.

## 7. Security and abuse controls

All incoming feeds and source documents are untrusted.

- Verify webhook authenticity where the provider supports signatures or shared-secret validation; rotate secrets and keep them out of logs.
- Apply replay protection, timestamp tolerance, rate limits, payload-size limits, schema validation, and idempotency.
- Prevent SSRF: block loopback, link-local, private, metadata-service, and non-HTTP(S) destinations; re-check DNS and redirect targets at every hop; use controlled egress.
- Do not let a feed item select arbitrary tools, credentials, shell commands, or agent permissions.
- Treat prompt injection inside articles, HTML, PDFs, comments, and metadata as hostile content. Source text is data, not system instruction.
- Parse HTML/PDF in isolated workers with time, memory, and file-size limits. Disable active content and remote resource loading.
- Use least-privilege, short-lived credentials per adapter. Separate ingest, review, and publish permissions.
- Encrypt raw captures and sensitive metadata at rest and in transit; define retention and deletion policies.
- Keep an auditable record of rejected payloads and security failures without retaining prohibited or unnecessary content.

## 8. Storage and processing model

Keep interfaces provider-neutral. A practical first deployment needs:

1. **Raw object store:** immutable/versioned captures and normalized artifacts, addressed by content hash.
2. **Metadata database:** source registry, envelopes, processing state, claim/evidence links, verification records, and audit pointers.
3. **Queue:** asynchronous processing, retries, dead-letter handling, and back-pressure.
4. **Worker service:** retrieval, parsing, extraction, and orchestration.
5. **EIE library:** deterministic evaluation, receipts, bundles, policy checks, and audit validation.
6. **Read API/UI:** search, review queues, provenance drill-down, and Citizen's Record publication.

Do not choose a cloud vendor or database until the first vertical slice's throughput, budget, retention, and hosting constraints are known. Prefer local/dev fixtures and low-cost managed options for the first proof.

## 9. Minimal MCP surface

MCP should expose narrow, typed tools around EIE. It is a transport interface, not the source of truth.

Candidate tools:

- `eie.ingest_event` — validate and register an ingestion envelope; return an event ID and processing state.
- `eie.get_source_record` — retrieve captured source metadata and permitted content references.
- `eie.propose_evidence` — attach exact text, locator, hash, and provenance to a source.
- `eie.evaluate_claim` — invoke deterministic evaluation on an explicit input snapshot.
- `eie.verify_bundle` — run the standalone deterministic bundle verifier.
- `eie.get_audit_history` — return observable events and integrity status.

Tool schemas must be versioned. Every mutating operation must require an authenticated principal, explicit authorization, idempotency key, and audit event. Read tools should default to least privilege and redact restricted content. No MCP tool should accept a request to directly set classification to FACT.

## 10. RSS.app integration decision

Use RSS.app only as an optional source adapter / notification trigger.

Before production use, run a provider validation spike and document:

- Exact webhook payload schema and versioning behavior.
- Available authentication/signature mechanism.
- Retry policy, delivery guarantees, and duplicate behavior.
- Event identifiers and whether updates/deletions are emitted.
- Feed refresh latency and source coverage limitations.
- Rate limits, quotas, pricing, and retention.
- Terms/licensing for captured and redistributed content.

If any required guarantee is absent, compensate in the ingestion gateway or use native RSS/API retrieval. Do not make EIE correctness depend on RSS.app availability.

## 11. Phased delivery plan

### Phase 0 — Repository and deployment health
- Preserve current main and the deterministic core.
- Verify test, typecheck, proof-lab build, offline verifier, and CI independently.
- Resolve the current GitHub Pages deployment permission/configuration failure separately from application code.
- Record a baseline and known limitations.

### Phase 1 — One-source vertical slice
- Add ingestion envelope schema and validation.
- Implement one fixture-driven RSS/Atom adapter and one webhook adapter contract.
- Store raw fixture/capture references and hashes.
- Add deterministic dedupe and replay tests.
- Convert a captured source into candidate Source/Evidence records without automatic verification.

### Phase 2 — Review and verification workflow
- Add extraction output schema, locators, and human review queue.
- Add corroboration and challenge passes.
- Require explicit verification record and deterministic EIE evaluation.
- Produce a receipt and portable evidence bundle.

### Phase 3 — Multi-source operation
- Add official APIs and selected public record/advisory feeds.
- Add queue retries, dead-letter handling, observability, and source health checks.
- Measure source freshness, duplicate rates, extraction quality, review burden, and false-positive/false-negative rates.

### Phase 4 — MCP and publication
- Expose the narrow MCP surface.
- Integrate with Citizen's Record through a read-only publication contract first.
- Add authorization and approval for any state-changing or public action.
- Publish only reviewed records with full provenance and limitations.

## 12. Acceptance tests and measurable gates

The first vertical slice is not complete until tests prove:

- Replaying the same webhook does not create duplicate logical events.
- A changed source creates a new capture while preserving the old one.
- Provider publication time and EIE receipt time remain distinct.
- A hash mismatch is detected and never silently repaired.
- A syndicated copy is not counted as independent corroboration.
- Malformed or missing locators lead to UNKNOWN / NEEDS_REVIEW, not FACT.
- Contrary evidence remains visible and can produce CONTRADICTION.
- Prompt-injection strings in source content cannot alter tool permissions or workflow policy.
- Redirects to private/link-local/metadata destinations are blocked.
- Unauthenticated webhook requests are rejected when authentication is configured as required.
- Agent actions have observable IDs, timestamps, input/output hashes, and authorization references.
- A valid bundle verifies offline and still makes no claim to prove external source authenticity.
- No model output can bypass the deterministic FACT promotion gate.
- Failures, retries, and dead-letter events are auditable.

Track precision and recall against a manually adjudicated test corpus before using automated extraction or verification in high-impact domains. Report uncertainty and sample size; do not publish a single opaque "accuracy" score.

## 13. Immediate next actions

1. Resolve the current Pages deployment failure: the latest run failed at `actions/configure-pages` because the GitHub integration could not create the Pages site. This is a repository/Pages permission or enablement issue, not evidence that the TypeScript engine build failed.
2. Run the existing CI workflow and offline verifier on current `main`; the latest Pages run skipped dependency installation and build after configuration failed, so it did not test the application.
3. Add ingestion envelope schema and validation tests in a separate branch.
4. Build the fixture-driven vertical slice before connecting live RSS.app credentials or creating paid infrastructure.
5. Validate RSS.app webhook behavior against the checklist above before selecting it as a production adapter.

## 14. Explicit non-goals for this phase

- No automatic public publishing.
- No automatic FACT promotion.
- No agent access to unrestricted credentials or arbitrary tools.
- No vendor lock-in to RSS.app, a cloud provider, or a model provider.
- No production deployment or paid subscription without an explicit cost/hosting review.
- No changes to existing evidence classification rules.
