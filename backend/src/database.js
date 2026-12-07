import { Sequelize } from "sequelize";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
  throw new Error(
    "Defina DATABASE_URL com a URL de conexão do PostgreSQL no ambiente ou em backend/.env.",
  );
}

let connectionUrl;
try {
  connectionUrl = new URL(databaseUrl);
} catch {
  throw new Error(
    "DATABASE_URL deve ser uma URL de conexão PostgreSQL válida.",
  );
}

if (!["postgres:", "postgresql:"].includes(connectionUrl.protocol)) {
  throw new Error(
    "DATABASE_URL deve começar com postgres:// ou postgresql://.",
  );
}

const useSsl = process.env.DB_SSL ? process.env.DB_SSL === "true" : true;

const sequelize = new Sequelize(databaseUrl, {
  dialect: "postgres",
  logging: false,
  dialectOptions: useSsl ? { ssl: { rejectUnauthorized: true } } : {},
});

export default sequelize;
