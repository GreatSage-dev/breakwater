require("@nomicfoundation/hardhat-ethers");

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
