const cron = require('node-cron');
const config = require('../config');
const { updateAllSheets } = require('../services/sheets.service');
const logger = require('../utils/logger');

async function runSheetsJob() {
  logger.info('→ Google Sheets update job started');
  try {
    await updateAllSheets();
    logger.info('✓ Google Sheets update job completed');
  } catch (err) {
    logger.error(`✗ Google Sheets update job failed: ${err.message}`, { stack: err.stack });
  }
}

function startSheetsJob() {
  if (!cron.validate(config.cron.sheetsUpdate)) {
    throw new Error(`Invalid cron expression for CRON_SHEETS_UPDATE: "${config.cron.sheetsUpdate}"`);
  }
  logger.info(`Scheduling Sheets update job with cron: "${config.cron.sheetsUpdate}"`);
  cron.schedule(config.cron.sheetsUpdate, runSheetsJob, { timezone: 'Europe/Moscow' });
}

module.exports = { startSheetsJob, runSheetsJob };
