# Dynamic Inference: EIE Integration Design

## Status

Design proposal for EIE v0.1.0. This document does not change the deterministic integrity engine, evidence-bundle schema, or classification rules.

## Why this belongs in EIE

EIE already evaluates a supplied evidence record deterministically. An upstream research agent can nevertheless operate over time: new evidence arrives, prior assumptions may become stale, competing explanations change in plausibility, and the next research action should respond to the current evidence gaps.

Dynamic inference offers useful ideas for that outer investigation loop. The relevant research is the Bayesian dynamic-inference work in arXiv:2301.00032 and its Lean 4 formalization in Google DeepMind's `formal-papers-2023` repository.

The integration must preserve EIE's defining boundary:

> EIE evaluates what the supplied record establishes. It does not infer that a source is authentic, assign truth from probability, or turn an agent's confidence into a FACT.

## Proposed separation of concerns

### 1. Deterministic evidence state (EIE core)

Keep the existing categories and promotion rules unchanged:

- FACT
- AUTHORITY
- CLAIM
- INFERENCE
- CONTRADICTION
- QUESTION
- UNKNOWN

A new observation may cause a fresh evaluation, but it must not silently rewrite an earlier finding. Each evaluation remains bound to its exact input, engine version, and receipt. A changed input produces a new receipt and an auditable relationship to the prior decision.

### 2. Hypothesis assessment (optional companion)

If implemented, a separate, dependency-free extension may represent competing hypotheses and externally supplied probabilistic assumptions. It must:

- Keep hypotheses distinct from claims and epistemic classifications.
- Require explicit prior probabilities and likelihood inputs; never invent them from source labels, source counts, model confidence, or authority designations.
- Record the origin, method, timestamp, and assumptions for every numeric input.
- Validate probability ranges, normalization, and update preconditions.
- Make dependence assumptions explicit. Do not multiply likelihoods as if evidence were independent unless that assumption is recorded and justified by the caller.
- Support changing models/likelihoods over time by versioning the assumptions used for each update.
- Preserve prior assessments; append updates rather than overwrite history.
- Return an indeterminate/unsupported result when required assumptions or inputs are absent or invalid.
- Never promote a hypothesis to FACT or alter `evaluateIntegrity()` output.

Probabilities describe a model's relative support under stated assumptions. They do not authenticate sources and are not substitutes for verified evidence.

### 3. Investigation planning (agent/application layer)

A research orchestrator may use current findings and declared information gaps to select the next evidence-gathering action. This is outside the deterministic core.

The orchestrator should record observable decision metadata only: candidate action, selected action, stated objective, relevant evidence/claim IDs, tool authorization, result references, and timestamps. It must not require private chain-of-thought.

A chosen action is a research priority, not proof that its expected information gain is accurate. The system must allow abstention when candidate actions cannot be compared on grounded inputs.

### 4. Formal verification (standalone companion)

Lean 4 is a promising way to verify selected mathematical invariants, but it should not become a runtime dependency of EIE v0.1.0. Start with a small, independently buildable proof package for pure properties such as:

- Probability values remain within [0, 1].
- A normalized finite distribution sums to 1 within the chosen exact representation.
- A valid update preserves normalization under stated preconditions.
- Invalid or missing assumptions cannot produce a valid update result.
- Updating a hypothesis assessment cannot mutate or promote an EIE finding.

The proof package must state its axioms, definitions, and assumptions. A proof establishes a property of the formal model, not the truth of external evidence or the correctness of unverified input assumptions.

## Important mathematical safeguards

The source formalization is especially useful as a warning against casually importing optimization claims. Any future decision-selection algorithm must state existence/attainment conditions; it must not claim a best action exists merely because an infimum or supremum can be written down.

Likewise, if observation models, likelihoods, or loss functions change across rounds, the update/decision record must identify which model version applies to each round. A stationary-model shortcut must not be silently reused in a non-stationary setting.

## Recommended implementation sequence

1. **Now — design and boundary:** document the separation above; do not change core classifications or schemas.
2. **Next — adversarial examples:** add tests/specifications for missing priors, invalid likelihoods, dependent evidence, changed model versions, stale assumptions, and non-attained optima.
3. **Then — optional hypothesis ledger:** implement only if the data contract and tests are agreed; keep it in `extensions/` and do not feed it into FACT promotion.
4. **Then — agent adapter:** expose evidence gaps and candidate research actions to an orchestrator; record observable action receipts.
5. **Separately — Lean proof package:** prove the small mathematical invariants independently and run it in CI only if its toolchain remains isolated from normal TypeScript builds.

## Acceptance criteria

- Existing EIE core behavior and public types remain unchanged.
- Existing bundle, receipt, offline-verifier, policy, graph, and agent-event behavior remains unchanged.
- No new runtime dependency is added to EIE v0.1.0.
- Probabilistic outputs are visibly labeled as model-conditioned assessments, never FACT.
- Every update is reproducible from versioned inputs and assumptions.
- Missing, invalid, or ungrounded inputs result in an explicit indeterminate outcome.
- No claim of source authenticity or real-world truth is inferred from probability.
- A third party can distinguish the deterministic EIE finding from any companion hypothesis assessment.

## References

- Bayesian dynamic-inference paper: https://arxiv.org/abs/2301.00032
- Google DeepMind formalization: https://github.com/google-deepmind/formal-papers-2023/tree/main/arxiv/2301.00032
