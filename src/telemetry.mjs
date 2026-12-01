import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CACHE_PATH = path.join(__dirname, "..", "data", "telemetry-cache.json");

export const HSK_CONFIG = {
  mainnetRpc: "https://hashkey.drpc.org",
  testnetRpc: "https://testnet.hsk.xyz",
  whsk: "0xB210D2120d57b758EE163cFfb43e73728c471Cf1",
  usdt: "0xf1b50ed67a9e2cc94ad3c477779e2d4cbfff9029",
  swapRouter02: "0x2c16f75b95Cf1390c328aB70e2CEE7f4b80bD8F3",
  pool030: "0x4ff515761864e7838b0adb8b5b2b8b7a068905dc",
  gateTickerUrl: "https://api.gateio.ws/api/v4/spot/tickers?currency_pair=HSK_USDT"
};

// Verified Phase-0 live probe snapshot (2026-12-01) from HSK Mainnet 177 pool 0x4ff5...05dc + Gate.io.
// Used only when both live RPC and warm disk cache are unreachable (Zero-Cold-Start Failsafe).
const VERIFIED_PHASE0_SEED = {
  source: "verified-seed-fallback",
  timestamp: "2026-12-01T17:18:10.000Z",
  chainId: 177,
  pool: HSK_CONFIG.pool030,
  feeTierBps: 30,
  tick: -301538,
  liquidity: "1475813786831558685",
  dexPrice: 0.080361,
  cexPrice: 0.08077,
  cexBid: 0.08076,
  cexAsk: 0.08093,
  cexVolume24hUsdt: 23007.4,
  spreadBps: -51,
  absSpreadBps: 51
};

async function ethCall(rpc, to, data) {
  const res = await fetch(rpc, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to, data }, "latest"] }),
    signal: AbortSignal.timeout(9000)
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message || "RPC error");
  return json.result;
}

function decodeInt24(hex64) {
  const v = BigInt("0x" + hex64);
  return v >= 1n << 255n ? Number(v - (1n << 256n)) : Number(v);
}

// Reads live HSK Mainnet 177 WHSK/USDT 0.30% pool + Gate.io HSK_USDT book with disk-cached fallback.
export async function fetchLiveTelemetry() {
  try {
    const [gateRes, slot0Hex, liqHex] = await Promise.all([
      fetch(HSK_CONFIG.gateTickerUrl, { signal: AbortSignal.timeout(9000) }).then((r) => r.json()),
      ethCall(HSK_CONFIG.mainnetRpc, HSK_CONFIG.pool030, "0x3850c7bd"),
      ethCall(HSK_CONFIG.mainnetRpc, HSK_CONFIG.pool030, "0x1a686502")
    ]);

    const ticker = gateRes[0];
    const cexPrice = Number(ticker.last);
    const sqrtPriceX96 = BigInt("0x" + slot0Hex.slice(2, 66));
    const tick = decodeInt24(slot0Hex.slice(66, 130));
    const liquidity = BigInt(liqHex).toString();
    const dexPrice = (Number(sqrtPriceX96) / 2 ** 96) ** 2 * 1e12;

    const spreadBps = Math.round(((dexPrice - cexPrice) / cexPrice) * 10000);

    const snapshot = {
      source: "live",
      timestamp: new Date().toISOString(),
      chainId: 177,
      pool: HSK_CONFIG.pool030,
      feeTierBps: 30,
      tick,
      liquidity,
      dexPrice: Number(dexPrice.toFixed(6)),
      cexPrice: Number(cexPrice.toFixed(6)),
      cexBid: Number(ticker.highest_bid),
      cexAsk: Number(ticker.lowest_ask),
      cexVolume24hUsdt: Number(Number(ticker.quote_volume).toFixed(2)),
      spreadBps,
      absSpreadBps: Math.abs(spreadBps)
    };

    try {
      fs.mkdirSync(path.dirname(CACHE_PATH), { recursive: true });
      fs.writeFileSync(CACHE_PATH, JSON.stringify(snapshot, null, 2));
    } catch {
      // Read-only serverless filesystem (e.g. Vercel): skip disk write cleanly
    }
    return snapshot;
  } catch (err) {
    if (fs.existsSync(CACHE_PATH)) {
      const cached = JSON.parse(fs.readFileSync(CACHE_PATH, "utf8"));
      return { ...cached, source: "disk-cache", fallbackReason: err.message };
    }
    return { ...VERIFIED_PHASE0_SEED, fallbackReason: err.message };
  }
}
