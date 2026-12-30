/**
 * GYMLIFE Full-Stack Static + API Backend Server (Zero external npm deps)
 * - Loads .env automatically
 * - Serves static assets with full HTTP 206 Range streaming for video files
 * - Exposes backend REST endpoints backed by Supabase:
 *     GET  /api/health      -> server & Supabase status
 *     GET  /api/config      -> public browser config (SUPABASE_URL + ANON_KEY only)
 *     POST /api/contact     -> saves contact form messages into Supabase
 *     POST /api/newsletter  -> saves newsletter signups into Supabase
 */

const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname);

// Minimal built-in .env loader (no dotenv package required)
function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(ROOT, ".env"));
loadEnvFile(path.join(ROOT, ".env.local"));

const PORT = Number(process.env.PORT || 3000);
const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

function isSupabaseConfigured() {
  return Boolean(
    SUPABASE_URL &&
      SUPABASE_ANON_KEY &&
      !SUPABASE_URL.includes("YOUR_PROJECT_ID") &&
      !SUPABASE_ANON_KEY.includes("YOUR_SUPABASE_ANON")
  );
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".sql": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8"
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 1024 * 64) {
  return new Promise((resolve, reject) => {
    let raw = "";
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      raw += chunk.toString("utf8");
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

async function supabaseInsert(table, row) {
  const apiKey = SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY;
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${encodeURIComponent(table)}`, {
    method: "POST",
    headers: {
      apikey: apiKey,
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal"
    },
    body: JSON.stringify(row)
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    const err = new Error(errText || `Supabase HTTP ${response.status}`);
    err.status = response.status;
    throw err;
  }
}

async function handleApi(req, res, pathname) {
  // CORS preflight support
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type,Authorization"
    });
    res.end();
    return;
  }

  // Health Check
  if (pathname === "/api/health" && req.method === "GET") {
    sendJson(res, 200, {
      ok: true,
      service: "GYMLIFE Backend",
      supabaseConfigured: isSupabaseConfigured(),
      timestamp: new Date().toISOString()
    });
    return;
  }

  // Public Supabase Config for Browser SDK (never exposes SERVICE_ROLE_KEY)
  if (pathname === "/api/config" && req.method === "GET") {
    sendJson(res, 200, {
      configured: isSupabaseConfigured(),
      supabaseUrl: isSupabaseConfigured() ? SUPABASE_URL : "",
      supabaseAnonKey: isSupabaseConfigured() ? SUPABASE_ANON_KEY : ""
    });
    return;
  }

  // Contact Form Endpoint
  if (pathname === "/api/contact" && req.method === "POST") {
    try {
      const body = await readJsonBody(req);
      const name = String(body.name || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const phoneOrWebsite = String(body.phoneOrWebsite || body.website || "").trim();
      const message = String(body.message || "").trim();

      if (!name || !email || !email.includes("@") || !message) {
        sendJson(res, 400, { ok: false, error: "Name, valid email, and message are required." });
        return;
      }

      if (!isSupabaseConfigured()) {
        sendJson(res, 200, {
          ok: true,
          mode: "local",
          message: "Received locally (add Supabase credentials to .env to persist in database)."
        });
        return;
      }

      await supabaseInsert("contact_messages", {
        name,
        email,
        phone_or_website: phoneOrWebsite,
        message
      });

      sendJson(res, 201, {
        ok: true,
        mode: "supabase",
        message: "Message saved to Supabase database!"
      });
    } catch (err) {
      sendJson(res, 500, { ok: false, error: err.message || "Failed to save contact message." });
    }
    return;
  }

  // Newsletter Endpoint
  if (pathname === "/api/newsletter" && req.method === "POST") {
    try {
      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      if (!email || !email.includes("@")) {
        sendJson(res, 400, { ok: false, error: "Please enter a valid email address." });
        return;
      }

      if (!isSupabaseConfigured()) {
        sendJson(res, 200, {
          ok: true,
          mode: "local",
          message: "Subscribed locally (add Supabase credentials to .env to persist in database)."
        });
        return;
      }

      try {
        await supabaseInsert("newsletter_subscribers", { email });
      } catch (err) {
        // Ignore duplicate email conflict (Postgres 23505 / HTTP 409)
        if (err.status === 409 || String(err.message).includes("23505")) {
          sendJson(res, 200, {
            ok: true,
            mode: "supabase",
            message: "You are already subscribed!"
          });
          return;
        }
        throw err;
      }

      sendJson(res, 201, {
        ok: true,
        mode: "supabase",
        message: "Subscribed successfully!"
      });
    } catch (err) {
      sendJson(res, 500, { ok: false, error: err.message || "Failed to subscribe." });
    }
    return;
  }

  sendJson(res, 404, { ok: false, error: "API route not found" });
}

function serveStaticFile(req, res, pathname) {
  let safePath = path.normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, "");
  if (safePath === "/" || safePath === "\\") {
    safePath = "/index.html";
  }

  // Block sensitive dotfiles like .env from being served statically
  const baseName = path.basename(safePath).toLowerCase();
  if (baseName.startsWith(".env") || safePath.includes(`${path.sep}.git`)) {
    res.writeHead(403, { "Content-Type": "text/plain" });
    res.end("403 Forbidden");
    return;
  }

  const filePath = path.join(ROOT, safePath);
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403, { "Content-Type": "text/plain" });
    res.end("403 Forbidden");
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("404 Not Found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    const total = stats.size;
    const range = req.headers.range;

    // Proper HTTP 206 Partial Content support for smooth MP4/WebM streaming
    if (range && (ext === ".mp4" || ext === ".webm")) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : total - 1;

      if (Number.isNaN(start) || Number.isNaN(end) || start > end || end >= total) {
        res.writeHead(416, { "Content-Range": `bytes */${total}` });
        res.end();
        return;
      }

      const chunkSize = end - start + 1;
      res.writeHead(206, {
        "Content-Range": `bytes ${start}-${end}/${total}`,
        "Accept-Ranges": "bytes",
        "Content-Length": chunkSize,
        "Content-Type": contentType,
        "Cache-Control": "no-cache"
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": total,
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-cache"
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const pathname = (req.url || "/").split("?")[0];
  if (pathname.startsWith("/api/")) {
    handleApi(req, res, pathname);
    return;
  }
  serveStaticFile(req, res, pathname);
});

server.listen(PORT, () => {
  console.log(`\n========================================`);
  console.log(`🏋️  GYMLIFE Full-Stack Server Running!`);
  console.log(`📡  Local URL: http://localhost:${PORT}`);
  console.log(`🗄️  Supabase:  ${isSupabaseConfigured() ? "CONNECTED" : "WAITING FOR .env CREDENTIALS"}`);
  console.log(`========================================\n`);
});
