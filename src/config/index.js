require('dotenv').config();

module.exports = {
  wb: {
    apiKey: process.env.WB_API_KEY,
    baseUrl: 'https://common-api.wildberries.ru',
  },
  db: {
    host: process.env.POSTGRES_HOST || 'localhost',
    port: parseInt(process.env.POSTGRES_PORT, 10) || 5432,
    database: process.env.POSTGRES_DB || 'wb_tariffs',
    user: process.env.POSTGRES_USER || 'postgres',
    password: process.env.POSTGRES_PASSWORD,
  },
  google: {
    credentialsPath: process.env.GOOGLE_CREDENTIALS_PATH || './google-credentials.json',
    spreadsheetIds: (process.env.GOOGLE_SPREADSHEET_IDS || '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean),
  },
  cron: {
    wbFetch: process.env.CRON_WB_FETCH || '0 * * * *',
    sheetsUpdate: process.env.CRON_SHEETS_UPDATE || '5 * * * *',
  },
  logLevel: process.env.LOG_LEVEL || 'info',
};
