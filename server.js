require("dotenv").config();

// Modulos nativos de Node + conexion a PostgreSQL.
const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const pool = require("./db/connection");

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;

// Tabla simple para resolver Content-Type al servir archivos estaticos.
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".ico": "image/x-icon"
};

// ─── Migrations ──────────────────────────────────────────────────────────────

// Crea tablas si no existen y siembra un usuario admin inicial.
async function runMigrations() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS projects (
      id        SERIAL PRIMARY KEY,
      title     TEXT        NOT NULL,
      description TEXT,
      technologies TEXT[]   DEFAULT '{}',
      url       TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

    const seedUser = process.env.ADMIN_USER || "admin";
    const seedPass = process.env.ADMIN_PASSWORD || "1234";
    const seedHash = hashPassword(seedPass);

    await pool.query(
      `INSERT INTO users (username, password_hash)
       VALUES ($1, $2)
       ON CONFLICT (username) DO NOTHING`,
      [seedUser, seedHash]
    );

  console.log("Base de datos lista.");
}

  // Genera hash con salt para almacenar passwords de forma segura.
  function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.scryptSync(password, salt, 64).toString("hex");
    return `${salt}:${hash}`;
  }

  // Compara password en texto plano contra hash guardado.
  function verifyPassword(password, stored) {
    const [salt, hash] = String(stored).split(":");
    if (!salt || !hash) return false;

    const storedBuffer = Buffer.from(hash, "hex");
    const checkBuffer = Buffer.from(crypto.scryptSync(password, salt, 64).toString("hex"), "hex");

    if (storedBuffer.length !== checkBuffer.length) return false;
    return crypto.timingSafeEqual(storedBuffer, checkBuffer);
  }

// ─── API helpers ─────────────────────────────────────────────────────────────

// Respuesta JSON estandarizada.
function json(res, statusCode, body) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

// Lee y parsea el body JSON de requests POST/PUT.
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => { raw += chunk; });
    req.on("end", () => {
      try {
        resolve(raw.length ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("JSON invalido"));
      }
    });
    req.on("error", reject);
  });
}

// Convierte segmento de URL en numero entero (id).
function parseId(segment) {
  const id = parseInt(segment, 10);
  return Number.isFinite(id) ? id : null;
}

// ─── Route handlers ──────────────────────────────────────────────────────────

// GET /api/projects
async function handleGetProjects(res) {
  const result = await pool.query(
    "SELECT * FROM projects ORDER BY created_at DESC"
  );
  json(res, 200, result.rows);
}

// POST /api/projects
async function handleCreateProject(req, res) {
  const body = await readBody(req);
  const { title, description = "", technologies = [], url = "" } = body;

  if (!title || typeof title !== "string" || title.trim() === "") {
    return json(res, 400, { error: "El campo title es obligatorio" });
  }

  const techs = Array.isArray(technologies)
    ? technologies.map(String)
    : [];

  const result = await pool.query(
    `INSERT INTO projects (title, description, technologies, url)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [title.trim(), description.trim(), techs, url.trim()]
  );

  json(res, 201, result.rows[0]);
}

// PUT /api/projects/:id
async function handleUpdateProject(req, res, id) {
  const body = await readBody(req);
  const { title, description = "", technologies = [], url = "" } = body;

  if (!title || typeof title !== "string" || title.trim() === "") {
    return json(res, 400, { error: "El campo title es obligatorio" });
  }

  const techs = Array.isArray(technologies)
    ? technologies.map(String)
    : [];

  const result = await pool.query(
    `UPDATE projects
     SET title=$1, description=$2, technologies=$3, url=$4
     WHERE id=$5 RETURNING *`,
    [title.trim(), description.trim(), techs, url.trim(), id]
  );

  if (result.rowCount === 0) {
    return json(res, 404, { error: "Proyecto no encontrado" });
  }

  json(res, 200, result.rows[0]);
}

// DELETE /api/projects/:id
async function handleDeleteProject(res, id) {
  const result = await pool.query(
    "DELETE FROM projects WHERE id=$1", [id]
  );

  if (result.rowCount === 0) {
    return json(res, 404, { error: "Proyecto no encontrado" });
  }

  json(res, 200, { deleted: id });
}

// Helper para consumir APIs externas via HTTPS desde el servidor.
function httpsGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (response) => {
      let raw = "";
      response.on("data", (chunk) => { raw += chunk; });
      response.on("end", () => {
        try { resolve(JSON.parse(raw)); }
        catch { reject(new Error("Respuesta invalida de API externa")); }
      });
    }).on("error", reject);
  });
}

// Parametros del clima configurables por variables de entorno.
const WEATHER_CITY = process.env.WEATHER_CITY || "Cartago";
const WEATHER_COUNTRY = process.env.WEATHER_COUNTRY || "CR";

// GET /api/weather: geocodifica ciudad y luego consulta clima actual.
async function handleWeather(res) {
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(WEATHER_CITY)}&count=10&language=es&format=json`;
  const geoData = await httpsGet(geoUrl);

  if (!geoData.results || geoData.results.length === 0) {
    return json(res, 404, { error: `Ciudad '${WEATHER_CITY}' no encontrada` });
  }

  const city = geoData.results.find((r) => r.country_code === WEATHER_COUNTRY) || geoData.results[0];
  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${city.latitude}&longitude=${city.longitude}&current=temperature_2m,wind_speed_10m,weather_code&timezone=auto`;
  const weatherData = await httpsGet(weatherUrl);

  if (!weatherData.current) {
    return json(res, 502, { error: "Sin datos de clima disponibles" });
  }

  json(res, 200, {
    city: `${city.name}, ${city.country}`,
    temperature: weatherData.current.temperature_2m,
    wind: weatherData.current.wind_speed_10m,
    code: weatherData.current.weather_code
  });
}

// POST /api/auth/login: valida usuario y password contra tabla users.
async function handleLogin(req, res) {
  const body = await readBody(req);
  const username = String(body.username || "").trim();
  const password = String(body.password || "");

  if (!username || !password) {
    return json(res, 400, { error: "Usuario y password son obligatorios" });
  }

  const result = await pool.query(
    "SELECT id, username, password_hash FROM users WHERE username = $1",
    [username]
  );

  if (result.rowCount === 0) {
    return json(res, 401, { error: "Credenciales invalidas" });
  }

  const user = result.rows[0];
  const isValid = verifyPassword(password, user.password_hash);
  if (!isValid) {
    return json(res, 401, { error: "Credenciales invalidas" });
  }

  json(res, 200, { id: user.id, username: user.username });
}

// ─── Static file serving ─────────────────────────────────────────────────────

// Sirve archivos del frontend (HTML, CSS, JS, imagenes, etc.).
function sendFile(res, filePath) {
  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("404 - Archivo no encontrado");
      return;
    }

    const extension = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[extension] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": contentType });
    res.end(data);
  });
}

// ─── Main router ─────────────────────────────────────────────────────────────

// Definicion de rutas API soportadas.
const API_PROJECTS = /^\/api\/projects(\/(\d+))?$/;
const API_AUTH_LOGIN = "/api/auth/login";
const API_WEATHER = "/api/weather";

// Router principal del servidor HTTP.
const server = http.createServer(async (req, res) => {
  const { method, url } = req;
  const pathname = url.split("?")[0];
  const match = pathname.match(API_PROJECTS);

  if (pathname === API_WEATHER) {
    try {
      if (method === "GET") return await handleWeather(res);
      return json(res, 405, { error: "Metodo no permitido" });
    } catch (err) {
      console.error(err);
      return json(res, 502, { error: "No se pudo obtener el clima" });
    }
  }

  if (pathname === API_AUTH_LOGIN) {
    try {
      if (method === "POST") return await handleLogin(req, res);
      return json(res, 405, { error: "Metodo no permitido" });
    } catch (err) {
      console.error(err);
      return json(res, 500, { error: "Error interno del servidor" });
    }
  }

  if (match) {
    const id = match[2] ? parseId(match[2]) : null;

    try {
      if (method === "GET" && !id) return await handleGetProjects(res);
      if (method === "POST" && !id) return await handleCreateProject(req, res);

      if (!id) return json(res, 400, { error: "ID requerido" });

      if (method === "PUT") return await handleUpdateProject(req, res, id);
      if (method === "DELETE") return await handleDeleteProject(res, id);

      json(res, 405, { error: "Metodo no permitido" });
    } catch (err) {
      console.error(err);
      json(res, 500, { error: "Error interno del servidor" });
    }
    return;
  }

  const cleanPath = pathname === "/" ? "/index.html" : pathname;
  const resolvedPath = path.normalize(path.join(ROOT, cleanPath));

  // Proteccion basica contra path traversal.
  if (!resolvedPath.startsWith(ROOT + path.sep) && resolvedPath !== ROOT) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("403 - Acceso denegado");
    return;
  }

  sendFile(res, resolvedPath);
});

// ─── Startup ─────────────────────────────────────────────────────────────────

// Arranque: primero migraciones, luego levantar servidor.
runMigrations()
  .then(() => {
    server.listen(PORT, () => {
      console.log(`Servidor activo en http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("No se pudo conectar a PostgreSQL:", err.message);
    console.error("Asegurate de tener DATABASE_URL en tu archivo .env");
    process.exit(1);
  });