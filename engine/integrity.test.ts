import { describe, expect, it } from "vitest";
import { evaluateIntegrity } from "./integrity";

const source = { id: "s1", title: "Primary record", designation: "PRIMARY" as const, locator: "https://example.test/record" };
const evidence = { id: "e1", sourceId: "s1", exactText: "Exact preserved source text." };
const base = { question: "Did the record support the claim?", claim: { id: "c1", text: "The record supports the claim." }, sources: [source], evidence: [evidence] };
const supporting = [{ evidenceId: "e1", relationship: "SUPPORTING" as const }];
const contrary = [{ evidenceId: "e1", relationship: "CONTRARY" as const }];
const verifiedEvidence = [{ id: "v1", targetId: "e1", status: "VERIFIED" as const, verifier: "tester", method: "Primary-source comparison", verifiedAt: "2026-09-10T12:00:00Z" }];

describe("evaluateIntegrity — epistemic safety", () => {
  it("never promotes a source-only claim to FACT", () => { const r = evaluateIntegrity({ ...base, evidence: [] }); expect(r.classification).not.toBe("FACT"); expect(r.supportsClaim).toBe(false); expect(r.missingEvidence.length).toBeGreaterThan(0); });
  it("requires explicit SUPPORTING before FACT", () => { const r = evaluateIntegrity({ ...base, verificationRecords: verifiedEvidence }); expect(r.classification).toBe("CLAIM"); expect(r.supportsClaim).toBe(false); });
  it("requires provenance and explicit verification before FACT", () => { const r = evaluateIntegrity({ ...base, evidenceLinks: supporting }); expect(r.classification).toBe("CLAIM"); expect(r.supportsClaim).toBe(false); expect(r.reasons.some((reason) => reason.includes("FACT requires a source locator"))).toBe(true); });
  it("classifies source-anchored supporting evidence as FACT only after evidence verification", () => { const r = evaluateIntegrity({ ...base, evidenceLinks: supporting, verificationRecords: verifiedEvidence }); expect(r.classification).toBe("FACT"); expect(r.supportingEvidenceIds).toEqual(["e1"]); expect(r.supportsClaim).toBe(true); });
  it("classifies support plus contrary evidence as CONTRADICTION", () => { const r = evaluateIntegrity({ ...base, evidence: [...base.evidence, { id: "e2", sourceId: "s1", exactText: "Contrary preserved source text." }], evidenceLinks: [...supporting, { evidenceId: "e2", relationship: "CONTRARY" }], verificationRecords: verifiedEvidence }); expect(r.classification).toBe("CONTRADICTION"); expect(r.contraryEvidenceIds).toEqual(["e2"]); });
  it("does not promote contrary-only evidence", () => { const r = evaluateIntegrity({ ...base, evidenceLinks: contrary, verificationRecords: verifiedEvidence }); expect(r.classification).toBe("CLAIM"); expect(r.supportsClaim).toBe(false); });
  it("returns UNKNOWN when question is missing", () => { expect(evaluateIntegrity({ ...base, question: "", evidenceLinks: supporting, verificationRecords: verifiedEvidence }).classification).toBe("UNKNOWN"); });
  it("returns UNKNOWN when claim is missing", () => { expect(evaluateIntegrity({ ...base, claim: { id: "", text: "" }, evidenceLinks: supporting, verificationRecords: verifiedEvidence }).classification).toBe("UNKNOWN"); });
  it("rejects evidence pointing to an unknown source", () => { expect(evaluateIntegrity({ ...base, evidence: [{ id: "e9", sourceId: "missing-source", exactText: "Unanchored text" }], evidenceLinks: [{ evidenceId: "e9", relationship: "SUPPORTING" }], verificationRecords: [{ ...verifiedEvidence[0], targetId: "e9" }] }).classification).toBe("UNKNOWN"); });
  it("rejects duplicate source identifiers", () => { expect(evaluateIntegrity({ ...base, sources: [...base.sources, { id: "s1", title: "Another record" }], evidenceLinks: supporting, verificationRecords: verifiedEvidence }).classification).toBe("UNKNOWN"); });
  it("rejects duplicate evidence identifiers", () => { expect(evaluateIntegrity({ ...base, evidence: [...base.evidence, { id: "e1", sourceId: "s1", exactText: "Duplicate evidence" }], evidenceLinks: supporting, verificationRecords: verifiedEvidence }).classification).toBe("UNKNOWN"); });
  it("rejects orphaned evidence links", () => { expect(evaluateIntegrity({ ...base, evidenceLinks: [{ evidenceId: "missing", relationship: "SUPPORTING" }], verificationRecords: verifiedEvidence }).classification).toBe("UNKNOWN"); });
  it("does not allow empty evidence text to support a claim", () => { expect(evaluateIntegrity({ ...base, evidence: [{ id: "e1", sourceId: "s1", exactText: "   " }], evidenceLinks: supporting, verificationRecords: verifiedEvidence }).classification).not.toBe("FACT"); });
  it("does not allow an empty source identifier to anchor evidence", () => { expect(evaluateIntegrity({ ...base, sources: [{ id: "", title: "Primary record", locator: "https://example.test/record" }], evidence: [{ id: "e1", sourceId: "", exactText: "Text" }], evidenceLinks: supporting, verificationRecords: verifiedEvidence }).classification).toBe("UNKNOWN"); });
  it("does not let duplicate links manufacture stronger support", () => { const r = evaluateIntegrity({ ...base, evidenceLinks: [...supporting, ...supporting], verificationRecords: verifiedEvidence }); expect(r.classification).toBe("UNKNOWN"); });
  it("keeps source designation subordinate to explicit evidence", () => { const r = evaluateIntegrity({ ...base, sources: [{ id: "s1", title: "Secondary record", designation: "SECONDARY", locator: "https://example.test/record" }], evidenceLinks: supporting, verificationRecords: verifiedEvidence }); expect(r.classification).toBe("FACT"); });
  it("excludes REJECTED supporting evidence", () => { const r = evaluateIntegrity({ ...base, evidenceLinks: supporting, verificationRecords: [{ ...verifiedEvidence[0], status: "REJECTED" }] }); expect(r.classification).toBe("CLAIM"); expect(r.rejectedEvidenceIds).toEqual(["e1"]); expect(r.supportsClaim).toBe(false); });
  it("does not promote NEEDS_REVIEW evidence", () => { const r = evaluateIntegrity({ ...base, evidenceLinks: supporting, verificationRecords: [{ ...verifiedEvidence[0], status: "NEEDS_REVIEW" }] }); expect(r.classification).toBe("CLAIM"); expect(r.reviewEvidenceIds).toEqual(["e1"]); });
  it("uses the latest verification record", () => { const r = evaluateIntegrity({ ...base, evidenceLinks: supporting, verificationRecords: [{ ...verifiedEvidence[0], id: "old", status: "REJECTED", verifiedAt: "2026-09-09T12:00:00Z" }, { ...verifiedEvidence[0], id: "new", status: "VERIFIED", verifiedAt: "2026-09-10T12:00:00Z" }] }); expect(r.classification).toBe("FACT"); expect(r.rejectedEvidenceIds).toEqual([]); });
  it("treats rejected or needs-review claim verification as UNKNOWN", () => { for (const status of ["REJECTED", "NEEDS_REVIEW"] as const) expect(evaluateIntegrity({ ...base, evidenceLinks: supporting, verificationRecords: [...verifiedEvidence, { id: "claim-v", targetId: "c1", status, verifiedAt: "2026-09-11T12:00:00Z" }] }).classification).toBe("UNKNOWN"); });
  it("rejects audit events with unknown entities", () => { const r = evaluateIntegrity({ ...base, evidenceLinks: supporting, verificationRecords: verifiedEvidence, auditEvents: [{ id: "a1", timestamp: "2026-09-10T12:00:00Z", action: "UPDATED", entityType: "evidence", entityId: "missing", summary: "Updated" }] }); expect(r.classification).toBe("UNKNOWN"); expect(r.auditIssues.length).toBeGreaterThan(0); });
  it("rejects incomplete, duplicate, and out-of-order audit trails", () => {
    const incomplete = evaluateIntegrity({ ...base, evidenceLinks: supporting, verificationRecords: verifiedEvidence, auditEvents: [{ id: "a1", timestamp: "", action: "UPDATED", entityType: "evidence", entityId: "e1", summary: "" }] }); expect(incomplete.classification).toBe("UNKNOWN");
    const duplicate = evaluateIntegrity({ ...base, evidenceLinks: supporting, verificationRecords: verifiedEvidence, auditEvents: [{ id: "a1", timestamp: "2026-09-10T12:00:00Z", action: "LINKED", entityType: "evidence", entityId: "e1", summary: "Linked" }, { id: "a1", timestamp: "2026-09-10T12:01:00Z", action: "UPDATED", entityType: "evidence", entityId: "e1", summary: "Updated" }] }); expect(duplicate.classification).toBe("UNKNOWN");
    const outOfOrder = evaluateIntegrity({ ...base, evidenceLinks: supporting, verificationRecords: verifiedEvidence, auditEvents: [{ id: "a1", timestamp: "2026-09-10T12:01:00Z", action: "LINKED", entityType: "evidence", entityId: "e1", summary: "Linked" }, { id: "a2", timestamp: "2026-09-10T12:00:00Z", action: "UPDATED", entityType: "evidence", entityId: "e1", summary: "Updated" }] }); expect(outOfOrder.classification).toBe("UNKNOWN");
  });
  it("accepts a valid audit trail and verified evidence", () => { const r = evaluateIntegrity({ ...base, evidenceLinks: supporting, verificationRecords: verifiedEvidence, auditEvents: [{ id: "a1", timestamp: "2026-09-10T12:01:00Z", action: "LINKED", entityType: "evidence", entityId: "e1", summary: "Linked as supporting" }] }); expect(r.classification).toBe("FACT"); expect(r.auditIssues).toEqual([]); });
  it("does not promote VERIFIED evidence without source provenance", () => { const r = evaluateIntegrity({ ...base, sources: [{ id: "s1", title: "Primary record" }], evidenceLinks: supporting, verificationRecords: verifiedEvidence }); expect(r.classification).toBe("CLAIM"); expect(r.supportsClaim).toBe(false); });
  it("does not promote malformed VERIFIED records", () => { const r = evaluateIntegrity({ ...base, evidenceLinks: supporting, verificationRecords: [{ id: "v1", targetId: "e1", status: "VERIFIED", verifiedAt: "2026-09-10T12:00:00Z" }] }); expect(r.classification).toBe("UNKNOWN"); });


  it("orders verification records by UTC instant across different offsets", () => {
    const r = evaluateIntegrity({
      ...base,
      evidenceLinks: supporting,
      verificationRecords: [
        { ...verifiedEvidence[0], id: "earlier-local-clock", status: "REJECTED", verifiedAt: "2026-01-02T00:30:00+02:00" },
        { ...verifiedEvidence[0], id: "later-utc-instant", status: "VERIFIED", verifiedAt: "2026-01-01T23:00:00Z" },
      ],
    });
    expect(r.classification).toBe("FACT");
    expect(r.rejectedEvidenceIds).toEqual([]);
  });

  it("returns UNKNOWN when verification timestamps lack an explicit timezone", () => {
    const r = evaluateIntegrity({
      ...base,
      evidenceLinks: supporting,
      verificationRecords: [{ ...verifiedEvidence[0], verifiedAt: "2026-09-10T12:00:00" }],
    });
    expect(r.classification).toBe("UNKNOWN");
  });

  it("preserves CONTRADICTION when distinct evidence items support and oppose the claim", () => {
    const r = evaluateIntegrity({
      ...base,
      sources: [...base.sources, { id: "s2", title: "Independent contrary record", locator: "page:4" }],
      evidence: [...base.evidence, { id: "e2", sourceId: "s2", exactText: "The record expressly disputes the claim." }],
      evidenceLinks: [...supporting, { evidenceId: "e2", relationship: "CONTRARY" }],
      verificationRecords: verifiedEvidence,
    });
    expect(r.classification).toBe("CONTRADICTION");
    expect(r.supportingEvidenceIds).toEqual(["e1"]);
    expect(r.contraryEvidenceIds).toEqual(["e2"]);
  });

  it("rejects one evidence item assigned duplicate and conflicting relationships", () => {
    const r = evaluateIntegrity({
      ...base,
      evidenceLinks: [...supporting, { evidenceId: "e1", relationship: "CONTRARY" }],
      verificationRecords: verifiedEvidence,
    });
    expect(r.classification).toBe("UNKNOWN");
    expect(r.supportsClaim).toBe(false);
    expect(r.unknowns.some((reason) => reason.includes("Duplicate evidence link"))).toBe(true);
  });

  it("rejects malformed source provenance timestamps and blank provenance references", () => {
    for (const sourceOverride of [
      { retrievedAt: "yesterday" },
      { retrievalMethod: "   " },
      { provenanceRef: "   " },
      { locator: "   " },
    ]) {
      const r = evaluateIntegrity({
        ...base,
        sources: [{ ...source, ...sourceOverride }],
        evidenceLinks: supporting,
        verificationRecords: verifiedEvidence,
      });
      expect(r.classification).toBe("UNKNOWN");
    }
  });

  it("rejects malformed evidence capture timestamps and provenance references", () => {
    for (const evidenceOverride of [
      { capturedAt: "2026-02-30T12:00:00Z" },
      { provenanceRef: "   " },
      { locator: "   " },
    ]) {
      const r = evaluateIntegrity({
        ...base,
        evidence: [{ ...evidence, ...evidenceOverride }],
        evidenceLinks: supporting,
        verificationRecords: verifiedEvidence,
      });
      expect(r.classification).toBe("UNKNOWN");
    }
  });
});
