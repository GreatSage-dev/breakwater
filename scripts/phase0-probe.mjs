// Phase-0 Live HSKSwap V3 Mainnet (177) & Gate.io Telemetry Probe
const RPC = "https://hashkey.drpc.org";
const WHSK = "0xB210D2120d57b758EE163cFfb43e73728c471Cf1";
const USDT = "0xf1b50ed67a9e2cc94ad3c477779e2d4cbfff9029";
const ROUTERS = [
  "0x2c16f75b95Cf1390c328aB70e2CEE7f4b80bD8F3",
  "0xE6e2b59DAE40158C2a830D0093949F0F6d582546"
];

async function ethCall(to, data) {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to, data }, "latest"] })
  });
  const j = await res.json();
  if (j.error) throw new Error(JSON.stringify(j.error));
  return j.result;
}

function pad32(hex) {
  return hex.replace(/^0x/, "").toLowerCase().padStart(64, "0");
}

function decodeSignedInt24(hex64) {
  const val = BigInt("0x" + hex64);
  const max = 1n << 255n;
  return val >= max ? Number(val - (1n << 256n)) : Number(val);
}

async function main() {
  // 1. Live Gate.io HSK_USDT spot
  const gateRes = await fetch("https://api.gateio.ws/api/v4/spot/tickers?currency_pair=HSK_USDT");
  const gateData = await gateRes.json();
  const gateSpot = Number(gateData[0].last);
  console.log(`Gate.io HSK_USDT: $${gateSpot} (bid=${gateData[0].highest_bid}, ask=${gateData[0].lowest_ask}, 24hVol=$${Number(gateData[0].quote_volume).toFixed(2)})`);

  // 2. Probe Mainnet 177 Routers -> Factories -> WHSK/USDT Pools
  for (const r of ROUTERS) {
    const fHex = await ethCall(r, "0xc45a0155"); // factory()
    if (!fHex || fHex === "0x") continue;
    const factory = "0x" + fHex.slice(-40);
    console.log(`\nSwapRouter02: ${r} -> Factory: ${factory}`);
    for (const fee of [500, 3000, 10000]) {
      const data = "0x1698ee82" + pad32(WHSK) + pad32(USDT) + fee.toString(16).padStart(64, "0");
      const pHex = await ethCall(factory, data);
      const pool = pHex && pHex.length >= 42 ? "0x" + pHex.slice(-40) : "0x0";
      if (pool !== "0x0000000000000000000000000000000000000000" && pool !== "0x0") {
        const s0 = await ethCall(pool, "0x3850c7bd"); // slot0()
        const liq = await ethCall(pool, "0x1a686502"); // liquidity()
        const sqrtPriceX96 = BigInt("0x" + s0.slice(2, 66));
        const tick = decodeSignedInt24(s0.slice(66, 130));
        const liqBig = BigInt(liq);
        const dexSpot = (Number(sqrtPriceX96) / 2 ** 96) ** 2 * 1e12;
        const spreadBps = ((dexSpot - gateSpot) / gateSpot) * 10000;
        console.log(`  Pool fee=${fee/10000}%: ${pool}`);
        console.log(`    tick=${tick} | liquidity=${liqBig.toString()} | DEX=$${dexSpot.toFixed(6)} | CEX-DEX spread=${spreadBps.toFixed(1)} bps`);
      }
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
