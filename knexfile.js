require('dotenv').config();

const connection = {
  host: process.env.POSTGRES_HOST || 'localhost',
  port: parseInt(process.env.POSTGRES_PORT, 10) || 5432,
  database: process.env.POSTGRES_DB || 'wb_tariffs',
  user: process.env.POSTGRES_USER || 'postgres',
  password: process.env.POSTGRES_PASSWORD,
};

module.exports = {
  development: {
    client: 'pg',
    connection,
    migrations: { directory: './migrations' },
  },
  production: {
    client: 'pg',
    connection,
    migrations: { directory: './migrations' },
  },
};
