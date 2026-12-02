# Senior gap audit: Breakwater

`2026-12-02` · Stage assumed: **Hackathon MVP / Pre-Mainnet Launch (HSK Chain Horizon Hackathon · Seoul)** · Read fully: `contracts/BreakwaterVault.sol`, `src/*.mjs`, `api/[route].mjs`, `web/App.jsx`, `web/main.jsx`, `web/wagmi.js`, `web/pages/Landing.jsx`, `web/pages/Console.jsx`, `web/styles.css`, `vercel.json`, `package.json`, `test/*`. Screens inspected live via Playwright at Desktop (`1440×900`) and Mobile (`390×844`): `/`, `/console`, and RainbowKit modal.

> This is a gap-finding self-check, not an assurance audit. Closing these gaps brings the app close to what a senior engineer and designer would build; it doesn't certify that it is secure, production-ready or well designed.

---

## Verdict

**Senior Engineer:** The core idea, deterministic `BigInt` 6-decimal accounting, live Mainnet `177` pool probe, and clean atomic git history are far ahead of typical hackathon repos. However, the Vercel serverless wrapper (`api/[route].mjs`) has two critical production flaws—an uncaught `JSON.parse` outside `try/catch` and ephemeral in-memory state that will silently drop policy updates across lambda instances—plus noticeable invariant drift between `BreakwaterVault.sol` and `src/engine.mjs`.

**Senior Product Designer:** Visually, `/` and `/console` feel genuinely art-directed, airy, and free of box soup, with strong typography and zero horizontal overflow on desktop or phone. The gaps are classic first-pass polish defects: zero `:focus-visible` keyboard focus rings, muted `11px` labels falling below WCAG AA contrast (`#9b97ad` on `#fafafc` ≈ 2.8:1), two competing filled primary buttons in the first viewport of `/`, and a live demo mismatch where clicking "Calm HK Orderflow" triggers `ELEVATED (2.9×)` next to a hardcoded `(4.1×)` label.

**Engineering: 5/10** *(capped at 5 by 2 Critical serverless bugs)* · **Design: 7/10**

| Engineering area | Score | One-line reason |
| :--- | :---: | :--- |
| 1. Security and access control | 6 | Hard bounds in Solidity & server headers exist, but `api/[route].mjs` skips body-size/reason caps and `parsePolicyDirective` has a negation loophole (`"don't exit"` exits). |
| 2. Data model and integrity | 5 | 6-decimal `BigInt` math is clean, but `api/[route].mjs` keeps mutable state in ephemeral lambda RAM and `engine.mjs` lacks `AlreadyExited` / cooldown parity with Solidity. |
| 3. Architecture and boundaries | 6 | Clean separation of `src/` vs `web/`, but all 6 HTTP routes are copy-pasted verbatim across `src/server.mjs` and `api/[route].mjs`. |
| 4. Error handling and resilience | 5 | Cold-start telemetry fallback is solid, but `api/[route].mjs:23` parses JSON outside `try/catch` (500 crash) and `web/App.jsx:22,31` silently swallows fetch failures. |
| 5. Testing and verification | 7 | `5/5` Hardhat tests + `1/1` HTTP integration suite pass (`exit 0`), but `api/[route].mjs` and negation/double-exit paths are untested and there is no CI workflow. |
| 6. Code hygiene and consistency | 7 | Zero `TODO`/`mockData`/`Math.random`, clean 16-commit trail, but `Console.jsx` is 627 lines and `styles.css` is 1,101 lines. |
| 7. Performance | 7 | Fast `2.3s` core build and parallel `Promise.all` telemetry, though RainbowKit pushed main chunk to `961 kB` (`300 kB` gzip) without code-splitting `/console`. |
| 8. Operations and delivery | 6 | `vercel.json` + deploy scripts exist, but contracts are not yet deployed to `133`/`177` and no `.env.example` exists. |
| 9. Dependencies and configuration | 6 | Lockfile committed and zero `npm audit` criticals (`10` high dev-only Hardhat transitive advisories), but `web/wagmi.js:33` ships a dummy `0000...` WalletConnect Project ID. |
| 10. Docs and developer experience | 8 | Crisp 270-word `README.md` passing `frame-lint`, `AUDIT.md`, and `DESIGN_DIRECTION.md`; missing `.env.example` and `verify`/`check:words` npm scripts. |
| 11. Product and scope judgement | 8 | Focused single-joint DeFi workflow with zero dead navigation links; live Calm preset vs. `-51 bps` spread mismatch needs alignment. |

| Design and UX area | Score | One-line reason |
| :--- | :---: | :--- |
| 1. Hierarchy and layout | 7 | Strong open-ground rhythm and zero box soup, but `/` shows two competing filled purple primary buttons in the first viewport. |
| 2. Typography | 7 | Tight `Poppins` + `JetBrains Mono` `tabular-nums` looks sharp, though `styles.css` accumulated 16 distinct `font-size` declarations. |
| 3. Colour, contrast and theming | 6 | Restrained palette, but `--ink-muted: #9b97ad` on `#fafafc` is ~2.8:1 (fails WCAG AA 4.5:1) and 5 raw hexes sit outside `:root` in `Landing.jsx`. |
| 4. Component consistency | 6 | 31 inline `style={{}}` overrides (`23` in `Console.jsx`, `8` in `Landing.jsx`) and 9 distinct border-radii across `styles.css`. |
| 5. Navigation and IA | 8 | Clean 2-route split (`/` + `/console`), clear active tab state, and mark-only collapse on mobile. |
| 6. Core flows and feedback | 6 | Clicking "Calm HK Orderflow" triggers `ELEVATED (2.9×)` next to hardcoded `4.1×`; `Refresh Mainnet 177` has zero loading/done feedback; `Emergency Exit` stays enabled even when already exited. |
| 7. Forms and input | 7 | Visible labels and disabled busy states exist, but `.open-input` removes `outline: none` without a visible keyboard focus ring. |
| 8. States: loading, empty, error, success | 6 | Good empty ledger message and live receipt banner, but failed `/api/telemetry` or `/api/state` fetches leave `Loading…` stuck forever with no retry banner. |
| 9. Accessibility | 5 | Zero `:focus-visible` rules across 1,101 lines of CSS, `outline: none` on `.open-input`, and low-contrast muted labels (`~2.8:1`). |
| 10. Responsive and mobile | 8 | `0` horizontal overflow (`390 === 390`) on both `/` and `/console`, single-row scrollable tabs, clean mark-only header. |
| 11. Copy and microcopy | 8 | Concrete, plain-English, zero AI slop buzzwords; only minor mismatch between hardcoded `4.1×` label and dynamic `2.9×` elevated state. |

---

## Fix first

1. **[Engineering · Critical · Effort S] Uncaught `JSON.parse` + Ephemeral Serverless State + Duplicated Routes (`api/[route].mjs` & `src/server.mjs`)**
   - **What's wrong:** `api/[route].mjs:23` calls `JSON.parse` before `try {`, crashing Vercel with 500 on invalid JSON; `const engine = new BreakwaterEngine()` at line 6 resets state across Vercel lambda invocations; and all 6 route handlers are copy-pasted from `src/server.mjs` (missing the 64 KB size cap and reason cap).
   - **Why a senior cares:** On Vercel, a judge updating risk policy in `/api/chat` and then running `/api/evaluate` can silently lose their policy change on the next request.
   - **Evidence:** `api/[route].mjs:6,23,46-93` vs `src/server.mjs:62-155`.
   - **Fix:** Extract one shared `src/routes.mjs` handler used by both `src/server.mjs` and `api/[route].mjs`, wrap JSON parsing inside `try`, and accept client-provided `policy` state (strictly re-validated against Solidity hard bounds on the server) so multi-step Vercel demos stay 100% consistent across lambdas.

2. **[Engineering · High · Effort S] Negation Loophole in Conversational Exit Parser (`src/classifier.mjs:142-148`)**
   - **What's wrong:** `parsePolicyDirective` sets `shouldExit = true` whenever the message contains `"exit"`, `"pull"`, or `"unwind"` anywhere—so `"don't exit"` or `"never pull liquidity"` triggers an immediate emergency unwind!
   - **Why a senior cares:** Money-moving NLP commands must never fire on negated or informational sentences.
   - **Evidence:** `src/classifier.mjs:142-148`.
   - **Fix:** Guard `shouldExit` against negation/question words (`don't`, `do not`, `never`, `not`, `explain`, `how`, `안`, `하지 마`, `말고`) and add a regression test.

3. **[Engineering · High · Effort S] JS Engine vs. Solidity Contract Invariant Drift (`src/engine.mjs:121-225` vs `BreakwaterVault.sol:260-285`)**
   - **What's wrong:** `BreakwaterVault.sol` reverts with `AlreadyExited()` if exiting when already in `100% USDT`, whereas `src/engine.mjs` allows repeated `POST /api/emergency-exit` calls that emit bogus `$0.000000` receipts and increment `nonce`.
   - **Why a senior cares:** Off-chain execution engine and on-chain vault must obey the exact same state machine.
   - **Evidence:** `contracts/BreakwaterVault.sol:269,281` vs `src/engine.mjs:154-200`.
   - **Fix:** Throw a clear `Already in 100% USDT safety mode` 409/400 error in `engine.mjs` when `!inPool && whskBalance18 === 0n`, and disable `Emergency Exit` in `Console.jsx` when already safely exited.

4. **[Engineering + Design · High · Effort S] Live "Calm HK Orderflow" Preset Mismatch & Hardcoded `4.1×` Label (`web/pages/Console.jsx:239,308`)**
   - **What's wrong:** Because live HSKSwap currently lags Gate.io by `-51 bps` (`>= 40 bps`), clicking `Calm HK Orderflow (Accelerator)` runs as `ELEVATED (2.9×)` directly beneath a hardcoded `Fees Harvested (4.1×)` label (confirmed in Playwright screenshot `steps/356/media_0.png`).
   - **Why a senior cares:** Judges notice immediately when a screen promises `4.1×` and delivers `2.9×` on the hero button.
   - **Evidence:** `web/pages/Console.jsx:239,308-315` and Playwright run `steps/356/media_0.png`.
   - **Fix:** Support an explicit `overrideSpreadBps` option on `POST /api/evaluate` for the "Calm Orderflow (15 bps)" preset (clearly labeled as simulated calm spread vs. live `-51 bps` pool button), and display the live computed multiplier (`4.1×` / `2.9×` / `4.8×`) dynamically in the KPI label.

5. **[Design · High · Effort S] WCAG AA Contrast & Missing `:focus-visible` Keyboard Focus Rings (`web/styles.css:10,670`)**
   - **What's wrong:** `--ink-muted: #9b97ad` on `#fafafc` yields `~2.8:1` contrast (fails WCAG AA `4.5:1`), `.open-input` sets `outline: none`, and there are `0` `:focus-visible` rules across 1,101 lines of CSS.
   - **Why a senior cares:** Fails baseline accessibility and makes keyboard navigation invisible.
   - **Evidence:** Automated scan: `OUTLINE_NONE: 1 | FOCUS_VISIBLE: 0`; `web/styles.css:10`.
   - **Fix:** Darken `--ink-muted` to `#656178` (`~5.8:1` AA PASS) and add a crisp `2px solid var(--accent-purple)` `:focus-visible` ring on all interactive controls.

6. **[Design · High · Effort S] Competing Primary Buttons on `/` + Swallowed Errors & Silent Refresh on `/console` (`Landing.jsx:93`, `App.jsx:22,31`, `Console.jsx:209`)**
   - **What's wrong:** `/` shows two filled `#6438D6` buttons in the initial viewport (navbar + hero); `App.jsx` swallows API errors in empty `catch {}` blocks leaving `Loading…` stuck; `Refresh Mainnet 177` gives zero feedback.
   - **Fix:** Change Landing navbar `Open Console` to `.btn-hairline` (leaving 1 hero filled CTA), surface a clean retryable error line in `Console.jsx` if `/api/telemetry` or `/api/state` fails, and show live `Refreshing…` / updated timestamp feedback on refresh.

7. **[Engineering · Medium · Effort S] Broken Dummy WalletConnect Project ID & Bundle Code-Splitting (`web/wagmi.js:33`, `web/App.jsx`)**
   - **What's wrong:** `web/wagmi.js:33` passes `"00000000000000000000000000000000"` to RainbowKit `getDefaultConfig`, so clicking WalletConnect QR fails relay auth unless `VITE_WALLETCONNECT_PROJECT_ID` is set; plus RainbowKit (`961 kB`) loads eagerly even on `/`.
   - **Fix:** Use `connectorsForWallets` to include WalletConnect only when `VITE_WALLETCONNECT_PROJECT_ID` is set (always shipping OKX, MetaMask, Rainbow, Coinbase, Injected cleanly), and lazy-load `/console` (plus its RainbowKit providers) with `React.lazy` so `/` loads instantly at `<180 kB`!

---

## Engineering findings (Additional)

- **Medium · Effort S · `contracts/BreakwaterVault.sol:224-255`:** `deployCalmRange` and `exitToUSDT` trust the `operator` address for `feeDeltaUsdt6` and `usdtProceedsFromWhsk6` with no upper sanity cap. *Fix:* Add a `maxSingleFeeDeltaUsdt6` sanity cap and `paused` emergency boolean controllable by `owner`.
- **Medium · Effort S · `.env.example` & `package.json`:** Missing `.env.example` documenting `DEPLOYER_PRIVATE_KEY`, `OPENAI_API_KEY`, and `VITE_WALLETCONNECT_PROJECT_ID`, and missing King's Court standard `verify` + `check:words` scripts in `package.json`.
- **Low · Effort S · `npm audit`:** `0` critical, `10` high, `3` moderate, `12` low—all inside Hardhat devDependencies (`glob`/`lodash`), none shipped in `dist/` or `src/`.

## Design and UX findings (Additional)

- **Medium · Tell · Effort S · `web/pages/Console.jsx` (`23` inline styles) & `web/pages/Landing.jsx` (`8` inline styles, `5` raw hexes):** Inline style overrides and raw hex colors bypass `web/styles.css` tokens. *Fix:* Move repeated inline styles into named CSS classes and token variables.
- **Low · Tell · Effort M · `web/pages/Console.jsx` (`627` lines):** Combines live cycle, copilot, overnight stress drill, and audit ledger in one file. Worth splitting if extended further.

---

## What reads as AI-generated (Code & Design Tells)

1. **Duplicated Route Layer (Risky Tell):** `api/[route].mjs` copies `src/server.mjs` route-by-route instead of sharing one handler.
2. **Swallowed `catch {}` Blocks (Risky Tell):** `web/App.jsx:22,31` silently ignores fetch errors.
3. **Scattered Inline Styles & Raw Hexes (Perception Tell):** 31 `style={{}}` overrides across `Landing.jsx` and `Console.jsx`, plus 16 CSS font sizes and 9 border-radii.
4. **Hardcoded Metric Label (Trust Tell):** `Fees Harvested (4.1×)` stayed static even when the engine switched to `2.9×` in `ELEVATED` regime.

---

## Already at senior level

- **Deterministic 6-Decimal Integer Accounting (`src/engine.mjs`, `contracts/BreakwaterVault.sol`):** Zero floats, zero `Math.random()`, immutable `keccak256`/`SHA-256` reconciliation receipts.
- **Live Mainnet `177` Pool Integration (`src/telemetry.mjs`, `scripts/phase0-probe.mjs`):** Reads real `slot0()` and `liquidity()` from verified `WHSK/USDT` 0.30% pool `0x4ff5...05dc` with zero-cold-start fallback.
- **Explicit Prompt-Injection Guardrail Refusal (`src/classifier.mjs`, `test/backend.test.mjs`):** Out-of-bounds directives (`9000 bps` slippage) are visibly refused without mutating vault policy.
- **Responsive Open-Ground Visual Craft (`Landing.jsx`, `Console.jsx`):** Zero box soup, Concept #1 mark-only collapse on mobile, `0` horizontal overflow at `1440×900` and `390×844`, `0` console errors in Playwright.
- **Organic Git Hygiene:** 16 clean, semantic atomic commits on `GreatSage-dev/breakwater`.

---

## Not checked

- Live Vercel deployment runtime (`https://*.vercel.app`) — not yet deployed.
- Live on-chain contract deployment and Blockscout source verification on HSK Testnet `133` and HSK Mainnet `177` — pending funded deployer key.
- Real MetaMask / OKX Wallet hardware signing flow — verified RainbowKit modal render and chain definitions, not live extension signing.
- Automated `axe-core` WCAG scan and demo video `-14 LUFS` audio check — pending final pre-submit pass.

---

## Re-audit when

Re-run after closing the 7 **Fix first** items, deploying to Vercel, and deploying `BreakwaterVault.sol` to HSK Testnet `133` + Mainnet `177`.
