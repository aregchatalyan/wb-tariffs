const cron = require('node-cron');
const config = require('../config');
const { fetchBoxTariffs, saveTariffs } = require('../services/wb.service');
const logger = require('../utils/logger');

async function runFetchJob() {
  logger.info('→ WB fetch job started');
  try {
    const data = await fetchBoxTariffs();
    await saveTariffs(data);
    logger.info('✓ WB fetch job completed');
  } catch (err) {
    logger.error(`✗ WB fetch job failed: ${err.message}`, { stack: err.stack });
  }
}

function startFetchJob() {
  if (!cron.validate(config.cron.wbFetch)) {
    throw new Error(`Invalid cron expression for CRON_WB_FETCH: "${config.cron.wbFetch}"`);
  }
  logger.info(`Scheduling WB fetch job with cron: "${config.cron.wbFetch}"`);
  cron.schedule(config.cron.wbFetch, runFetchJob, { timezone: 'Europe/Moscow' });
}

module.exports = { startFetchJob, runFetchJob };
