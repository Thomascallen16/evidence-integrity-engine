import type { SourceDefinition, SourceRegistry } from "./types";

/** Structural validation only; registry metadata is not a source-trust or truth determination. */
export function validateRegistry(registry: SourceRegistry): string[] {
  const errors: string[] = [];
  if (registry.schema_version !== 2) errors.push("Unsupported source registry schema version.");
  if (!Array.isArray(registry.sources)) return [...errors, "Registry sources must be an array."];
  const ids = new Set<string>();
  for (const source of registry.sources) {
    if (!source.source_id?.trim()) errors.push("Every source requires a non-empty source_id.");
    if (ids.has(source.source_id)) errors.push(`Duplicate source_id: ${source.source_id}.`);
    ids.add(source.source_id);
    if (!source.publisher?.trim()) errors.push(`Source ${source.source_id} requires a publisher.`);
    for (const [field, value] of [["canonical_url", source.canonical_url], ["acquisition_url", source.acquisition_url], ["discovery_url", source.discovery_url]] as const) {
      if (!value) continue;
      try {
        const url = new URL(value);
        if (url.protocol !== "https:") errors.push(`Source ${source.source_id} ${field} must use HTTPS.`);
        if (url.username || url.password) errors.push(`Source ${source.source_id} ${field} must not contain credentials.`);
      } catch { errors.push(`Source ${source.source_id} has an invalid ${field}.`); }
    }
    if (!Number.isInteger(source.poll_interval_minutes) || source.poll_interval_minutes <= 0)
      errors.push(`Source ${source.source_id} requires a positive poll_interval_minutes value.`);
    if (source.content_hash !== "sha256") errors.push(`Source ${source.source_id} must declare sha256 content hashing.`);
    if (source.last_content_hash !== null && !/^[a-f0-9]{64}$/i.test(source.last_content_hash))
      errors.push(`Source ${source.source_id} last_content_hash must be null or a SHA-256 hex digest.`);
    if (source.last_successful_fetch !== null && Number.isNaN(Date.parse(source.last_successful_fetch)))
      errors.push(`Source ${source.source_id} last_successful_fetch must be null or an ISO date.`);
  }
  return errors;
}
export function getEnabledSources(registry: SourceRegistry): SourceDefinition[] {
  const errors = validateRegistry(registry);
  if (errors.length) throw new Error(`Invalid source registry: ${errors.join(" ")}`);
  return registry.sources.filter((source) => source.enabled);
}
