const axios = require('axios');
const config = require('../config');
const db = require('../db/knex');
const logger = require('../utils/logger');

/**
 * Fetch box tariffs from WB API.
 * @param {string} [date] - Optional date string YYYY-MM-DD. Defaults to today.
 * @returns {Promise<{warehouseList: Array, dtNextBox: string, dtTillMax: string}>}
 */
async function fetchBoxTariffs(date) {
  const params = {};
  if (date) params.date = date;

  const response = await axios.get(`${config.wb.baseUrl}/api/v1/tariffs/box`, {
    headers: {
      Authorization: config.wb.apiKey,
    },
    params,
    timeout: 15_000,
  });

  // WB wraps the payload in response.data
  return response.data.response.data;
}

/**
 * Persist tariff data to the database.
 * Uses upsert: if a record for (tariff_date, warehouse_name) already exists
 * it will be updated with the latest values (hourly refresh within a day).
 */
async function saveTariffs(data) {
  const { warehouseList, dtNextBox, dtTillMax } = data;
  const today = new Date().toISOString().split('T')[0];
  const now = new Date();

  const records = warehouseList.map((w) => ({
    tariff_date: today,
    warehouse_name: w.warehouseName,
    box_delivery_and_storage_expr: w.boxDeliveryAndStorageExpr ?? null,
    box_delivery_base: w.boxDeliveryBase ?? null,
    box_delivery_liter: w.boxDeliveryLiter ?? null,
    box_storage_base: w.boxStorageBase ?? null,
    box_storage_liter: w.boxStorageLiter ?? null,
    dt_next_box: dtNextBox ? new Date(dtNextBox) : null,
    dt_till_max: dtTillMax ? new Date(dtTillMax) : null,
    created_at: now,
    updated_at: now,
  }));

  await db('wb_tariffs')
    .insert(records)
    .onConflict(['tariff_date', 'warehouse_name'])
    .merge([
      'box_delivery_and_storage_expr',
      'box_delivery_base',
      'box_delivery_liter',
      'box_storage_base',
      'box_storage_liter',
      'dt_next_box',
      'dt_till_max',
      'updated_at',
    ]);

  logger.info(`Saved/updated ${records.length} tariff records for ${today}`);
}

module.exports = { fetchBoxTariffs, saveTariffs };
