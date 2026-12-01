# Breakwater — 35-Hour King's Court Execution Plan

## Phase 0: Risk Spikes (DONE — Verified 2026-12-01)
- [x] Verified HSK Mainnet `177` RPC (`https://hashkey.drpc.org` -> `0xb1`) & Testnet `133` RPC (`https://testnet.hsk.xyz` -> `0x85`).
- [x] Verified live HSKSwap V3 `WHSK/USDT` 0.30% Mainnet pool (`0x4ff515761864e7838b0adb8b5b2b8b7a068905dc`) returning real `slot0()` (`DEX=$0.080361`, `tick=-301538`, `CEX-DEX spread=-50.7 bps`).
- [x] Verified live Gate.io `HSK_USDT` feed (`$0.08077`, `24hVol=$23,007.40`).
- [x] Passed all King's Advicer gates (`query-brain`, `research-gate`, `frame-lint`).

## Phase 1: Core Smart Contracts & Deterministic Math FIRST (Hours 1–7)
- Initialize Hardhat + TypeScript + `viem` workspace.
- Build `BreakwaterVault.sol` (policy-bounded V3 liquidity/inventory vault with `CALM` tight-range deploy, `SHOCK` 100% USDT exit, divergence circuit breaker, slippage cap, cooldown, and 6-decimal SHA-256 reconciliation receipt events).
- Build `HSKSwapLens.sol` (on-chain V3 pool `slot0` + tick/range math reader).
- Write deterministic unit + adversarial refusal test suite (`npm test` -> `exit 0`): proves both Accelerator (`CALM` fee accrual) and Brake (`SHOCK` rejection + USDT exit + exact LVR saved).
- Deploy & source-verify on **HSK Testnet `133`** and **HSK Mainnet `177`**.

## Phase 2: Autonomous Agent Engine & Live Telemetry API (Hours 7–14)
- Live telemetry poller: HSK Mainnet `177` `WHSK/USDT` pool + Gate.io `HSK_USDT` orderbook (with disk-cached `<10ms` fallback fixture so Demo Day never fails on venue Wi-Fi).
- AI Regime & Shock Classifier: parses unstructured Korean/English market announcements & conversational user risk commands (`POST /api/chat`, `POST /api/evaluate`, `POST /api/simulate`).
- Deterministic Accounting Engine: computes exact 6-decimal fee delta, passive vs. Breakwater LVR comparison, and SHA-256 receipt hash matching on-chain events.

## Phase 3: Boutique Institutional Web Terminal & `/judge` Mode (Hours 14–24)
- Next.js + Tailwind institutional desk UI (high-density typography, zero clutter).
- Zero-wallet `/judge` route with 15-second side-by-side triggers:
  1. **Run Calm Regime (Accelerator):** Tightens range -> harvests ~4x fees vs. passive LP.
  2. **Inject Volatility Shock (Brake):** Parses Korean/English catalyst -> exits to 100% USDT -> proves exact USDT LVR saved + clickable Blockscout tx link.
- Conversational EN/KR Desk Copilot letting users adjust risk appetite, divergence breaker bps, range width, and position size in real time.

## Phase 4: Adversarial Self-Audit & Live Deployment (Hours 24–29)
- Deploy live web app + live `POST` APIs (Vercel).
- Run Staff-Engineer Second-Pass Audit (`AUDIT.md`): Security (auth/input/overflow/reentrancy), State/Math precision, Submission compliance.
- Add failing-on-old-code regression tests for every audit finding.

## Phase 5: Hard Freeze, Video QA & Submission (Hours 29–35)
- Zero new core features after `2026-12-02 22:00 UTC`.
- Film 2–3 min demo video showing live Mainnet `177` + Testnet `133` Blockscout links and the 15-second Calm/Shock contrast.
- Write lean 5-second Hero `README.md` (with Implemented vs. Roadmap per Q13).
- Run `submit-audit.mjs` (`exit 0`) and submit on DoraHacks >= 2h before `2026-12-03 04:00 UTC`.

## Explicit Cut Order If Behind (2-Hour Amputation Rule)
1. **Cut #1:** Live web scraping of Korean exchange RSS -> use live Gate.io + curated real HKEX/Korean announcement replay fixtures.
2. **Cut #2:** Full Korean UI localization -> keep English UI + bilingual EN/KR headline parsing and chat understanding.
3. **Cut #3:** Live wallet-connect write flow for judges -> keep Zero-Wallet `/judge` server-signed Testnet `133` tx execution + read-only Mainnet `177` verified contract telemetry.
4. **NEVER CUT:** `BreakwaterVault.sol` verified on HSK Mainnet `177`, real HSKSwap V3 Mainnet pool telemetry, `npm test` (`exit 0`), live `POST` APIs, and the 2-button Calm vs. Shock `/judge` proof.
