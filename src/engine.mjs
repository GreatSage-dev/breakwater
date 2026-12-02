import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEPLOYMENTS_PATH = path.join(__dirname, "..", "data", "deployments.json");

const USDT_SCALE = 1_000_000n; // 6-decimal integer accounting

export function formatUsdt6(amount6) {
  const neg = amount6 < 0n;
  const abs = neg ? -amount6 : amount6;
  const whole = abs / USDT_SCALE;
  const frac = (abs % USDT_SCALE).toString().padStart(6, "0");
  return `${neg ? "-" : ""}${whole}.${frac}`;
}

function sha256Hex(payload) {
  return "0x" + crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

// Deterministic concentrated-liquidity capital efficiency multiplier (bps, 10000 = 1.0x).
// Tighter halfWidthTicks concentrates capital around spot, multiplying fee share vs full-range LP.
export function computeFeeMultiplierBps(halfWidthTicks) {
  if (halfWidthTicks <= 60) return 48000;  // 4.8x
  if (halfWidthTicks <= 120) return 41000; // 4.1x
  if (halfWidthTicks <= 240) return 29000; // 2.9x
  if (halfWidthTicks <= 600) return 18000; // 1.8x
  return 12000;                            // 1.2x
}

export class BreakwaterEngine {
  constructor() {
    this.policy = {
      maxSlippageBps: 50,
      divergenceCircuitBreakerBps: 75,
      cooldownSeconds: 60,
      minRangeHalfWidthTicks: 60,
      maxRangeHalfWidthTicks: 1200,
      targetHalfWidthTicks: 120
    };

    this.position = {
      regime: "CALM",
      inPool: false,
      tickLower: 0,
      tickUpper: 0,
      whskBalance18: 50_000n * 10n ** 18n, // 50,000 WHSK
      usdtBalance6: 4_000n * USDT_SCALE,   // 4,000.000000 USDT
      feesEarnedUsdt6: 0n,
      passiveFeesUsdt6: 0n,
      lvrSavedUsdt6: 0n,
      lastRebalanceAt: null
    };

    this.nonce = 0;
    this.receipts = [];
    this.lastReconciliationHash = sha256Hex({ genesis: true, nonce: 0 });
  }

  getDeployments() {
    if (!fs.existsSync(DEPLOYMENTS_PATH)) return {};
    try {
      return JSON.parse(fs.readFileSync(DEPLOYMENTS_PATH, "utf8"));
    } catch {
      return {};
    }
  }

  getSnapshot() {
    const activeHalfWidth =
      this.position.inPool && this.position.tickUpper > this.position.tickLower
        ? Math.floor((this.position.tickUpper - this.position.tickLower) / 2)
        : this.policy.targetHalfWidthTicks;
    const activeMultiplier = (computeFeeMultiplierBps(activeHalfWidth) / 10000).toFixed(1) + "×";

    return {
      nonce: this.nonce,
      policy: { ...this.policy },
      position: {
        regime: this.position.regime,
        inPool: this.position.inPool,
        tickLower: this.position.tickLower,
        tickUpper: this.position.tickUpper,
        activeFeeMultiplier: activeMultiplier,
        whskBalance: (Number(this.position.whskBalance18 / 10n ** 15n) / 1000).toFixed(3),
        usdtBalance: formatUsdt6(this.position.usdtBalance6),
        feesEarnedUsdt: formatUsdt6(this.position.feesEarnedUsdt6),
        passiveFeesUsdt: formatUsdt6(this.position.passiveFeesUsdt6),
        lvrSavedUsdt: formatUsdt6(this.position.lvrSavedUsdt6),
        lastRebalanceAt: this.position.lastRebalanceAt
      },
      lastReconciliationHash: this.lastReconciliationHash,
      deployments: this.getDeployments(),
      receipts: this.receipts.slice(0, 20)
    };
  }

  updatePolicy(patch) {
    const next = { ...this.policy, ...patch };
    if (next.maxSlippageBps < 5 || next.maxSlippageBps > 500) {
      throw new Error("maxSlippageBps must be between 5 and 500");
    }
    if (next.divergenceCircuitBreakerBps < 10 || next.divergenceCircuitBreakerBps > 2000) {
      throw new Error("divergenceCircuitBreakerBps must be between 10 and 2000");
    }
    if (next.cooldownSeconds < 0 || next.cooldownSeconds > 3600) {
      throw new Error("cooldownSeconds must be between 0 and 3600");
    }
    this.policy = next;
    return { ...this.policy };
  }

  // Deterministic state transition executing either 50% Accelerator (CALM/ELEVATED) or 50% Brake (SHOCK).
  evaluateAndAct({ telemetry, classification, simulatedVolumeUsdt = 12000, shockMoveBps = 0, overrideSpreadBps = null }) {
    const baseSpread = overrideSpreadBps !== null ? overrideSpreadBps : telemetry.absSpreadBps;
    const effectiveSpreadBps = Math.max(baseSpread, shockMoveBps);
    const breakerTripped =
      classification.regime === "SHOCK" ||
      effectiveSpreadBps > this.policy.divergenceCircuitBreakerBps;

    const reasonHash = sha256Hex({
      regime: classification.regime,
      catalyst: classification.catalyst,
      spreadBps: effectiveSpreadBps
    });

    this.nonce += 1;
    const now = new Date().toISOString();

    if (breakerTripped) {
      // 50% BRAKE: Deterministic exit to 100% USDT, quantifying exact 6-decimal LVR avoided vs passive LP.
      const cexPriceMicro = BigInt(Math.round(telemetry.cexPrice * 1_000_000));
      const whskWhole = this.position.whskBalance18 / 10n ** 18n;
      const whskNotionalUsdt6 = whskWhole * cexPriceMicro;
      // LVR approximation for passive LP during adverse move: 0.5 * notional * (moveBps / 10000)
      const moveBpsBig = BigInt(Math.max(effectiveSpreadBps, 120));
      const lvrSavedDelta6 = (whskNotionalUsdt6 * moveBpsBig) / 20_000n;

      this.position.regime = "SHOCK";
      this.position.inPool = false;
      this.position.tickLower = 0;
      this.position.tickUpper = 0;
      this.position.whskBalance18 = 0n;
      this.position.usdtBalance6 += whskNotionalUsdt6;
      this.position.lvrSavedUsdt6 += lvrSavedDelta6;
      this.position.lastRebalanceAt = now;

      const receiptHash = sha256Hex({
        nonce: this.nonce,
        action: "SHOCK_EXIT_TO_USDT",
        usdtBalance6: this.position.usdtBalance6.toString(),
        lvrSavedUsdt6: this.position.lvrSavedUsdt6.toString(),
        reasonHash
      });
      this.lastReconciliationHash = receiptHash;

      const receipt = {
        nonce: this.nonce,
        timestamp: now,
        action: "SHOCK_EXIT_TO_USDT",
        stroke: "BRAKE",
        regime: "SHOCK",
        divergenceBps: effectiveSpreadBps,
        breakerBps: this.policy.divergenceCircuitBreakerBps,
        usdtRecovered: formatUsdt6(whskNotionalUsdt6),
        lvrSavedDeltaUsdt: formatUsdt6(lvrSavedDelta6),
        reason: classification.summary,
        reasonHash,
        reconciliationHash: receiptHash
      };
      this.receipts.unshift(receipt);
      return { receipt, state: this.getSnapshot() };
    }

    // 50% ACCELERATOR: Tighten concentrated V3 range around live tick to harvest ~4x fees vs passive LP.
    // Re-enter WHSK/USDT 50/50 inventory if previously parked in 100% USDT after a prior shock.
    if (this.position.whskBalance18 === 0n && this.position.usdtBalance6 > 0n) {
      const halfUsdt6 = this.position.usdtBalance6 / 2n;
      const cexPriceMicro = BigInt(Math.max(1, Math.round(telemetry.cexPrice * 1_000_000)));
      const whskBoughtWhole = halfUsdt6 / cexPriceMicro;
      this.position.whskBalance18 = whskBoughtWhole * 10n ** 18n;
      this.position.usdtBalance6 -= halfUsdt6;
    }

    const halfWidth =
      classification.regime === "ELEVATED"
        ? Math.min(this.policy.maxRangeHalfWidthTicks, this.policy.targetHalfWidthTicks * 2)
        : this.policy.targetHalfWidthTicks;

    const multiplierBps = computeFeeMultiplierBps(halfWidth);
    // Pool fee tier = 30 bps (0.30%). Vault share of passive full-range fees = 8% of active pool depth.
    const volumeUsdt6 = BigInt(Math.max(1000, Math.round(simulatedVolumeUsdt))) * USDT_SCALE;
    const passiveFee6 = (volumeUsdt6 * 30n * 8n) / (10_000n * 100n);
    const concentratedFee6 = (passiveFee6 * BigInt(multiplierBps)) / 10_000n;

    this.position.regime = classification.regime;
    this.position.inPool = true;
    this.position.tickLower = telemetry.tick - halfWidth;
    this.position.tickUpper = telemetry.tick + halfWidth;
    this.position.feesEarnedUsdt6 += concentratedFee6;
    this.position.passiveFeesUsdt6 += passiveFee6;
    this.position.usdtBalance6 += concentratedFee6;
    this.position.lastRebalanceAt = now;

    const receiptHash = sha256Hex({
      nonce: this.nonce,
      action: "DEPLOY_CALM_RANGE",
      tickLower: this.position.tickLower,
      tickUpper: this.position.tickUpper,
      feesEarnedUsdt6: this.position.feesEarnedUsdt6.toString(),
      reasonHash
    });
    this.lastReconciliationHash = receiptHash;

    const receipt = {
      nonce: this.nonce,
      timestamp: now,
      action: "DEPLOY_CALM_RANGE",
      stroke: "ACCELERATOR",
      regime: classification.regime,
      tickLower: this.position.tickLower,
      tickUpper: this.position.tickUpper,
      halfWidthTicks: halfWidth,
      feeMultiplier: (multiplierBps / 10000).toFixed(1) + "x",
      feeDeltaUsdt: formatUsdt6(concentratedFee6),
      passiveFeeDeltaUsdt: formatUsdt6(passiveFee6),
      divergenceBps: effectiveSpreadBps,
      reason: classification.summary,
      reasonHash,
      reconciliationHash: receiptHash
    };
    this.receipts.unshift(receipt);
    return { receipt, state: this.getSnapshot() };
  }

  emergencyExit(telemetry, reason = "Manual 1-click owner emergency unwind to 100% USDT") {
    if (!this.position.inPool && this.position.whskBalance18 === 0n) {
      const err = new Error("Already in 100% USDT safety mode (matches BreakwaterVault.AlreadyExited)");
      err.statusCode = 409;
      throw err;
    }
    return this.evaluateAndAct({
      telemetry,
      classification: {
        regime: "SHOCK",
        shockScoreBps: 500,
        catalyst: "owner-emergency-exit",
        summary: reason
      },
      shockMoveBps: Math.max(150, telemetry.absSpreadBps)
    });
  }
}
