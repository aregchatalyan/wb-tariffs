const { google } = require('googleapis');
const fs = require('fs');
const path = require('path');
const config = require('../config');
const db = require('../db/knex');
const logger = require('../utils/logger');

const SHEET_NAME = 'stocks_coefs';

const HEADERS = [
  'Дата',
  'Склад',
  'Базовая ставка доставки',
  'Ставка доставки за литр',
  'Базовая ставка хранения',
  'Ставка хранения за литр',
  'Выражение (доставка+хранение)',
  'Следующее изменение тарифа',
  'Максимальная дата действия',
];

/** Build an authenticated Google Sheets client from the service account file. */
async function getAuthClient() {
  const credPath = path.resolve(config.google.credentialsPath);
  const credentials = JSON.parse(fs.readFileSync(credPath, 'utf-8'));

  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  return auth.getClient();
}

/** Fetch today's tariffs from DB sorted by box_delivery_base ascending. */
async function getTodayTariffs() {
  const today = new Date().toISOString().split('T')[0];
  return db('wb_tariffs')
    .where('tariff_date', today)
    .orderBy('box_delivery_base', 'asc')
    .select();
}

/** Format a Date-like value to a readable string, or return as-is if already a string. */
function fmt(value) {
  if (!value) return '';
  if (value instanceof Date) return value.toISOString().replace('T', ' ').slice(0, 19);
  return String(value);
}

/**
 * Write tariff data to a single spreadsheet.
 * Clears the target sheet first, then writes headers + data rows.
 */
async function updateSpreadsheet(auth, spreadsheetId, tariffs) {
  const sheets = google.sheets({ version: 'v4', auth });

  const rows = tariffs.map((t) => [
    fmt(t.tariff_date),
    t.warehouse_name,
    t.box_delivery_base,
    t.box_delivery_liter,
    t.box_storage_base,
    t.box_storage_liter,
    t.box_delivery_and_storage_expr ?? '',
    fmt(t.dt_next_box),
    fmt(t.dt_till_max),
  ]);

  const values = [HEADERS, ...rows];

  // Clear previous data
  await sheets.spreadsheets.values.clear({
    spreadsheetId,
    range: `${SHEET_NAME}!A1:Z`,
  });

  // Write new data
  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `${SHEET_NAME}!A1`,
    valueInputOption: 'RAW',
    requestBody: { values },
  });

  logger.info(`Updated spreadsheet ${spreadsheetId}: ${rows.length} rows written`);
}

/**
 * Update all configured Google Spreadsheets with today's tariff data.
 */
async function updateAllSheets() {
  if (!config.google.spreadsheetIds.length) {
    logger.warn('GOOGLE_SPREADSHEET_IDS is not configured — skipping Sheets update');
    return;
  }

  const tariffs = await getTodayTariffs();

  if (!tariffs.length) {
    logger.warn('No tariff data for today in DB — skipping Sheets update');
    return;
  }

  let auth;
  try {
    auth = await getAuthClient();
  } catch (err) {
    logger.error(`Failed to authenticate with Google: ${err.message}`);
    return;
  }

  for (const spreadsheetId of config.google.spreadsheetIds) {
    try {
      await updateSpreadsheet(auth, spreadsheetId, tariffs);
    } catch (err) {
      logger.error(`Failed to update spreadsheet ${spreadsheetId}: ${err.message}`);
    }
  }
}

module.exports = { updateAllSheets };
