import { fetchLiveTelemetry, HSK_CONFIG } from "../src/telemetry.mjs";
import { classifyMarketRegime, parsePolicyDirective } from "../src/classifier.mjs";
import { BreakwaterEngine } from "../src/engine.mjs";

// Single shared serverless handler for Vercel /api/[...route] (reuses tested src/ engine cleanly)
const engine = new BreakwaterEngine();

function setHeaders(res) {
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("x-content-type-options", "nosniff");
  res.setHeader("x-frame-options", "DENY");
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-methods", "GET,POST,OPTIONS");
  res.setHeader("access-control-allow-headers", "content-type");
}

export default async function handler(req, res) {
  setHeaders(res);
  if (req.method === "OPTIONS") return res.status(204).end();

  const url = new URL(req.url || "/", "http://localhost");
  const pathname = url.pathname;
  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};

  try {
    if (req.method === "GET" && pathname.endsWith("/health")) {
      return res.status(200).json({
        status: "ok",
        service: "breakwater-hsk-backend",
        chainIds: { mainnet: 177, testnet: 133 },
        pool: HSK_CONFIG.pool030,
        deployments: engine.getDeployments(),
        timestamp: new Date().toISOString()
      });
    }

    if (req.method === "GET" && pathname.endsWith("/telemetry")) {
      const telemetry = await fetchLiveTelemetry();
      return res.status(200).json(telemetry);
    }

    if (req.method === "GET" && pathname.endsWith("/state")) {
      return res.status(200).json(engine.getSnapshot());
    }

    if (req.method === "POST" && pathname.endsWith("/evaluate")) {
      const headline = typeof body.headline === "string" ? body.headline.trim().slice(0, 500) : "";
      const shockMoveBps = Number.isFinite(Number(body.shockMoveBps)) ? Math.max(0, Math.min(5000, Number(body.shockMoveBps))) : 0;
      const rawVol = Number(body.simulatedVolumeUsdt);
      const simulatedVolumeUsdt = Number.isFinite(rawVol) ? Math.max(100, Math.min(10_000_000, rawVol)) : 12000;

      const telemetry = await fetchLiveTelemetry();
      const effectiveSpread = Math.max(telemetry.absSpreadBps, shockMoveBps);
      const classification = await classifyMarketRegime(headline, effectiveSpread);
      const result = engine.evaluateAndAct({ telemetry, classification, simulatedVolumeUsdt, shockMoveBps });
      return res.status(200).json({ telemetry, classification, ...result });
    }

    if (req.method === "POST" && pathname.endsWith("/chat")) {
      const message = typeof body.message === "string" ? body.message.trim().slice(0, 500) : "";
      if (!message) return res.status(400).json({ error: "message is required" });

      const directive = parsePolicyDirective(message, engine.policy);
      let updatedPolicy = engine.policy;
      let actionReceipt = null;
      if (Object.keys(directive.patch).length > 0) updatedPolicy = engine.updatePolicy(directive.patch);
      if (directive.shouldExit) {
        const telemetry = await fetchLiveTelemetry();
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

      return res.status(200).json({ reply, changes: directive.changes, refused: directive.refused, policy: updatedPolicy, actionReceipt, state: snap });
    }

    if (req.method === "POST" && pathname.endsWith("/emergency-exit")) {
      const telemetry = await fetchLiveTelemetry();
      const result = engine.emergencyExit(
        telemetry,
        typeof body.reason === "string" && body.reason.trim() ? body.reason.trim() : undefined
      );
      return res.status(200).json(result);
    }

    return res.status(404).json({ error: `Route not found: ${req.method} ${pathname}` });
  } catch (err) {
    return res.status(400).json({ error: err.message || "Bad request" });
  }
}
