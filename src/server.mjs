import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fetchLiveTelemetry } from "./telemetry.mjs";
import { BreakwaterEngine } from "./engine.mjs";
import { handleApiRequest, MAX_BODY_BYTES, SECURITY_HEADERS } from "./routes.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, "..", "dist");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json; charset=utf-8"
};

async function readRawBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) {
      const err = new Error("Request body too large");
      err.statusCode = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  return chunks.length ? Buffer.concat(chunks).toString("utf8") : "";
}

export function createBreakwaterServer({ telemetryProvider = fetchLiveTelemetry } = {}) {
  const engine = new BreakwaterEngine();

  return http.createServer(async (req, res) => {
    if (req.method === "OPTIONS") {
      res.writeHead(204, SECURITY_HEADERS);
      return res.end();
    }

    const url = new URL(req.url || "/", "http://localhost");
    const pathname = url.pathname;

    if (pathname.startsWith("/api/")) {
      try {
        const rawBody = req.method === "POST" ? await readRawBody(req) : "";
        const { status, data } = await handleApiRequest({
          method: req.method,
          pathname,
          rawBody,
          engine,
          telemetryProvider
        });
        res.writeHead(status, SECURITY_HEADERS);
        return res.end(JSON.stringify(data));
      } catch (err) {
        res.writeHead(err.statusCode || 400, SECURITY_HEADERS);
        return res.end(JSON.stringify({ error: err.message || "Bad request" }));
      }
    }

    // Serve built Vite SPA (dist/) for non-API GET routes when dist/index.html exists
    if (req.method === "GET" && fs.existsSync(path.join(DIST_DIR, "index.html"))) {
      const cleanRel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
      const candidate = path.resolve(DIST_DIR, cleanRel);
      const filePath =
        candidate.startsWith(DIST_DIR) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()
          ? candidate
          : path.join(DIST_DIR, "index.html");
      const ext = path.extname(filePath);
      res.writeHead(200, {
        "content-type": MIME[ext] || "application/octet-stream",
        "x-content-type-options": "nosniff",
        "x-frame-options": "DENY"
      });
      return fs.createReadStream(filePath).pipe(res);
    }

    res.writeHead(404, SECURITY_HEADERS);
    return res.end(JSON.stringify({ error: `Route not found: ${req.method} ${pathname}` }));
  });
}

if (process.argv[1] && new URL(`file:///${process.argv[1].replace(/\\/g, "/")}`).href === import.meta.url) {
  const port = Number(process.env.PORT || 3001);
  const server = createBreakwaterServer();
  server.listen(port, () => {
    console.log(`Breakwater backend listening on http://localhost:${port}`);
  });
}
