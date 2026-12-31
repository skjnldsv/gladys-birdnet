import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { getSpeciesImage, getSpeciesSummary, localDate } from '../src/birdnet.js';
import { DEFAULT_CONFIG } from '../src/config.js';
import { findOddBirds } from '../src/oddBird.js';
import { createOddBirdAlert } from '../src/oddBirdAlert.js';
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
    const data = url.searchParams.has('start_date') ? recent : allTime;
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

test('latest birds: newest first, whatever the count', async () => {
  const heard = (name, count, last) => ({ ...bird(name, count, 40, 0, 0.912), last_heard: last });
  allTime = [
    heard('Turdus merula', 5000, '2026-12-26T17:00:00+01:00'),
    heard('Erithacus rubecula', 1, '2026-12-26T18:02:11+01:00'),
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
    findOddBirds([regular, doubtful], [{ ...regular, count: 100 }, doubtful], options).status,
    'none',
  );
  const fresh = bird('Turdus merula', 3, 2);
  assert.equal(findOddBirds([fresh], [fresh], options).status, 'learning');
  assert.equal(findOddBirds([], [], options).status, 'learning');
});

test('odd bird alert: once per bird, silent at startup, tried again when Gladys refuses', async () => {
  const published = [];
  let refuse = false;
  const alert = createOddBirdAlert(async (b) => {
    if (refuse) {
      throw new Error('refused');
    }
    published.push(b.scientific_name);
  });
  const hear = async (...birds) => {
    allTime = [bird('Passer domesticus', 5000, 60), ...birds];
    recent = birds;
    await alert.check(config);
  };
  const owl = bird('Tyto alba', 1, 0);
  const wryneck = bird('Jynx torquilla', 1, 0);

  await hear(owl); // already there at startup
  await hear(owl);
  assert.deepEqual(published, []);

  refuse = true;
  await assert.rejects(hear(owl, wryneck), /refused/);
  refuse = false;
  await hear(owl, wryneck);
  await hear(owl, wryneck);
  assert.deepEqual(published, ['Jynx torquilla']);

  await hear(); // both left
  await hear(owl);
  assert.deepEqual(published, ['Jynx torquilla', 'Tyto alba']);
});

test('odd bird alert: the end of the first week does not announce everyone', async () => {
  const published = [];
  const alert = createOddBirdAlert(async (b) => published.push(b.scientific_name));
  recent = [bird('Tyto alba', 1, 1)];
  allTime = [bird('Passer domesticus', 50, 6), ...recent];
  await alert.check(config);
  allTime = [bird('Passer domesticus', 50, 7.1), ...recent];
  await alert.check(config);
  assert.deepEqual(published, []);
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
  assert.equal(findOddBirds([regular, visitor], [visitor], { minConfidence: 57 }).status, 'found');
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

test('the manifest declares the local transport: only BirdNET-Go is called', async () => {
  // Without transports, the Local / Cloud filters of the catalog never list the integration.
  const url = new URL('../gladys-assistant-integration.json', import.meta.url);
  assert.deepEqual(JSON.parse(await readFile(url, 'utf8')).transports, ['local']);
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
