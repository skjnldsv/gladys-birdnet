// Which bird is "odd"? One heard in the last few days that is rare at THIS
// station: never heard before the window, or a tiny share of all detections.

const RARE_SHARE = 0.01;
const LEARNING_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * @param {Array} allTime species summary since the beginning
 * @param {Array} recent species summary of the window
 * @returns {{ status: 'learning' | 'none' | 'found', bird?: object }}
 */
export function findOddBird(allTime, recent, { minConfidence, now = Date.now() }) {
  const firstEver = Math.min(...allTime.map((s) => Date.parse(s.first_heard)).filter(Boolean));
  // During the first days every species is new, so nothing is odd yet.
  if (!Number.isFinite(firstEver) || now - firstEver < LEARNING_DAYS * DAY_MS) {
    return { status: 'learning' };
  }

  const totals = new Map(allTime.map((s) => [s.scientific_name, s]));
  const allDetections = allTime.reduce((sum, s) => sum + s.count, 0);

  const [bird] = recent
    .filter((s) => (s.max_confidence ?? 0) * 100 >= minConfidence)
    .map((s) => {
      const total = totals.get(s.scientific_name) ?? s;
      return {
        ...s,
        total: total.count,
        before: Math.max(0, total.count - s.count),
        first_heard: total.first_heard,
      };
    })
    .filter((s) => s.before === 0 || s.total / allDetections < RARE_SHARE)
    .sort(
      (a, b) =>
        a.before - b.before ||
        a.total - b.total ||
        Date.parse(b.last_heard) - Date.parse(a.last_heard),
    );

  return bird ? { status: 'found', bird } : { status: 'none' };
}
