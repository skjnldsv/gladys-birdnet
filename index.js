import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { getSpeciesSummary } from './src/birdnet.js';
import { normalizeConfig } from './src/config.js';
import { createOddBirdAlert } from './src/oddBirdAlert.js';
import { WIDGETS, getWidgetImage, percent } from './src/widgets.js';

const ALERT_INTERVAL_MS = 5 * 60 * 1000;

const gladys = new GladysIntegration();
let config = normalizeConfig();

const oddBirdAlert = createOddBirdAlert(async (bird) => {
  await gladys.publishSceneEvent('odd_bird', {
    name: bird.common_name || bird.scientific_name,
    scientific_name: bird.scientific_name,
    count: bird.total,
    confidence: percent(bird.max_confidence),
  });
  logger.info(`Odd bird: ${bird.scientific_name}`);
});

async function checkOddBirds() {
  if (config.birdnet_url) {
    await oddBirdAlert
      .check(config)
      .catch((error) => logger.warn(`Odd bird check failed: ${error.message}`));
  }
}

async function checkConnection() {
  try {
    const species = await getSpeciesSummary(config.birdnet_url);
    await gladys.setConnectionStatus(true);
    return {
      en: `Connected: ${species.length} species heard so far.`,
      fr: `Connecté : ${species.length} espèces entendues à ce jour.`,
    };
  } catch (error) {
    logger.warn(`BirdNET-Go is unreachable: ${error.message}`);
    await gladys.setConnectionStatus(false, {
      en: `BirdNET-Go is unreachable: ${error.message}`.slice(0, 200),
      fr: `BirdNET-Go est injoignable : ${error.message}`.slice(0, 200),
    });
    throw error;
  }
}

async function applyConfig(rawConfig) {
  config = normalizeConfig(rawConfig);
  await checkConnection().catch(() => {}); // already logged and shown in Gladys
  Object.keys(WIDGETS).forEach((key) => gladys.requestWidgetRefresh(key));
  await checkOddBirds();
}

for (const [key, getContent] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(key, ({ settings }) => getContent({ settings: settings ?? {}, config }));
}
gladys.onWidgetGetImage((key) => getWidgetImage(key, config));
gladys.onAction('test_connection', checkConnection);
gladys.onConfigUpdated((rawConfig) => {
  oddBirdAlert.reset(); // another station or another confidence: what is odd changes
  return applyConfig(rawConfig);
});
gladys.on('connected', async () => {
  try {
    await applyConfig(await gladys.getConfig());
  } catch (error) {
    logger.error('Initialization failed', error);
  }
});
setInterval(checkOddBirds, ALERT_INTERVAL_MS);
gladys.handleShutdown();

gladys.connect().catch((error) => {
  logger.error('Initial connection failed', error);
  process.exit(1);
});
