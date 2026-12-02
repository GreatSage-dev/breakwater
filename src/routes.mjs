import { fetchLiveTelemetry, HSK_CONFIG } from "./telemetry.mjs";
import { classifyMarketRegime, parsePolicyDirective } from "./classifier.mjs";

export const MAX_BODY_BYTES = 64 * 1024;

export const SECURITY_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "content-type"
};

function parseBodySafely(rawBody) {
  if (rawBody === undefined || rawBody === null || rawBody === "") return {};
  if (typeof rawBody === "string") {
    if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
      const err = new Error("Request body too large");
      err.statusCode = 413;
      throw err;
    }
    try {
      return JSON.parse(rawBody);
    } catch {
      const err = new Error("Malformed JSON request body");
      err.statusCode = 400;
      throw err;
    }
  }
  if (typeof rawBody === "object") {
    if (Buffer.byteLength(JSON.stringify(rawBody), "utf8") > MAX_BODY_BYTES) {
      const err = new Error("Request body too large");
      err.statusCode = 413;
      throw err;
    }
    return rawBody;
  }
  return {};
}

// Re-syncs optional client-carried policy across stateless Vercel lambda instances,
// while strictly re-validating every bound against BreakwaterVault.sol hard limits.
function syncValidatedPolicy(engine, candidate) {
  if (!candidate || typeof candidate !== "object") return;
  const patch = {};
  for (const key of ["maxSlippageBps", "divergenceCircuitBreakerBps", "cooldownSeconds", "targetHalfWidthTicks"]) {
    if (Number.isFinite(Number(candidate[key]))) patch[key] = Number(candidate[key]);
  }
  if (Object.keys(patch).length > 0) engine.updatePolicy(patch);
}

// Single shared API router called by both Node local server (src/server.mjs) and Vercel serverless (api/[route].mjs).
export async function handleApiRequest({ method, pathname, rawBody, engine, telemetryProvider = fetchLiveTelemetry }) {
  try {
    if (method === "GET" && pathname.endsWith("/health")) {
      return {
        status: 200,
        data: {
          status: "ok",
          service: "breakwater-hsk-backend",
          chainIds: { mainnet: 177, testnet: 133 },
          pool: HSK_CONFIG.pool030,
          deployments: engine.getDeployments(),
          timestamp: new Date().toISOString()
        }
      };
    }

    if (method === "GET" && pathname.endsWith("/telemetry")) {
      const telemetry = await telemetryProvider();
      return { status: 200, data: telemetry };
    }

    if (method === "GET" && pathname.endsWith("/state")) {
      return { status: 200, data: engine.getSnapshot() };
    }

    if (method === "POST" && pathname.endsWith("/evaluate")) {
      const body = parseBodySafely(rawBody);
      syncValidatedPolicy(engine, body.policy);

      const headline = typeof body.headline === "string" ? body.headline.trim().slice(0, 500) : "";
      const shockMoveBps = Number.isFinite(Number(body.shockMoveBps))
        ? Math.max(0, Math.min(5000, Number(body.shockMoveBps)))
        : 0;
      const overrideSpreadBps =
        body.overrideSpreadBps !== undefined && body.overrideSpreadBps !== null && Number.isFinite(Number(body.overrideSpreadBps))
          ? Math.max(0, Math.min(5000, Number(body.overrideSpreadBps)))
          : null;
      const rawVol = Number(body.simulatedVolumeUsdt);
      const simulatedVolumeUsdt = Number.isFinite(rawVol) ? Math.max(100, Math.min(10_000_000, rawVol)) : 12000;

      const telemetry = await telemetryProvider();
      const baseSpread = overrideSpreadBps !== null ? overrideSpreadBps : telemetry.absSpreadBps;
      const effectiveSpread = Math.max(baseSpread, shockMoveBps);
      const classification = await classifyMarketRegime(headline, effectiveSpread);
      const result = engine.evaluateAndAct({
        telemetry,
        classification,
        simulatedVolumeUsdt,
        shockMoveBps,
        overrideSpreadBps
      });

      return { status: 200, data: { telemetry, classification, ...result } };
    }

    if (method === "POST" && pathname.endsWith("/chat")) {
      const body = parseBodySafely(rawBody);
      syncValidatedPolicy(engine, body.policy);

      const message = typeof body.message === "string" ? body.message.trim().slice(0, 500) : "";
      if (!message) return { status: 400, data: { error: "message is required" } };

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

      return {
        status: 200,
        data: {
          reply,
          changes: directive.changes,
          refused: directive.refused,
          policy: updatedPolicy,
          actionReceipt,
          state: snap
        }
      };
    }

    if (method === "POST" && pathname.endsWith("/emergency-exit")) {
      const body = parseBodySafely(rawBody);
      syncValidatedPolicy(engine, body.policy);
      const telemetry = await telemetryProvider();
      const reason = typeof body.reason === "string" && body.reason.trim() ? body.reason.trim().slice(0, 500) : undefined;
      const result = engine.emergencyExit(telemetry, reason);
      return { status: 200, data: result };
    }

    return { status: 404, data: { error: `Route not found: ${method} ${pathname}` } };
  } catch (err) {
    return { status: err.statusCode || 400, data: { error: err.message || "Bad request" } };
  }
}
