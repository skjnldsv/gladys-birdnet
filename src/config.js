// Defaults must match the `default` values of the manifest's config_schema.
export const DEFAULT_CONFIG = { birdnet_url: '', min_confidence: 80 };

export function normalizeConfig(raw = {}) {
  const confidence = Number(raw.min_confidence ?? DEFAULT_CONFIG.min_confidence);
  return {
    birdnet_url: String(raw.birdnet_url ?? '')
      .trim()
      .replace(/\/+$/, ''),
    min_confidence: Number.isFinite(confidence) ? confidence : DEFAULT_CONFIG.min_confidence,
  };
}
