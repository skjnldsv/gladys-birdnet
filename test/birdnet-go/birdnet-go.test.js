// Runs against a real BirdNET-Go filled with seed.sql, see .github/workflows/birdnet-go.yml.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createOddBirdAlert } from '../../src/oddBirdAlert.js';
import { WIDGETS, getWidgetImage } from '../../src/widgets.js';

const config = { birdnet_url: process.env.BIRDNET_URL, min_confidence: 80 };
const options = { skip: !process.env.BIRDNET_URL && 'BIRDNET_URL is not set' };

const get = async (key, settings = {}) => {
  const content = await WIDGETS[key]({ settings, config });
  assert.deepEqual(validateWidgetContent(content), []);
  return content.components;
};
const cards = (components) => components.find((c) => c.type === 'card-list').items;
const blackbird = (components) => cards(components).find((c) => c.title === 'Eurasian Blackbird');

test('top birds: real counts, limited to the chosen period', options, async () => {
  const allTime = await get('top_birds', { period: '0' });
  assert.deepEqual(
    allTime.filter((c) => c.type === 'value').map((c) => c.value),
    [3, 371],
  );
  assert.equal(cards(allTime)[0].subtitle, 'Strix aluco · 250×');
  assert.equal(blackbird(allTime).subtitle, 'Turdus merula · 120×');

  const [, count] = blackbird(await get('top_birds', { period: '7' })).subtitle.match(/(\d+)×$/);
  assert.ok(count >= 18 && count <= 21, `${count} blackbirds in 7 days`);
});

test('latest birds: a noisy bird does not hide the others', options, async () => {
  const items = cards(await get('latest_birds'));
  assert.deepEqual(
    items.map((c) => c.title),
    ['Tawny Owl', 'Common Hoopoe', 'Eurasian Blackbird'],
  );
  assert.match(items[1].subtitle, /^\d\d\/\d\d · \d\d:\d\d · 93 %$/);
});

test('odd bird: the first-timer, not the doubtful one', options, async () => {
  const components = await get('odd_bird');
  assert.equal(components[0].text, 'Common Hoopoe');
  assert.deepEqual(
    components.filter((c) => c.type === 'value').map((c) => c.value),
    [1, 93],
  );
  assert.match(components.at(-1).text.en, /^New here! Last heard \d\d\/\d\d at \d\d:\d\d\.$/);
});

test('odd bird alert: announces the first-timer', options, async () => {
  const published = [];
  const alert = createOddBirdAlert(async (bird) => published.push(bird));
  await alert.check({ ...config, min_confidence: 99 }); // nobody is odd yet
  await alert.check(config);
  assert.deepEqual(
    published.map((b) => [b.common_name, b.total]),
    [['Common Hoopoe', 1]],
  );
});

test('pictures: a real JPEG', options, async () => {
  const { image } = blackbird(await get('top_birds', { period: '0' }));
  const picture = Buffer.from(await getWidgetImage(image, config), 'base64');
  assert.equal(picture.subarray(0, 3).toString('hex'), 'ffd8ff');
  assert.ok(picture.length < 300_000, `${picture.length} bytes`);
});
