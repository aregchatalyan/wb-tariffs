require('dotenv').config();

const db = require('./db/knex');
const { startFetchJob, runFetchJob } = require('./jobs/fetchTariffs.job');
const { startSheetsJob, runSheetsJob } = require('./jobs/updateSheets.job');
const logger = require('./utils/logger');

async function main() {
  logger.info('=== WB Tariffs Service starting ===');

  // Run pending migrations automatically on startup
  logger.info('Running database migrations…');
  await db.migrate.latest({ directory: './migrations' });
  logger.info('Migrations complete');

  // Run both jobs immediately so data is available right away
  logger.info('Running initial jobs on startup…');
  await runFetchJob();
  await runSheetsJob();

  // Schedule recurring jobs
  startFetchJob();
  startSheetsJob();

  logger.info('=== Service is running ===');
}

main().catch((err) => {
  logger.error(`Fatal error during startup: ${err.message}`, { stack: err.stack });
  process.exit(1);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received — shutting down');
  await db.destroy();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received — shutting down');
  await db.destroy();
  process.exit(0);
});
