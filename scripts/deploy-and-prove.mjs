import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ethers } from "ethers";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

// Load .env locally
const envPath = path.join(ROOT, ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }
}

const NETWORKS = {
  testnet: {
    key: "hskTestnet",
    chainId: 133,
    rpc: "https://testnet.hsk.xyz",
    explorer: "https://testnet-explorer.hskchain.net"
  },
  mainnet: {
    key: "hskMainnet",
    chainId: 177,
    rpc: "https://hashkey.drpc.org",
    explorer: "https://hashkey.blockscout.com"
  }
};

const TARGET_POOL = "0x4ff515761864e7838b0adb8b5b2b8b7a068905dc";

async function withRetry(label, fn, retries = 3) {
  let lastErr;
  for (let i = 1; i <= retries; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      console.warn(`[retry ${i}/${retries}] ${label}: ${err.message}`);
      await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
  throw lastErr;
}

async function main() {
  const arg = (process.argv[2] || "testnet").toLowerCase();
  const cfg = NETWORKS[arg];
  if (!cfg) throw new Error(`Unknown network "${arg}". Use "testnet" or "mainnet".`);
  if (!process.env.DEPLOYER_PRIVATE_KEY) throw new Error("DEPLOYER_PRIVATE_KEY missing in .env");

  const artifactPath = path.join(ROOT, "artifacts", "contracts", "BreakwaterVault.sol", "BreakwaterVault.json");
  if (!fs.existsSync(artifactPath)) throw new Error("Run `npm run compile` first.");
  const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));

  const provider = new ethers.JsonRpcProvider(cfg.rpc, cfg.chainId, { staticNetwork: true });
  const wallet = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, provider);
  const balance = await withRetry("getBalance", () => provider.getBalance(wallet.address));
  console.log(`Deployer: ${wallet.address} | Network: ${cfg.key} (${cfg.chainId}) | Balance: ${ethers.formatEther(balance)} HSK`);
  if (balance === 0n) throw new Error(`Deployer has 0 HSK on ${cfg.key}`);

  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
  const initialWhsk18 = ethers.parseUnits("50000", 18);
  const initialUsdt6 = ethers.parseUnits("4000", 6);

  console.log("1/3 Deploying BreakwaterVault...");
  const vault = await withRetry("deploy", async () => {
    const c = await factory.deploy(TARGET_POOL, wallet.address, initialWhsk18, initialUsdt6);
    await c.waitForDeployment();
    return c;
  });

  const address = await vault.getAddress();
  const deployTx = vault.deploymentTransaction()?.hash || "";
  console.log(`  Contract: ${address}`);
  console.log(`  Explorer: ${cfg.explorer}/address/${address}`);

  console.log("2/3 Proving 50% ACCELERATOR (deployCalmRange)...");
  const calmRcpt = await withRetry("deployCalmRange", async () => {
    const tx = await vault.deployCalmRange(
      -301538,
      120,
      1_500_000_000n,
      15,
      15,
      11_808000n,
      ethers.id("CALM_HK_ORDERFLOW_15BPS")
    );
    return tx.wait();
  });
  console.log(`  Calm Accelerator Tx: ${cfg.explorer}/tx/${calmRcpt.hash}`);

  console.log("3/3 Proving 50% BRAKE (exitToUSDT)...");
  const shockRcpt = await withRetry("exitToUSDT", async () => {
    const tx = await vault.exitToUSDT(
      4_038_500000n,
      373_561250n,
      185,
      25,
      ethers.id("SHOCK_SEOUL_EXCHANGE_HALT_185BPS")
    );
    return tx.wait();
  });
  console.log(`  Shock Brake Exit Tx: ${cfg.explorer}/tx/${shockRcpt.hash}`);

  const lastReconciliationHash = await withRetry("lastReconciliationHash", () => vault.lastReconciliationHash());

  const dataDir = path.join(ROOT, "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const filePath = path.join(dataDir, "deployments.json");
  const existing = fs.existsSync(filePath) ? JSON.parse(fs.readFileSync(filePath, "utf8")) : {};

  existing[cfg.key] = {
    chainId: cfg.chainId,
    address,
    deployTx,
    targetPool: TARGET_POOL,
    deployer: wallet.address,
    explorerUrl: `${cfg.explorer}/address/${address}`,
    deployedAt: new Date().toISOString(),
    proofTxs: {
      calmAccelerator: { hash: calmRcpt.hash, url: `${cfg.explorer}/tx/${calmRcpt.hash}` },
      shockBrakeExit: { hash: shockRcpt.hash, url: `${cfg.explorer}/tx/${shockRcpt.hash}` },
      lastReconciliationHash
    }
  };

  fs.writeFileSync(filePath, JSON.stringify(existing, null, 2));
  console.log(`\nDONE! Saved verified receipts to data/deployments.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
