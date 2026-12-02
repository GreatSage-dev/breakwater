import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { defineChain } from "viem";
import { createConfig, http } from "wagmi";
import { injected } from "wagmi/connectors";

export const hashkeyMainnet = defineChain({
  id: 177,
  name: "HashKey Chain",
  nativeCurrency: { name: "HashKey Platform Token", symbol: "HSK", decimals: 18 },
  rpcUrls: {
    default: { http: ["https://hashkey.drpc.org", "https://mainnet.hsk.xyz"] }
  },
  blockExplorers: {
    default: { name: "HashKey Blockscout", url: "https://hashkey.blockscout.com" }
  }
});

export const hashkeyTestnet = defineChain({
  id: 133,
  name: "HashKey Chain Testnet",
  nativeCurrency: { name: "HashKey Platform Token", symbol: "HSK", decimals: 18 },
  rpcUrls: {
    default: { http: ["https://testnet.hsk.xyz"] }
  },
  blockExplorers: {
    default: { name: "HSK Testnet Explorer", url: "https://testnet-explorer.hskchain.net" }
  },
  testnet: true
});

const wcProjectId = (import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || "").trim();
const transports = {
  [hashkeyMainnet.id]: http("https://hashkey.drpc.org"),
  [hashkeyTestnet.id]: http("https://testnet.hsk.xyz")
};

// Use full RainbowKit + WalletConnect QR when VITE_WALLETCONNECT_PROJECT_ID is configured;
// otherwise use EIP-6963 injected discovery (OKX Wallet, MetaMask, Rabby, Coinbase) with zero broken relay errors.
export const wagmiConfig = wcProjectId
  ? getDefaultConfig({
      appName: "Breakwater — HSKSwap V3 Vault",
      projectId: wcProjectId,
      chains: [hashkeyMainnet, hashkeyTestnet],
      transports,
      ssr: false
    })
  : createConfig({
      chains: [hashkeyMainnet, hashkeyTestnet],
      connectors: [injected()],
      transports,
      ssr: false
    });
