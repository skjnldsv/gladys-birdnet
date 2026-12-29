// Read-only client for the BirdNET-Go v2 API.

const API_TIMEOUT_MS = 10_000;
// Gladys waits 15 s for an image: give up a little before that.
const IMAGE_BUDGET_MS = 12_000;

export class ImageNotFoundError extends Error {}

async function getJson(baseUrl, path) {
  if (!baseUrl) {
    throw new Error('Set the BirdNET-Go address in the integration configuration');
  }
  const response = await fetch(`${baseUrl}/api/v2${path}`, {
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
  }).catch((error) => {
    // fetch only says "fetch failed": the useful part (ECONNREFUSED, ENOTFOUND...) is in the cause.
    throw new Error(error.cause?.code ?? error.message, { cause: error });
  });
  if (!response.ok) {
    throw new Error(`BirdNET-Go answered HTTP ${response.status}`);
  }
  return response.json();
}

/** Local calendar date (the container runs in the Gladys timezone), `days` ago. */
export function localDate(days = 0, now = new Date()) {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** One entry per species. `days` counts today: 1 = today only, 0 = since the beginning. */
export async function getSpeciesSummary(baseUrl, days = 0) {
  const query = days > 0 ? `?start_date=${localDate(days - 1)}&end_date=${localDate()}` : '';
  return (await getJson(baseUrl, `/analytics/species/summary${query}`)) ?? [];
}

export async function getRecentDetections(baseUrl, limit) {
  return (await getJson(baseUrl, `/detections/recent?limit=${limit}`)) ?? [];
}

/**
 * Picture of a species, as raw base64. BirdNET-Go answers 503 while it fetches
 * a picture it does not have yet, so that status is retried.
 */
export async function getSpeciesImage(baseUrl, scientificName, retryDelayMs = 2000) {
  const url = `${baseUrl}/api/v2/media/species-image?name=${encodeURIComponent(scientificName)}`;
  const deadline = Date.now() + IMAGE_BUDGET_MS;
  for (;;) {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(Math.max(1, deadline - Date.now())),
    });
    if (response.ok) {
      return Buffer.from(await response.arrayBuffer()).toString('base64');
    }
    await response.body?.cancel();
    if (response.status === 404) {
      throw new ImageNotFoundError(`No picture for ${scientificName}`);
    }
    if (response.status !== 503 || Date.now() + retryDelayMs >= deadline) {
      throw new Error(`Picture of ${scientificName}: HTTP ${response.status}`);
    }
    await new Promise((resolve) => {
      setTimeout(resolve, retryDelayMs);
    });
  }
}
