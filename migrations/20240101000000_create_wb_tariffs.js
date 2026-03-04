/**
 * Table: wb_tariffs
 *
 * Stores WB box tariff data per warehouse per day.
 * Hourly fetches upsert into this table — the day's record is always current.
 *
 * Columns mirror the WB API response for /api/v1/tariffs/box:
 *   boxDeliveryBase     — base delivery rate (coefficient used for sorting)
 *   boxDeliveryLiter    — per-litre delivery surcharge
 *   boxStorageBase      — base storage rate
 *   boxStorageLiter     — per-litre storage surcharge
 *   boxDeliveryAndStorageExpr — raw expression string from WB
 *   dtNextBox / dtTillMax    — validity window from WB
 */
exports.up = function (knex) {
  return knex.schema.createTable('wb_tariffs', (table) => {
    table.increments('id').primary();
    table.date('tariff_date').notNullable().comment('Calendar day this record belongs to');
    table.string('warehouse_name', 255).notNullable();
    table.text('box_delivery_and_storage_expr').nullable();
    table.decimal('box_delivery_base', 10, 4).nullable();
    table.decimal('box_delivery_liter', 10, 4).nullable();
    table.decimal('box_storage_base', 10, 4).nullable();
    table.decimal('box_storage_liter', 10, 4).nullable();
    table.timestamp('dt_next_box').nullable();
    table.timestamp('dt_till_max').nullable();
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    // One row per (day, warehouse) — hourly updates overwrite via upsert
    table.unique(['tariff_date', 'warehouse_name']);
    table.index('tariff_date');
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists('wb_tariffs');
};
