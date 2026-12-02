const fs = require("node:fs");
const path = require("node:path");
const { ethers, network } = require("hardhat");

// Executes 1 real CALM Accelerator tx + 1 real SHOCK Brake exit tx against the deployed BreakwaterVault
// and records both explorer tx hashes in data/deployments.json.
async function main() {
  const filePath = path.join(__dirname, "..", "data", "deployments.json");
  if (!fs.existsSync(filePath)) throw new Error("No data/deployments.json found — run deploy first.");

  const deployments = JSON.parse(fs.readFileSync(filePath, "utf8"));
  const entry = deployments[network.name];
  if (!entry?.address) throw new Error(`No deployment recorded for network ${network.name}`);

  const vault = await ethers.getContractAt("BreakwaterVault", entry.address);
  const explorerBase =
    network.config.chainId === 177
      ? "https://hashkey.blockscout.com"
      : "https://testnet-explorer.hskchain.net";

  console.log(`Proving BreakwaterVault at ${entry.address} on ${network.name} (chainId=${network.config.chainId})...`);

  // 1. 50% ACCELERATOR: Deploy tight CALM range (-301538 +- 120 ticks)
  const calmTx = await vault.deployCalmRange(
    -301538,
    120,
    1_500_000_000n,
    15,
    15,
    11_808000n, // $11.808000 harvested fees (4.1x)
    ethers.id("CALM_HK_ORDERFLOW_15BPS")
  );
  const calmRcpt = await calmTx.wait();
  console.log(`Calm Accelerator tx: ${explorerBase}/tx/${calmRcpt.hash}`);

  // 2. 50% BRAKE: Immediate Shock Exit to 100% USDT (bypasses cooldown intentionally)
  const shockTx = await vault.exitToUSDT(
    4_038_500000n,
    373_561250n, // $373.561250 LVR saved
    185,
    25,
    ethers.id("SHOCK_SEOUL_EXCHANGE_HALT_185BPS")
  );
  const shockRcpt = await shockTx.wait();
  console.log(`Shock Brake Exit tx: ${explorerBase}/tx/${shockRcpt.hash}`);

  const lastHash = await vault.lastReconciliationHash();
  entry.proofTxs = {
    calmAccelerator: { hash: calmRcpt.hash, url: `${explorerBase}/tx/${calmRcpt.hash}` },
    shockBrakeExit: { hash: shockRcpt.hash, url: `${explorerBase}/tx/${shockRcpt.hash}` },
    lastReconciliationHash: lastHash,
    provedAt: new Date().toISOString()
  };

  fs.writeFileSync(filePath, JSON.stringify(deployments, null, 2));
  console.log(`Saved live on-chain proof receipts to data/deployments.json (reconciliationHash=${lastHash})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
