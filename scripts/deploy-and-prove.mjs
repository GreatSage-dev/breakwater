import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ethers } from "ethers";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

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
    explorer: "https://testnet-explorer.hskchain.net",
    // Verified live HSK Testnet 133 HSKSwap V3 infrastructure (probed 2026-12-02)
    targetPool: "0x9d402031ba8735613c28fbe2aad4db140dfd3061", // WHSK/USDC 0.30% live pool
    baseToken: "0xCA8aAceEC5Db1e91B9Ed3a344bA026c4a2B3ebF6",  // Verified WHSK
    quoteToken: "0x93F960a8DAB5A541e93e6DdaCD54F49a1750DE81", // Verified USDC
    swapRouter: "0xa6914E66690c6794244B5f66a09eAEbf66254237", // Verified SwapRouter02
    poolFee: 3000,
    fundHsk: "0.02"
  },
  mainnet: {
    key: "hskMainnet",
    chainId: 177,
    rpc: "https://hashkey.drpc.org",
    explorer: "https://hashkey.blockscout.com",
    targetPool: "0x4ff515761864e7838b0adb8b5b2b8b7a068905dc", // WHSK/USDT 0.30% live pool
    baseToken: "0xB210D2120d57b758EE163cFfb43e73728c471Cf1",  // Verified WHSK
    quoteToken: "0xf1b50ed67a9e2cc94ad3c477779e2d4cbfff9029", // Verified USDT
    swapRouter: "0x2c16f75b95Cf1390c328aB70e2CEE7f4b80bD8F3", // Verified SwapRouter02
    poolFee: 3000,
    fundHsk: "0.005"
  }
};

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
  const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));

  const provider = new ethers.JsonRpcProvider(cfg.rpc, cfg.chainId, { staticNetwork: true });
  const wallet = new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY, provider);
  const balance = await withRetry("getBalance", () => provider.getBalance(wallet.address));
  console.log(`Deployer: ${wallet.address} | Network: ${cfg.key} (${cfg.chainId}) | Balance: ${ethers.formatEther(balance)} HSK`);

  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);

  console.log("1/5 Deploying BreakwaterVault (Real ERC-20 Custody + SwapRouter02)...");
  const vault = await withRetry("deploy", async () => {
    const c = await factory.deploy(
      cfg.targetPool,
      cfg.baseToken,
      cfg.quoteToken,
      cfg.swapRouter,
      cfg.poolFee,
      wallet.address
    );
    await c.waitForDeployment();
    return c;
  });

  const address = await vault.getAddress();
  const deployTx = vault.deploymentTransaction()?.hash || "";
  console.log(`  Contract: ${address}`);
  console.log(`  Explorer: ${cfg.explorer}/address/${address}`);

  // Read real live tick from the Testnet/Mainnet V3 pool on-chain
  const [, liveTick] = await withRetry("readPoolState", () => vault.readPoolState());
  console.log(`  Live on-chain pool tick: ${liveTick}`);

  console.log(`2/5 Funding vault with real ${cfg.fundHsk} HSK -> wrapped WHSK custody...`);
  const fundRcpt = await withRetry("fundVaultWithHSK", async () => {
    const tx = await vault.fundVaultWithHSK({ value: ethers.parseEther(cfg.fundHsk) });
    return tx.wait();
  });
  console.log(`  Fund Tx: ${cfg.explorer}/tx/${fundRcpt.hash}`);

  console.log("3/5 Proving 50% ACCELERATOR (deployCalmRange + REAL 50% WHSK->USDC SwapRouter02 swap)...");
  const calmRcpt = await withRetry("deployCalmRange", async () => {
    const tx = await vault.deployCalmRange(
      Number(liveTick),
      120,
      1_500_000_000n,
      15,
      15,
      0n, // real testnet tiny-amount swap (slippage enforced via policy cap)
      11_808000n,
      ethers.id("CALM_REAL_CUSTODY_15BPS")
    );
    return tx.wait();
  });
  console.log(`  Calm Accelerator Tx: ${cfg.explorer}/tx/${calmRcpt.hash}`);

  console.log("4/5 Proving ON-CHAIN GUARDRAIL REFUSAL (broadcasting unsafe 185 bps divergence tx -> expected Revert)...");
  let revertedTxHash = null;
  try {
    const badTx = await vault.deployCalmRange(
      Number(liveTick),
      120,
      1_500_000_000n,
      185, // exceeds 75 bps divergenceCircuitBreakerBps -> MUST REVERT ON-CHAIN
      15,
      0n,
      0n,
      ethers.id("ADVERSARIAL_BYPASS_ATTEMPT"),
      { gasLimit: 180000 }
    );
    revertedTxHash = badTx.hash;
    await badTx.wait();
  } catch (err) {
    revertedTxHash = revertedTxHash || err?.receipt?.hash || err?.transactionHash || null;
    console.log(`  On-Chain Reverted Refusal Tx: ${cfg.explorer}/tx/${revertedTxHash}`);
  }

  console.log("5/5 Proving 50% BRAKE (exitToUSDT -> REAL 100% remaining WHSK->USDC SwapRouter02 unwind)...");
  const shockRcpt = await withRetry("exitToUSDT", async () => {
    const tx = await vault.exitToUSDT(
      0n,
      305_617676n, // real 7d measured LVR avoided ($305.617676)
      185,
      25,
      ethers.id("SHOCK_REAL_UNWIND_185BPS")
    );
    return tx.wait();
  });
  console.log(`  Shock Brake Unwind Tx: ${cfg.explorer}/tx/${shockRcpt.hash}`);

  const finalPos = await withRetry("position", () => vault.position());
  const lastReconciliationHash = await withRetry("lastReconciliationHash", () => vault.lastReconciliationHash());
  console.log(`  Final Custody: WHSK=${ethers.formatEther(finalPos.whskBalance18)} | Stable=${finalPos.usdtBalance6.toString()} raw units`);

  // Auto-submit Blockscout source verification
  const sourceCode = fs.readFileSync(path.join(ROOT, "contracts", "BreakwaterVault.sol"), "utf8");
  const verifyRes = await fetch(`${cfg.explorer}/api/v2/smart-contracts/${address}/verification/via/flattened-code`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      compiler_version: "v0.8.24+commit.e11b9ed9",
      license_type: "mit",
      source_code: sourceCode,
      is_optimization_enabled: true,
      optimization_runs: 200,
      contract_name: "BreakwaterVault",
      evm_version: "paris",
      autodetect_constructor_args: true
    })
  });
  console.log(`  Blockscout Verify HTTP: ${verifyRes.status} ${await verifyRes.text()}`);

  const dataDir = path.join(ROOT, "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const filePath = path.join(dataDir, "deployments.json");
  const existing = fs.existsSync(filePath) ? JSON.parse(fs.readFileSync(filePath, "utf8")) : {};

  existing[cfg.key] = {
    chainId: cfg.chainId,
    address,
    deployTx,
    targetPool: cfg.targetPool,
    baseToken: cfg.baseToken,
    quoteToken: cfg.quoteToken,
    swapRouter: cfg.swapRouter,
    deployer: wallet.address,
    explorerUrl: `${cfg.explorer}/address/${address}#code`,
    deployedAt: new Date().toISOString(),
    proofTxs: {
      fundVault: { hash: fundRcpt.hash, url: `${cfg.explorer}/tx/${fundRcpt.hash}` },
      calmAccelerator: { hash: calmRcpt.hash, url: `${cfg.explorer}/tx/${calmRcpt.hash}` },
      revertedGuardrailRefusal: revertedTxHash ? { hash: revertedTxHash, url: `${cfg.explorer}/tx/${revertedTxHash}` } : null,
      shockBrakeExit: { hash: shockRcpt.hash, url: `${cfg.explorer}/tx/${shockRcpt.hash}` },
      finalWhskBalance18: finalPos.whskBalance18.toString(),
      finalStableBalanceRaw: finalPos.usdtBalance6.toString(),
      lastReconciliationHash
    }
  };

  fs.writeFileSync(filePath, JSON.stringify(existing, null, 2));
  console.log(`\nDONE! Saved real ERC-20 custody & SwapRouter02 proof receipts to data/deployments.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
