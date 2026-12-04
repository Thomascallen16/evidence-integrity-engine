import type { SourceDefinition, SourceRegistry } from "./types";

/** Validate registry structure without making claims about source quality or truth. */
export function validateRegistry(registry: SourceRegistry): string[] {
  const errors: string[] = [];
  if (registry.version !== 1) errors.push("Unsupported source registry version.");
  if (!Array.isArray(registry.sources)) return [...errors, "Registry sources must be an array."];
  const ids = new Set<string>();
  for (const source of registry.sources) {
    if (!source.id?.trim()) errors.push("Every source requires a non-empty id.");
    if (ids.has(source.id)) errors.push(`Duplicate source id: ${source.id}.`);
    ids.add(source.id);
    if (!source.name?.trim()) errors.push(`Source ${source.id || "<unknown>"} requires a name.`);
    try {
      const url = new URL(source.url);
      if (url.protocol !== "https:") errors.push(`Source ${source.id} must use HTTPS.`);
      if (url.username || url.password) errors.push(`Source ${source.id} URL must not contain credentials.`);
    } catch { errors.push(`Source ${source.id} has an invalid URL.`); }
    if (!Number.isInteger(source.expectedIntervalSeconds) || source.expectedIntervalSeconds <= 0)
      errors.push(`Source ${source.id} requires a positive expectedIntervalSeconds value.`);
    if (source.timeoutMs !== undefined && (!Number.isInteger(source.timeoutMs) || source.timeoutMs <= 0))
      errors.push(`Source ${source.id} timeoutMs must be a positive integer.`);
  }
  return errors;
}
export function getEnabledSources(registry: SourceRegistry): SourceDefinition[] {
  const errors = validateRegistry(registry);
  if (errors.length) throw new Error(`Invalid source registry: ${errors.join(" ")}`);
  return registry.sources.filter((source) => source.enabled);
}
