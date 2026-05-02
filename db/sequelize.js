require("dotenv").config();
const { Sequelize } = require("sequelize");

const databaseUrl =
  process.env.DATABASE_URL ||
  "postgres://postgres:postgres@127.0.0.1:5432/postgres";

if (!process.env.DATABASE_URL) {
  console.warn(
    "Warning: DATABASE_URL is not set; using localhost placeholder until you configure .env"
  );
}

const sequelize = new Sequelize(databaseUrl, {
  dialect: "postgres",
  logging: false,
  pool: {
    max: 20,
    min: 0,
    idle: 30000,
    acquire: 10000,
  },
  define: {
    underscored: true,
    timestamps: true,
    updatedAt: false,
  },
});

module.exports = sequelize;
