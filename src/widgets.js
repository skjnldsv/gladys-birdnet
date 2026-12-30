import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import {
  getRecentDetections,
  getSpeciesImage,
  getSpeciesSummary,
  ImageNotFoundError,
} from './birdnet.js';
import { findOddBird } from './oddBird.js';

const TTL_SECONDS = 60;
const MAX_ROWS = 8; // a Gladys card-list in `list` display shows 8 rows at most

// Image key -> scientific name. Gladys only asks for keys of a content it was
// just served, so this is always filled first.
const imageNames = new Map();
const withoutImage = new Map(); // scientific name -> when BirdNET-Go had no picture
const IMAGE_RETRY_MS = 24 * 60 * 60 * 1000;

function imageKey(scientificName) {
  if (Date.now() - withoutImage.get(scientificName) < IMAGE_RETRY_MS) {
    return undefined;
  }
  const slug = scientificName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const key = `bird-${slug}`.slice(0, 64);
  imageNames.set(key, scientificName);
  return key;
}

export async function getWidgetImage(key, config) {
  const scientificName = imageNames.get(key);
  if (!scientificName) {
    throw new Error(`Unknown image ${key}`);
  }
  try {
    return await getSpeciesImage(config.birdnet_url, scientificName);
  } catch (error) {
    if (error instanceof ImageNotFoundError) {
      withoutImage.set(scientificName, Date.now()); // left out of the next content
    }
    throw error;
  }
}

const percent = (confidence) => Math.round((confidence ?? 0) * 100);
// Timestamps carry the station's own offset: read its wall clock as is.
const clock = (iso) => iso.slice(11, 16);
const dayMonth = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const body = (en, fr) => ({ type: 'text', variant: 'body', text: { en, fr } });
const caption = (text) => ({ type: 'text', variant: 'caption', text });
const content = (components) => ({ ttl_seconds: TTL_SECONDS, components });

const PERIODS = {
  1: { en: 'Today', fr: "Aujourd'hui" },
  7: { en: 'Last 7 days', fr: '7 derniers jours' },
  30: { en: 'Last 30 days', fr: '30 derniers jours' },
  0: { en: 'Since the beginning', fr: 'Depuis le début' },
};

async function topBirds({ settings, config }) {
  const days = settings.period ?? '7';
  const species = await getSpeciesSummary(config.birdnet_url, Number(days));
  const period = caption(PERIODS[days]);
  if (species.length === 0) {
    return content([period, body('No bird heard yet.', 'Aucun oiseau entendu.')]);
  }
  species.sort((a, b) => b.count - a.count);
  return content([
    period,
    {
      type: 'value',
      value: species.length,
      icon: 'feather',
      label: { en: 'Species', fr: 'Espèces' },
    },
    {
      type: 'value',
      value: species.reduce((sum, s) => sum + s.count, 0),
      icon: 'volume-2',
      label: { en: 'Detections', fr: 'Détections' },
    },
    {
      type: 'card-list',
      display: 'list',
      items: species.slice(0, MAX_ROWS).map((s) => ({
        title: s.common_name || s.scientific_name,
        // Not in a badge, Gladys would put it on a third line.
        subtitle: `${s.scientific_name} · ${s.count}×`,
        image: imageKey(s.scientific_name),
      })),
    },
  ]);
}

async function oddBird({ settings, config }) {
  const [allTime, recent] = await Promise.all([
    getSpeciesSummary(config.birdnet_url),
    getSpeciesSummary(config.birdnet_url, Number(settings.window ?? '2')),
  ]);
  const { status, bird } = findOddBird(allTime, recent, { minConfidence: config.min_confidence });

  if (status === 'learning') {
    return content([
      body(
        'Still learning who lives here. The first odd bird can show up after a week.',
        'Encore en train de découvrir les habitués. Premier oiseau rare possible après une semaine.',
      ),
    ]);
  }
  if (status === 'none') {
    return content([body('Only the regulars lately.', 'Que des habitués ces derniers temps.')]);
  }

  const image = imageKey(bird.scientific_name);
  const name = bird.common_name || bird.scientific_name;
  const isNew = bird.before === 0;
  return content([
    { type: 'text', variant: 'heading', text: name },
    {
      type: 'value',
      value: bird.total,
      icon: 'volume-2',
      color: isNew ? WIDGET_COLORS.WARNING : WIDGET_COLORS.INFO,
      label: { en: 'Times ever', fr: 'Fois au total' },
    },
    {
      type: 'value',
      value: percent(bird.max_confidence),
      unit: '%',
      icon: 'check-circle',
      label: { en: 'Confidence', fr: 'Confiance' },
    },
    ...(image ? [{ type: 'image', key: image, alt: name, fit: 'contain' }] : []),
    isNew
      ? body(
          `New here! Last heard ${dayMonth(bird.last_heard)} at ${clock(bird.last_heard)}.`,
          `Nouveau ici ! Entendu le ${dayMonth(bird.last_heard)} à ${clock(bird.last_heard)}.`,
        )
      : body(
          `A rare visitor. Last heard ${dayMonth(bird.last_heard)} at ${clock(bird.last_heard)}.`,
          `Un visiteur rare. Entendu le ${dayMonth(bird.last_heard)} à ${clock(bird.last_heard)}.`,
        ),
  ]);
}

async function latestBirds({ config }) {
  // One bird can sing fifty times in a row: read further back, keep one row each.
  const detections = await getRecentDetections(config.birdnet_url, 200);
  const latest = new Map();
  for (const detection of detections) {
    if (!latest.has(detection.scientificName)) {
      latest.set(detection.scientificName, detection);
    }
  }
  if (latest.size === 0) {
    return content([body('No bird heard yet.', 'Aucun oiseau entendu.')]);
  }
  return content([
    {
      type: 'card-list',
      display: 'list',
      items: [...latest.values()].slice(0, MAX_ROWS).map((d) => ({
        title: d.commonName || d.scientificName,
        subtitle: `${dayMonth(d.date)} · ${d.time.slice(0, 5)} · ${percent(d.confidence)} %`,
        image: imageKey(d.scientificName),
      })),
    },
  ]);
}

export const WIDGETS = { top_birds: topBirds, odd_bird: oddBird, latest_birds: latestBirds };
