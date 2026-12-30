import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { getSpeciesImage, getSpeciesSummary, localDate } from '../src/birdnet.js';
import { DEFAULT_CONFIG } from '../src/config.js';
import { findOddBird } from '../src/oddBird.js';
import { WIDGETS, getWidgetImage } from '../src/widgets.js';

const DAY = 24 * 60 * 60 * 1000;
const ago = (days) => new Date(Date.now() - days * DAY).toISOString().replace('Z', '+00:00');
const bird = (name, count, first, last = 0, confidence = 0.95) => ({
  scientific_name: name,
  common_name: `${name} (fr)`,
  count,
  first_heard: ago(first),
  last_heard: ago(last),
  max_confidence: confidence,
});

let allTime;
let recent;
let detections;
let imagePending;
let server;
let config;

before(async () => {
  server = createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/api/v2/media/species-image') {
      if (url.searchParams.get('name') === 'Upupa epops') {
        res.writeHead(404).end();
      } else if (imagePending > 0) {
        imagePending -= 1;
        res.writeHead(503).end();
      } else {
        res.end(Buffer.from([0xff, 0xd8, 0xff]));
      }
      return;
    }
    const data =
      url.pathname === '/api/v2/detections/recent'
        ? detections
        : url.searchParams.has('start_date')
          ? recent
          : allTime;
    res.end(JSON.stringify(data));
  });
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  config = { birdnet_url: `http://127.0.0.1:${server.address().port}`, min_confidence: 80 };
});
after(() => server.close());

const get = (key, settings = {}) => WIDGETS[key]({ settings, config });
const cards = (content) => content.components.find((c) => c.type === 'card-list').items;

test('top birds: sorted, capped to 8 rows, accepted by the SDK validator', async () => {
  recent = Array.from({ length: 12 }, (_, i) => bird(`Species number${i}x`, i + 1, 40));
  const content = await get('top_birds');
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(cards(content).length, 8);
  assert.equal(cards(content)[0].subtitle, 'Species number11x · 12×');
});

test('latest birds: one row per species, newest first', async () => {
  const heard = (name, time) => ({
    scientificName: name,
    commonName: name,
    date: '2026-12-26',
    time,
    confidence: 0.912,
  });
  detections = [
    heard('Erithacus rubecula', '18:02:11'),
    heard('Erithacus rubecula', '18:01:00'),
    heard('Turdus merula', '17:00:00'),
  ];
  const content = await get('latest_birds');
  assert.deepEqual(validateWidgetContent(content), []);
  assert.deepEqual(
    cards(content).map((c) => c.subtitle),
    ['26/12 · 18:02 · 91 %', '26/12 · 17:00 · 91 %'],
  );
});

test('empty database: every widget still renders', async () => {
  allTime = [];
  recent = null; // Go serializes an empty slice as null in places
  detections = [];
  for (const key of Object.keys(WIDGETS)) {
    assert.deepEqual(validateWidgetContent(await get(key)), [], key);
  }
});

test('odd bird: a first-timer wins over a rare regular', async () => {
  allTime = [
    bird('Passer domesticus', 5000, 60),
    bird('Tyto alba', 6, 50),
    bird('Jynx torquilla', 1, 0),
  ];
  recent = [
    bird('Passer domesticus', 200, 1),
    bird('Tyto alba', 1, 1),
    bird('Jynx torquilla', 1, 0),
  ];
  const content = await get('odd_bird');
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].text, 'Jynx torquilla (fr)');
  assert.match(content.components.at(-1).text.en, /^New here!/);
});

test('odd bird: low confidence, regulars and the first week are ignored', () => {
  const regular = bird('Passer domesticus', 5000, 60);
  const doubtful = bird('Bubo scandiacus', 1, 0, 0, 0.6);
  const options = { minConfidence: 80 };
  assert.equal(
    findOddBird([regular, doubtful], [{ ...regular, count: 100 }, doubtful], options).status,
    'none',
  );
  const fresh = bird('Turdus merula', 3, 2);
  assert.equal(findOddBird([fresh], [fresh], options).status, 'learning');
  assert.equal(findOddBird([], [], options).status, 'learning');
});

test('images: retried while BirdNET-Go fetches them, dropped for a day when there is none', async (t) => {
  imagePending = 2;
  assert.equal(await getSpeciesImage(config.birdnet_url, 'Turdus merula', 5), '/9j/');

  recent = [bird('Upupa epops', 3, 20)];
  const { image } = cards(await get('top_birds'))[0];
  assert.equal(image, 'bird-upupa-epops');
  await assert.rejects(getWidgetImage(image, config), /No picture/);
  assert.equal(cards(await get('top_birds'))[0].image, undefined);

  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + DAY + 1000 });
  assert.equal(cards(await get('top_birds'))[0].image, image);
});

test('odd bird: a confidence equal to the minimum is accepted', () => {
  const regular = bird('Passer domesticus', 5000, 60);
  const visitor = bird('Tyto alba', 1, 0, 0, 0.57); // 0.57 * 100 = 56.99999999999999
  assert.equal(findOddBird([regular, visitor], [visitor], { minConfidence: 57 }).status, 'found');
});

test('connection errors name their cause', async () => {
  const closed = createServer();
  await new Promise((resolve) => {
    closed.listen(0, '127.0.0.1', resolve);
  });
  const { port } = closed.address();
  await new Promise((resolve) => {
    closed.close(resolve);
  });
  await assert.rejects(getSpeciesSummary(`http://127.0.0.1:${port}`), /^Error: ECONNREFUSED$/);
});

test('localDate crosses month ends', () => {
  assert.equal(localDate(1, new Date(2026, 2, 1, 0, 30)), '2026-02-28');
});

test('manifest, package and code agree', async () => {
  const read = async (file) =>
    JSON.parse(await readFile(new URL(`../${file}`, import.meta.url), 'utf8'));
  const manifest = await read('gladys-assistant-integration.json');
  assert.equal(manifest.version, (await read('package.json')).version);
  assert.ok(manifest.docker_image.endsWith(`:${manifest.version}`));
  assert.deepEqual(manifest.widgets.map((w) => w.key).sort(), Object.keys(WIDGETS).sort());
  for (const field of manifest.config_schema.filter((f) => f.default !== undefined)) {
    assert.equal(DEFAULT_CONFIG[field.key], field.default);
  }
});
