const { Pool } = require("pg");
require("dotenv").config();

// Pool = conjunto de conexiones reutilizables para PostgreSQL.
const pool = new Pool({
  // DATABASE_URL se define en .env
  connectionString: process.env.DATABASE_URL,
  // En produccion suele requerirse SSL; en desarrollo local no.
  ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false
});

// Manejo de errores inesperados de conexion.
pool.on("error", (err) => {
  console.error("Error inesperado en el cliente de PostgreSQL:", err.message);
});

module.exports = pool;
