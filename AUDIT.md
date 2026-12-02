# Breakwater — Staff-Engineer Second-Pass Audit Ledger (`AUDIT.md`)

**Scope:** Backend & Smart Contract Pass (2026-12-01) — Security (`S`), State/Settlement Math (`B`), and Media/Submission Compliance (`M`).  
Every `S` and `B` finding below was fixed and locked behind a regression test that fails on the prior implementation.

---

## Security Findings (`S`)

| ID | Component | Finding | Fix Applied | Regression Test |
| :--- | :--- | :--- | :--- | :--- |
| **S1** | `src/server.mjs` | Missing defensive response headers (`X-Content-Type-Options`, `X-Frame-Options`) and unbounded `simulatedVolumeUsdt` / `headline` inputs on `POST /api/evaluate`. | Added `nosniff` + `DENY` headers; clamped `simulatedVolumeUsdt` to `[100, 10_000_000]` and `headline`/`message` to `<= 500` chars. | `test/backend.test.mjs` step 6 (`exit 0`) |
| **S2** | `src/classifier.mjs`, `src/server.mjs` | Conversational policy parser silently clamped out-of-range directives (e.g., `slippage 9000 bps`) instead of explicitly refusing them and leaving policy untouched. | Refactored `parsePolicyDirective` to emit explicit `refused[]` reasons and leave active policy unchanged when directives exceed Solidity hard bounds (`5..500` slippage, `10..2000` breaker, `10..3600s` cooldown). | `test/backend.test.mjs` step 6 (`exit 0`) |
| **S3** | `api/[route].mjs`, `src/routes.mjs` | Uncaught `JSON.parse` outside `try/catch` (500 crash), duplicated routes missing 64 KB cap, and ephemeral Vercel lambda state drift. | Extracted single shared `src/routes.mjs` handler for both Node and Vercel, wrapped JSON parsing cleanly (`400`/`413`), and added server-validated stateless policy sync. | `test/backend.test.mjs` step 7 (`exit 0`) |
| **S4** | `src/classifier.mjs` | Substring exit match triggered emergency unwind on negated phrasing (`"do not exit"` / `"explain exit"`). | Added bilingual EN/KR negation & question guard before activating `shouldExit`. | `test/backend.test.mjs` step 7 (`exit 0`) |

---

## State & Settlement Edge Bugs (`B`)

| ID | Component | Finding | Fix Applied | Regression Test |
| :--- | :--- | :--- | :--- | :--- |
| **B1** | `contracts/BreakwaterVault.sol` | `deployCalmRange` allowed `centerTick ± halfWidthTicks` to exceed Uniswap V3 `MIN_TICK`/`MAX_TICK` (`±887272`) and allowed entering `inPool = true` with zero WHSK and zero USDT inventory. | Added `MIN_TICK`/`MAX_TICK` `int256` bounds check (`TickOutOfBounds`) and zero-inventory guard (`ZeroAmount`). | `test/BreakwaterVault.test.cjs` `AUDIT REGRESSION (B1)` (`exit 0`) |
| **B2** | `package.json` | `npx hardhat test` double-executed `test/backend.test.mjs` under Mocha before `node --test` ran it again. | Scoped `test:contracts` explicitly to `test/BreakwaterVault.test.cjs`. | `npm test` (`5/5` contract + `1/1` backend, zero duplicates) |
| **B3** | `src/engine.mjs`, `web/pages/Console.jsx` | Duplicate `emergency-exit` calls minted bogus `$0` receipts (drifting from Solidity `AlreadyExited`), and Calm preset showed `ELEVATED (2.9×)` under a hardcoded `4.1×` header. | Enforced `409 Conflict` (`AlreadyExited`) in `engine.mjs`, disabled button when already in 100% USDT, added explicit `15 bps` Calm preset vs. live pool check, and made multiplier label dynamic. | `test/backend.test.mjs` step 7 + Playwright live run (`exit 0`) |

---

## Media & Submission Compliance Checklist (`M`)

- [x] **Live Testnet `133` Real ERC-20 Custody & Swap Verification:** Source-verified `BreakwaterVault` (`0xC1839656f2e164000F813D6327D4b52204efCa83`, `is_verified: true`) wired to verified `WHSK`, `USDC`, and `SwapRouter02` with live Fund (`0.02 HSK`), Calm 50% Swap, Mined Reverted Guardrail Refusal (`185 bps`), and Shock 100% Unwind receipts in `data/deployments.json` and `README.md`.
- [x] **Reproducible 7-Day Replay (`data/backtest-7d.json`):** Replayed 168 real Gate.io `HSK_USDT` 1h candles (`$195,025` vol): Passive `-$320.79` net vs. Breakwater `+$5.41` net (`+$326.20` outperformance, `1.44×` realized 7d fees, `$305.62` LVR avoided, `19` exits).
- [x] **Live Deployed Web URL + Real `POST` Routes:** Zero static-JSON fakeouts — live `GET` and interactive `POST` routes verified `200 OK` on `https://usebreakwater.vercel.app/`.
- [x] **Honest Labeling:** Cites 2021 Topaze Blue / Bancor study for `49.5%`, reports measured 7-day replay numbers instead of theoretical `4×`, and separates *Live Mainnet 177 Telemetry* from *Simulated Overnight Stress Drill*.
- [ ] **Demo Video Compliance:** `<= 3 min` crisp walkthrough (`60–90s` target), `-14 LUFS` normalized audio, showing live `usebreakwater.vercel.app` + Blockscout verified contract/txs (including mined reverted refusal tx).
- [ ] **Triple Proof & DoraHacks Submit:** Public GitHub (`25+` atomic commits on `GreatSage-dev/breakwater`), live URL (`https://usebreakwater.vercel.app/`), demo video URL — run `submit-audit.mjs` and submit >= 2h before `2026-12-03 04:00 UTC` (`13:00 KST`).
