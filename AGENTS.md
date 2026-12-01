# Breakwater — King's Court Engineering Guardrails (Commit #1)

## 1. Hackathon Scope & Hard Cutoff
- **Event:** HSK Chain Horizon Hackathon · Seoul (`https://dorahacks.io/hackathon/hskchainseoul/build`)
- **Track:** Track 1 — AI Agent Trading (`6,000 USDT`)
- **Hard Submission Cutoff:** `2026-12-03 04:00 UTC` (`13:00 KST` / `12:00 SGT`) — freeze code by `2026-12-02 22:00 UTC` (final 6h strictly for demo QA, video, README, and `submit-audit.mjs`).
- **Required Deliverables:** Public GitHub repo + live hosted web demo (zero-wallet `/judge` mode) + demo video + source-verified contracts on **HSK Chain Mainnet `177`** AND **HSK Chain Testnet `133`**.

## 2. Verified Network & HSKSwap V3 Addresses (Phase-0 Probed 2026-12-01)
- **HSK Chain Mainnet (`177` / `0xb1`):**
  - Primary RPC: `https://hashkey.drpc.org` *(verified HTTP 200)*
  - Explorer: `https://hashkey.blockscout.com`
  - `WHSK` (18 dec): `0xB210D2120d57b758EE163cFfb43e73728c471Cf1`
  - `USDT` (6 dec): `0xf1b50ed67a9e2cc94ad3c477779e2d4cbfff9029`
  - `SwapRouter02`: `0x2c16f75b95Cf1390c328aB70e2CEE7f4b80bD8F3`
  - `UniswapV3Factory`: `0x972ca9d1662f5e029cd18327d29026532e84c742`
  - `WHSK/USDT` 0.30% V3 Pool: `0x4ff515761864e7838b0adb8b5b2b8b7a068905dc`
- **HSK Chain Testnet (`133` / `0x85`):**
  - Primary RPC: `https://testnet.hsk.xyz` *(verified HTTP 200)*
  - Faucet: `https://faucet.hsk.xyz/`
  - Explorer: `https://testnet-explorer.hskchain.net`
- **Live CEX Feed:** `https://api.gateio.ws/api/v4/spot/tickers?currency_pair=HSK_USDT` *(verified HTTP 200)*

## 3. Hard Architectural Invariants (NEVER Violate)
1. **Supreme Architectural Boundary:** AI ONLY parses unstructured Korean/English market news and conversational user directives into structured parameters. Deterministic Solidity (`BreakwaterVault.sol`) and integer math own ALL tick bounds, slippage checks, divergence circuit breakers, and 6-decimal accounting receipts.
2. **50/50 Formula 1 Throttle Law:** Every demo and test suite MUST prove BOTH:
   - **50% Accelerator (`CALM`):** Tight concentrated V3 liquidity range around spot harvesting ~4x fees vs. passive full-range LP.
   - **50% Brake (`SHOCK`):** Deterministic exit to 100% USDT when AI shock score or CEX–DEX spread exceeds `divergenceCircuitBreakerBps`, logging exact LVR saved + SHA-256 reconciliation hash.
3. **Zero-Mock Mandate:** Zero `// TODO`, zero fake JSON static stubs replacing broken `POST` APIs, zero `Math.random()` in pricing/accounting. Every core contract and API route must have deterministic tests exiting with `code === 0`.
4. **On-Chain Guardrails in `BreakwaterVault.sol`:**
   - `maxSlippageBps` enforced on every rebalance
   - `divergenceCircuitBreakerBps` blocks tight LPing during CEX–DEX dislocation
   - `cooldownSeconds` prevents rapid rebalance churn
   - `emergencyExitToUSDT()` 1-click deterministic unwind
   - Immutable `reconciliationHash` emitted on every state transition (6-decimal integer precision)
