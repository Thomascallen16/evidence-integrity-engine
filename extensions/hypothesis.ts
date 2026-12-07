/**
 * Optional Bayesian hypothesis assessment.
 *
 * This module is deliberately outside engine/. It evaluates caller-supplied
 * probabilities under caller-declared assumptions; it does not verify sources,
 * classify claims, or modify EIE findings.
 */

export interface ProbabilityProvenance {
  origin: string;
  method: string;
  recordedAt: string;
  assumptionRef: string;
}

export interface HypothesisPrior extends ProbabilityProvenance {
  hypothesisId: string;
  probability: number;
}

export interface HypothesisLikelihood extends ProbabilityProvenance {
  hypothesisId: string;
  observationId: string;
  modelVersion: string;
  probability: number;
}

export type EvidenceDependence =
  | {
      kind: "INDEPENDENT";
      /** Caller-supplied reference documenting the independence assumption. */
      assumptionRef: string;
    }
  | {
      kind: "CONDITIONAL";
      /** Must identify the assessment whose posterior is used as this update's prior. */
      conditionedOnAssessmentId: string;
    };

export interface HypothesisAssessmentInput {
  assessmentId: string;
  modelVersion: string;
  observationId: string;
  /** The previous assessment, if this is a sequential update. */
  priorAssessmentId?: string;
  priors: HypothesisPrior[];
  likelihoods: HypothesisLikelihood[];
  evidenceDependence: EvidenceDependence;
}

export interface HypothesisPosterior {
  hypothesisId: string;
  prior: number;
  likelihood: number;
  posterior: number;
}

export interface ValidHypothesisAssessment {
  status: "VALID";
  assessmentId: string;
  priorAssessmentId?: string;
  observationId: string;
  modelVersion: string;
  evidenceDependence: EvidenceDependence;
  /** Unnormalized P(observation | model); zero means the update is undefined. */
  evidenceProbability: number;
  distribution: HypothesisPosterior[];
  priorInputs: HypothesisPrior[];
  likelihoodInputs: HypothesisLikelihood[];
}

export interface IndeterminateHypothesisAssessment {
  status: "INDETERMINATE";
  assessmentId: string;
  reasons: string[];
}

export type HypothesisAssessment =
  | ValidHypothesisAssessment
  | IndeterminateHypothesisAssessment;

const PROBABILITY_EPSILON = 1e-9;
const NORMALIZATION_EPSILON = 1e-8;

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validTimestamp(value: string): boolean {
  return Number.isFinite(Date.parse(value));
}

function validProbability(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 1;
}

function validProvenance(
  item: ProbabilityProvenance,
  label: string,
  reasons: string[],
): void {
  if (!nonEmpty(item.origin)) reasons.push(`${label} is missing its origin.`);
  if (!nonEmpty(item.method)) reasons.push(`${label} is missing its method.`);
  if (!nonEmpty(item.assumptionRef)) reasons.push(`${label} is missing its assumption reference.`);
  if (!nonEmpty(item.recordedAt) || !validTimestamp(item.recordedAt)) {
    reasons.push(`${label} has an invalid recordedAt timestamp.`);
  }
}

/**
 * Computes one Bayes update from explicit, versioned inputs.
 *
 * The caller must explicitly state whether the new observation is independent
 * of prior observations or supply the assessment it is conditioned on.
 * A VALID result is only valid relative to those caller-supplied assumptions.
 */
export function assessHypotheses(input: HypothesisAssessmentInput): HypothesisAssessment {
  const reasons: string[] = [];

  if (!nonEmpty(input.assessmentId)) reasons.push("Assessment identifier is required.");
  if (!nonEmpty(input.modelVersion)) reasons.push("Model version is required.");
  if (!nonEmpty(input.observationId)) reasons.push("Observation identifier is required.");
  if (input.priorAssessmentId !== undefined && !nonEmpty(input.priorAssessmentId)) {
    reasons.push("Prior assessment identifier must be non-empty when supplied.");
  }

  if (!input.evidenceDependence || !["INDEPENDENT", "CONDITIONAL"].includes(input.evidenceDependence.kind)) {
    reasons.push("An explicit evidence-dependence declaration is required.");
  } else if (input.evidenceDependence.kind === "INDEPENDENT") {
    if (!nonEmpty(input.evidenceDependence.assumptionRef)) {
      reasons.push("An independence declaration requires an assumption reference.");
    }
  } else {
    if (!nonEmpty(input.evidenceDependence.conditionedOnAssessmentId)) {
      reasons.push("A conditional update requires the assessment it is conditioned on.");
    }
    if (!input.priorAssessmentId ||
        input.evidenceDependence.conditionedOnAssessmentId !== input.priorAssessmentId) {
      reasons.push("Conditional evidence must reference the supplied prior assessment.");
    }
  }

  if (!Array.isArray(input.priors) || input.priors.length < 2) {
    reasons.push("At least two competing hypothesis priors are required.");
  }
  if (!Array.isArray(input.likelihoods)) {
    reasons.push("Likelihood inputs are required.");
  }

  const priorIds = new Set<string>();
  let priorTotal = 0;
  for (const prior of input.priors ?? []) {
    if (!nonEmpty(prior.hypothesisId)) reasons.push("A prior is missing its hypothesis identifier.");
    else if (priorIds.has(prior.hypothesisId)) reasons.push(`Duplicate prior for hypothesis ${prior.hypothesisId}.`);
    else priorIds.add(prior.hypothesisId);

    if (!validProbability(prior.probability)) {
      reasons.push(`Prior for ${prior.hypothesisId || "<unknown>"} must be between 0 and 1.`);
    } else {
      priorTotal += prior.probability;
    }
    validProvenance(prior, `Prior for ${prior.hypothesisId || "<unknown>"}`, reasons);
  }

  if (input.priors?.length && Math.abs(priorTotal - 1) > NORMALIZATION_EPSILON) {
    reasons.push("Prior probabilities must sum to 1.");
  }

  const likelihoodByHypothesis = new Map<string, HypothesisLikelihood>();
  for (const likelihood of input.likelihoods ?? []) {
    const id = likelihood.hypothesisId;
    if (!nonEmpty(id)) reasons.push("A likelihood is missing its hypothesis identifier.");
    else if (likelihoodByHypothesis.has(id)) reasons.push(`Duplicate likelihood for hypothesis ${id}.`);
    else likelihoodByHypothesis.set(id, likelihood);

    if (!validProbability(likelihood.probability)) {
      reasons.push(`Likelihood for ${id || "<unknown>"} must be between 0 and 1.`);
    }
    if (likelihood.observationId !== input.observationId) {
      reasons.push(`Likelihood for ${id || "<unknown>"} refers to a different observation.`);
    }
    if (likelihood.modelVersion !== input.modelVersion) {
      reasons.push(`Likelihood for ${id || "<unknown>"} uses a different model version.`);
    }
    validProvenance(likelihood, `Likelihood for ${id || "<unknown>"}`, reasons);
  }

  for (const id of priorIds) {
    if (!likelihoodByHypothesis.has(id)) reasons.push(`Missing likelihood for hypothesis ${id}.`);
  }
  for (const id of likelihoodByHypothesis.keys()) {
    if (!priorIds.has(id)) reasons.push(`Likelihood supplied for unknown hypothesis ${id}.`);
  }

  if (reasons.length) {
    return { status: "INDETERMINATE", assessmentId: input.assessmentId, reasons: [...new Set(reasons)] };
  }

  const weighted = input.priors.map(prior => ({
    prior,
    likelihood: likelihoodByHypothesis.get(prior.hypothesisId)!,
    weight: prior.probability * likelihoodByHypothesis.get(prior.hypothesisId)!.probability,
  }));
  const evidenceProbability = weighted.reduce((sum, item) => sum + item.weight, 0);

  if (!Number.isFinite(evidenceProbability) || evidenceProbability <= PROBABILITY_EPSILON) {
    return {
      status: "INDETERMINATE",
      assessmentId: input.assessmentId,
      reasons: ["The supplied likelihoods assign zero or numerically negligible probability to the observation."],
    };
  }

  const distribution = weighted.map(({ prior, likelihood, weight }) => ({
    hypothesisId: prior.hypothesisId,
    prior: prior.probability,
    likelihood: likelihood.probability,
    posterior: weight / evidenceProbability,
  }));

  const posteriorTotal = distribution.reduce((sum, item) => sum + item.posterior, 0);
  if (Math.abs(posteriorTotal - 1) > NORMALIZATION_EPSILON) {
    return {
      status: "INDETERMINATE",
      assessmentId: input.assessmentId,
      reasons: ["The calculated posterior failed the normalization check."],
    };
  }

  return {
    status: "VALID",
    assessmentId: input.assessmentId,
    ...(input.priorAssessmentId ? { priorAssessmentId: input.priorAssessmentId } : {}),
    observationId: input.observationId,
    modelVersion: input.modelVersion,
    evidenceDependence: { ...input.evidenceDependence },
    evidenceProbability,
    distribution,
    priorInputs: input.priors.map(item => ({ ...item })),
    likelihoodInputs: input.likelihoods.map(item => ({ ...item })),
  };
}
