require("@nomicfoundation/hardhat-ethers");
const fs = require("node:fs");
const path = require("node:path");

// Minimal zero-dep .env loader so DEPLOYER_PRIVATE_KEY loads automatically from gitignored .env
const envPath = path.join(__dirname, ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }
}

const DEPLOYER_KEY = process.env.DEPLOYER_PRIVATE_KEY
  ? [process.env.DEPLOYER_PRIVATE_KEY]
  : [];

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: { enabled: true, runs: 200 }
    }
  },
  networks: {
    hardhat: {},
    hskTestnet: {
      url: "https://testnet.hsk.xyz",
      chainId: 133,
      accounts: DEPLOYER_KEY
    },
    hskMainnet: {
      url: "https://hashkey.drpc.org",
      chainId: 177,
      accounts: DEPLOYER_KEY
    }
  }
};
