import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { defineChain } from "viem";
import { http } from "wagmi";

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

// Set VITE_WALLETCONNECT_PROJECT_ID in .env / Vercel for mobile WalletConnect QR pairing.
// Injected EIP-6963 wallets (OKX Wallet, MetaMask, Rabby, Coinbase) connect natively with zero config.
const WALLETCONNECT_PROJECT_ID =
  import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || "00000000000000000000000000000000";

export const wagmiConfig = getDefaultConfig({
  appName: "Breakwater — HSKSwap V3 Vault",
  projectId: WALLETCONNECT_PROJECT_ID,
  chains: [hashkeyMainnet, hashkeyTestnet],
  transports: {
    [hashkeyMainnet.id]: http("https://hashkey.drpc.org"),
    [hashkeyTestnet.id]: http("https://testnet.hsk.xyz")
  },
  ssr: false
});
