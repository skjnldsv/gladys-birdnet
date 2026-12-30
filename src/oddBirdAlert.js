import { getSpeciesSummary } from './birdnet.js';
import { findOddBirds } from './oddBird.js';

// Today and yesterday, so a bird heard just before midnight is not missed.
const WINDOW_DAYS = 2;

/** Calls `publish(bird)` once for every odd bird that shows up between two checks. */
export function createOddBirdAlert(publish) {
  // Already announced and still in the window. null until the first check: the birds
  // found by that one may be old news, a restart must not announce them again.
  let announced = null;

  return {
    reset() {
      announced = null;
    },

    async check(config) {
      const [allTime, recent] = await Promise.all([
        getSpeciesSummary(config.birdnet_url),
        getSpeciesSummary(config.birdnet_url, WINDOW_DAYS),
      ]);
      const { status, birds } = findOddBirds(allTime, recent, {
        minConfidence: config.min_confidence,
      });
      if (status === 'learning') {
        return;
      }
      if (announced === null) {
        announced = new Set(birds.map((b) => b.scientific_name));
        return;
      }
      const heard = new Set(recent.map((s) => s.scientific_name));
      announced = new Set([...announced].filter((name) => heard.has(name)));
      for (const bird of birds) {
        if (!announced.has(bird.scientific_name)) {
          await publish(bird);
          announced.add(bird.scientific_name);
        }
      }
    },
  };
}
