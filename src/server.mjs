import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fetchLiveTelemetry, HSK_CONFIG } from "./telemetry.mjs";
import { classifyMarketRegime, parsePolicyDirective } from "./classifier.mjs";
import { BreakwaterEngine } from "./engine.mjs";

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
const MAX_BODY_BYTES = 64 * 1024;

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type"
  });
  res.end(body);
}

async function readJsonBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) throw new Error("Request body too large");
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export function createBreakwaterServer({ telemetryProvider = fetchLiveTelemetry } = {}) {
  const engine = new BreakwaterEngine();

  return http.createServer(async (req, res) => {
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET,POST,OPTIONS",
        "access-control-allow-headers": "content-type"
      });
      return res.end();
    }

    const url = new URL(req.url || "/", "http://localhost");
    const pathname = url.pathname;

    try {
      if (req.method === "GET" && pathname === "/api/health") {
        return sendJson(res, 200, {
          status: "ok",
          service: "breakwater-hsk-backend",
          chainIds: { mainnet: 177, testnet: 133 },
          pool: HSK_CONFIG.pool030,
          deployments: engine.getDeployments(),
          timestamp: new Date().toISOString()
        });
      }

      if (req.method === "GET" && pathname === "/api/telemetry") {
        const telemetry = await telemetryProvider();
        return sendJson(res, 200, telemetry);
      }

      if (req.method === "GET" && pathname === "/api/state") {
        return sendJson(res, 200, engine.getSnapshot());
      }

      if (req.method === "POST" && pathname === "/api/evaluate") {
        const body = await readJsonBody(req);
        const headline = typeof body.headline === "string" ? body.headline.trim().slice(0, 500) : "";
        const shockMoveBps = Number.isFinite(Number(body.shockMoveBps)) ? Math.max(0, Math.min(5000, Number(body.shockMoveBps))) : 0;
        const rawVol = Number(body.simulatedVolumeUsdt);
        const simulatedVolumeUsdt = Number.isFinite(rawVol) ? Math.max(100, Math.min(10_000_000, rawVol)) : 12000;

        const telemetry = await telemetryProvider();
        const effectiveSpread = Math.max(telemetry.absSpreadBps, shockMoveBps);
        const classification = await classifyMarketRegime(headline, effectiveSpread);
        const result = engine.evaluateAndAct({
          telemetry,
          classification,
          simulatedVolumeUsdt,
          shockMoveBps
        });

        return sendJson(res, 200, { telemetry, classification, ...result });
      }

      if (req.method === "POST" && pathname === "/api/chat") {
        const body = await readJsonBody(req);
        const message = typeof body.message === "string" ? body.message.trim().slice(0, 500) : "";
        if (!message) return sendJson(res, 400, { error: "message is required" });

        const directive = parsePolicyDirective(message, engine.policy);
        let updatedPolicy = engine.policy;
        let actionReceipt = null;

        if (Object.keys(directive.patch).length > 0) {
          updatedPolicy = engine.updatePolicy(directive.patch);
        }

        if (directive.shouldExit) {
          const telemetry = await telemetryProvider();
          actionReceipt = engine.emergencyExit(telemetry, `Conversational exit command: "${message}"`).receipt;
        }

        const snap = engine.getSnapshot();
        const refusalNote = directive.refused.length > 0 ? ` REFUSED BY ON-CHAIN GUARDRAIL: ${directive.refused.join("; ")}.` : "";
        const reply = actionReceipt
          ? `Executed immediate unwind to 100% USDT (${actionReceipt.reconciliationHash.slice(0, 12)}...). Current USDT: $${snap.position.usdtBalance}.${refusalNote}`
          : directive.changes.length > 0
            ? `Updated on-chain risk policy: ${directive.changes.join(", ")}. Active regime: ${snap.position.regime}, Fees earned: $${snap.position.feesEarnedUsdt}, LVR saved: $${snap.position.lvrSavedUsdt}.${refusalNote}`
            : directive.refused.length > 0
              ? `Policy unchanged.${refusalNote}`
              : `Vault status: ${snap.position.regime} (${snap.position.inPool ? `ticks ${snap.position.tickLower}..${snap.position.tickUpper}` : "100% USDT safety mode"}). USDT: $${snap.position.usdtBalance}, WHSK: ${snap.position.whskBalance}, Fees: $${snap.position.feesEarnedUsdt}, LVR saved: $${snap.position.lvrSavedUsdt}.`;

        return sendJson(res, 200, {
          reply,
          changes: directive.changes,
          refused: directive.refused,
          policy: updatedPolicy,
          actionReceipt,
          state: snap
        });
      }

      if (req.method === "POST" && pathname === "/api/emergency-exit") {
        const body = await readJsonBody(req);
        const telemetry = await telemetryProvider();
        const result = engine.emergencyExit(
          telemetry,
          typeof body.reason === "string" && body.reason.trim() ? body.reason.trim() : undefined
        );
        return sendJson(res, 200, result);
      }

      // Serve built Vite SPA (dist/) for non-API GET routes when dist/index.html exists
      if (req.method === "GET" && !pathname.startsWith("/api/") && fs.existsSync(path.join(DIST_DIR, "index.html"))) {
        const cleanRel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
        const candidate = path.resolve(DIST_DIR, cleanRel);
        const filePath = candidate.startsWith(DIST_DIR) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()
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

      return sendJson(res, 404, { error: `Route not found: ${req.method} ${pathname}` });
    } catch (err) {
      return sendJson(res, 400, { error: err.message || "Bad request" });
    }
  });
}

// Start server when executed directly
if (process.argv[1] && new URL(`file:///${process.argv[1].replace(/\\/g, "/")}`).href === import.meta.url) {
  const port = Number(process.env.PORT || 3001);
  const server = createBreakwaterServer();
  server.listen(port, () => {
    console.log(`Breakwater backend listening on http://localhost:${port}`);
  });
}
