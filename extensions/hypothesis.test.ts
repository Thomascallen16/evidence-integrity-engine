import { describe, expect, it } from "vitest";
import { assessHypotheses, type HypothesisAssessmentInput } from "./hypothesis";

function validInput(): HypothesisAssessmentInput {
  return {
    assessmentId: "assessment-2",
    priorAssessmentId: "assessment-1",
    modelVersion: "model-v1",
    observationId: "observation-7",
    evidenceDependence: {
      kind: "CONDITIONAL",
      conditionedOnAssessmentId: "assessment-1",
    },
    priors: [
      { hypothesisId: "h1", probability: 0.6, origin: "analyst", method: "elicitation", recordedAt: "2026-12-06T12:00:00Z", assumptionRef: "prior-a" },
      { hypothesisId: "h2", probability: 0.4, origin: "analyst", method: "elicitation", recordedAt: "2026-12-06T12:00:00Z", assumptionRef: "prior-b" },
    ],
    likelihoods: [
      { hypothesisId: "h1", probability: 0.8, observationId: "observation-7", modelVersion: "model-v1", origin: "researcher", method: "documented-likelihood", recordedAt: "2026-12-06T12:01:00Z", assumptionRef: "likelihood-a" },
      { hypothesisId: "h2", probability: 0.2, observationId: "observation-7", modelVersion: "model-v1", origin: "researcher", method: "documented-likelihood", recordedAt: "2026-12-06T12:01:00Z", assumptionRef: "likelihood-b" },
    ],
  };
}

describe("optional hypothesis assessment", () => {
  it("computes a normalized posterior without changing EIE classifications", () => {
    const result = assessHypotheses(validInput());
    expect(result.status).toBe("VALID");
    if (result.status !== "VALID") return;

    expect(result.distribution[0].posterior).toBeCloseTo(0.8571428571);
    expect(result.distribution[1].posterior).toBeCloseTo(0.1428571429);
    expect(result.distribution.reduce((sum, item) => sum + item.posterior, 0)).toBeCloseTo(1);
    expect(result).not.toHaveProperty("classification");
    expect(result).not.toHaveProperty("FACT");
  });

  it("rejects unnormalized priors", () => {
    const input = validInput();
    input.priors[0].probability = 0.7;
    const result = assessHypotheses(input);
    expect(result.status).toBe("INDETERMINATE");
    if (result.status === "INDETERMINATE") {
      expect(result.reasons).toContain("Prior probabilities must sum to 1.");
    }
  });

  it("rejects missing provenance and invalid probabilities", () => {
    const input = validInput();
    input.likelihoods[0].probability = 1.2;
    input.likelihoods[1].assumptionRef = "";
    const result = assessHypotheses(input);
    expect(result.status).toBe("INDETERMINATE");
    if (result.status === "INDETERMINATE") {
      expect(result.reasons.some(reason => reason.includes("between 0 and 1"))).toBe(true);
      expect(result.reasons.some(reason => reason.includes("assumption reference"))).toBe(true);
    }
  });

  it("rejects incomplete or mismatched likelihood sets", () => {
    const input = validInput();
    input.likelihoods = [input.likelihoods[0]];
    const result = assessHypotheses(input);
    expect(result.status).toBe("INDETERMINATE");
    if (result.status === "INDETERMINATE") {
      expect(result.reasons.some(reason => reason.includes("Missing likelihood for hypothesis h2"))).toBe(true);
    }
  });

  it("rejects model and observation version mismatches", () => {
    const input = validInput();
    input.likelihoods[0].modelVersion = "model-v0";
    input.likelihoods[1].observationId = "different-observation";
    const result = assessHypotheses(input);
    expect(result.status).toBe("INDETERMINATE");
    if (result.status === "INDETERMINATE") {
      expect(result.reasons.some(reason => reason.includes("different model version"))).toBe(true);
      expect(result.reasons.some(reason => reason.includes("different observation"))).toBe(true);
    }
  });

  it("requires dependent evidence to identify the assessment it conditions on", () => {
    const input = validInput();
    input.evidenceDependence = {
      kind: "CONDITIONAL",
      conditionedOnAssessmentId: "wrong-assessment",
    };
    const result = assessHypotheses(input);
    expect(result.status).toBe("INDETERMINATE");
    if (result.status === "INDETERMINATE") {
      expect(result.reasons).toContain("Conditional evidence must reference the supplied prior assessment.");
    }
  });

  it("requires an explicit reference for an independence assumption", () => {
    const input = validInput();
    input.evidenceDependence = { kind: "INDEPENDENT", assumptionRef: "" };
    const result = assessHypotheses(input);
    expect(result.status).toBe("INDETERMINATE");
    if (result.status === "INDETERMINATE") {
      expect(result.reasons).toContain("An independence declaration requires an assumption reference.");
    }
  });

  it("returns indeterminate when all hypotheses assign zero likelihood", () => {
    const input = validInput();
    input.likelihoods.forEach(item => { item.probability = 0; });
    const result = assessHypotheses(input);
    expect(result.status).toBe("INDETERMINATE");
    if (result.status === "INDETERMINATE") {
      expect(result.reasons[0]).toContain("zero probability");
    }
  });

  it("requires at least two competing hypotheses", () => {
    const input = validInput();
    input.priors = [input.priors[0]];
    input.likelihoods = [input.likelihoods[0]];
    const result = assessHypotheses(input);
    expect(result.status).toBe("INDETERMINATE");
    if (result.status === "INDETERMINATE") {
      expect(result.reasons).toContain("At least two competing hypothesis priors are required.");
    }
  });
  it("accepts valid observations with extremely small nonzero likelihoods", () => {
    const input = validInput();
    input.likelihoods[0].probability = 1e-100;
    input.likelihoods[1].probability = 2e-100;
    const result = assessHypotheses(input);
    expect(result.status).toBe("VALID");
    if (result.status === "VALID") {
      expect(result.distribution[0].posterior).toBeCloseTo(0.4285714286);
      expect(result.distribution[1].posterior).toBeCloseTo(0.5714285714);
    }
  });

  it("accepts a documented independence assumption for a new observation", () => {
    const input = validInput();
    delete input.priorAssessmentId;
    input.evidenceDependence = {
      kind: "INDEPENDENT",
      assumptionRef: "independence-assumption-1",
    };
    const result = assessHypotheses(input);
    expect(result.status).toBe("VALID");
  });

});
