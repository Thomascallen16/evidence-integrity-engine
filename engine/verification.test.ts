import { describe, expect, it } from "vitest";
import { assessVerification } from "./verification";

const evidence = [{ id: "e1", sourceId: "s1", exactText: "Preserved source text." }];
const record = {
  id: "v1",
  targetId: "e1",
  status: "VERIFIED" as const,
  verifier: "reviewer",
  method: "source-comparison",
  verifiedAt: "2026-01-01T00:00:00Z",
};

describe("assessVerification — timezone-safe chronology", () => {
  it("selects the chronologically latest record across different UTC offsets", () => {
    const result = assessVerification("e1", evidence, [
      { ...record, id: "earlier-local-clock", status: "REJECTED", verifiedAt: "2026-01-02T00:30:00+02:00" },
      { ...record, id: "later-utc-instant", status: "VERIFIED", verifiedAt: "2026-01-01T23:00:00Z" },
    ]);
    expect(result.state).toBe("VERIFIED");
    expect(result.reasons[0]).toContain("VERIFIED");
  });

  it("treats equivalent instants expressed with different offsets as the same chronology", () => {
    const result = assessVerification("e1", evidence, [
      { ...record, id: "utc", status: "REJECTED", verifiedAt: "2026-01-01T23:00:00Z" },
      { ...record, id: "offset", status: "VERIFIED", verifiedAt: "2026-01-02T01:00:00+02:00" },
    ]);
    // Equal instants retain stable input order; the later input remains the selected record.
    expect(result.state).toBe("VERIFIED");
  });

  it("requires timezone-qualified timestamps", () => {
    const result = assessVerification("e1", evidence, [
      { ...record, verifiedAt: "2026-01-01T23:00:00" },
    ]);
    expect(result.state).toBe("NEEDS_REVIEW");
  });

  it("rejects impossible or out-of-range offset timestamps", () => {
    for (const verifiedAt of ["2026-02-30T12:00:00Z", "2026-01-01T12:00:00+25:00"]) {
      expect(assessVerification("e1", evidence, [{ ...record, verifiedAt }]).state).toBe("NEEDS_REVIEW");
    }
  });

  it("does not silently ignore malformed non-VERIFIED records", () => {
    const result = assessVerification("e1", evidence, [
      { ...record, status: "REJECTED", verifiedAt: "not-a-timestamp" },
      { ...record, id: "valid", status: "VERIFIED", verifiedAt: "2026-01-02T00:00:00Z" },
    ]);
    expect(result.state).toBe("NEEDS_REVIEW");
  });
});
