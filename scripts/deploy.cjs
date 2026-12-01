const fs = require("node:fs");
const path = require("node:path");
const { ethers, network } = require("hardhat");

// Verified HSKSwap V3 WHSK/USDT 0.30% Pool on HSK Mainnet 177
const MAINNET_WHSK_USDT_POOL = "0x4ff515761864e7838b0adb8b5b2b8b7a068905dc";

async function main() {
  const [deployer] = await ethers.getSigners();
  const targetPool = process.env.TARGET_POOL_ADDRESS || MAINNET_WHSK_USDT_POOL;
  const initialWhsk18 = ethers.parseUnits("50000", 18); // 50,000 WHSK (~$4,000)
  const initialUsdt6 = ethers.parseUnits("4000", 6);    // 4,000 USDT

  console.log(`Deploying BreakwaterVault to ${network.name} (chainId=${network.config.chainId}) from ${deployer.address}`);

  const Vault = await ethers.getContractFactory("BreakwaterVault");
  const vault = await Vault.deploy(targetPool, deployer.address, initialWhsk18, initialUsdt6);
  await vault.waitForDeployment();

  const address = await vault.getAddress();
  const txHash = vault.deploymentTransaction()?.hash || "";
  const explorerBase =
    network.config.chainId === 177
      ? "https://hashkey.blockscout.com"
      : "https://testnet-explorer.hskchain.net";

  const dataDir = path.join(__dirname, "..", "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const filePath = path.join(dataDir, "deployments.json");
  const existing = fs.existsSync(filePath) ? JSON.parse(fs.readFileSync(filePath, "utf8")) : {};

  existing[network.name] = {
    chainId: network.config.chainId,
    address,
    txHash,
    targetPool,
    deployer: deployer.address,
    explorerUrl: `${explorerBase}/address/${address}`,
    deployedAt: new Date().toISOString()
  };

  fs.writeFileSync(filePath, JSON.stringify(existing, null, 2));
  console.log(`Deployed BreakwaterVault: ${address}`);
  console.log(`Explorer: ${explorerBase}/address/${address}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
