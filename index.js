import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { getSpeciesSummary } from './src/birdnet.js';
import { normalizeConfig } from './src/config.js';
import { WIDGETS, getWidgetImage } from './src/widgets.js';

const gladys = new GladysIntegration();
let config = normalizeConfig();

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
}

for (const [key, getContent] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(key, ({ settings }) => getContent({ settings: settings ?? {}, config }));
}
gladys.onWidgetGetImage((key) => getWidgetImage(key, config));
gladys.onAction('test_connection', checkConnection);
gladys.onConfigUpdated(applyConfig);
gladys.on('connected', async () => {
  try {
    await applyConfig(await gladys.getConfig());
  } catch (error) {
    logger.error('Initialization failed', error);
  }
});
gladys.handleShutdown();

gladys.connect().catch((error) => {
  logger.error('Initial connection failed', error);
  process.exit(1);
});
