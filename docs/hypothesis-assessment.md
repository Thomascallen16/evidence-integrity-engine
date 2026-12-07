# Hypothesis Assessment Extension

## Status

Experimental, optional extension. This is not part of the deterministic engine and is not a source-verification feature.

## Purpose

`assessHypotheses()` performs one Bayesian update over a caller-supplied finite set of competing hypotheses. It calculates:

`posterior(h) = prior(h) × likelihood(observation | h) / evidenceProbability`

The caller supplies every prior and likelihood. Each numeric input carries origin, method, timestamp, and an assumption reference. Likelihoods are tied to one observation and one model version.

## Evidence dependence is explicit

Every update must declare one of:

- `INDEPENDENT`: the caller asserts that the new observation is independent of previously incorporated evidence and supplies an assumption reference.
- `CONDITIONAL`: the caller supplies the prior assessment ID on which the likelihoods are conditioned. It must match `priorAssessmentId`.

The extension does not prove either assertion. It checks that the declaration is present and internally consistent.

## Failure behavior

The function returns `INDETERMINATE` for missing provenance, invalid or unnormalized priors, invalid likelihoods, duplicate/missing hypothesis likelihoods, observation/model mismatches, invalid dependence declarations, or zero-probability observations.

A `VALID` result means only that the arithmetic is defined and the stated input contract passed. It does not mean that the priors, likelihoods, sources, or assumptions are true or independently verified.

## Hard boundary

- No source authentication.
- No evidence classification.
- No FACT promotion.
- No mutation of `engine/` types or functions.
- No runtime dependencies.
- No private chain-of-thought capture.

Applications must preserve each returned assessment as a separate, append-only record if they need history. A later assessment must identify its prior assessment and state whether the new observation is independent or conditional.

## Reproducibility

Persist the complete input, assessment ID, model version, observation ID, dependence declaration, and returned distribution. Re-running the same implementation against the same input should produce the same mathematical result (subject to ordinary IEEE-754 floating-point representation).
