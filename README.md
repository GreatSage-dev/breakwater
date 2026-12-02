# Breakwater

**Sleep In-Range Without Waking Up Wrecked.**

49.5% of Uniswap V3 liquidity providers lost money—most while asleep. Wide ranges earn almost nothing, while tight ranges get wiped out when breaking news moves centralized exchanges faster than on-chain pools reprice.

**Breakwater** protects **HSKSwap V3** liquidity on **HashKey Chain** (`Track 1: AI Agent Trading`):
- **AI reads the messy world:** parses Korean/English market news and plain-language risk commands.
- **Solidity moves the money:** `BreakwaterVault.sol` tightens V3 ranges in calm hours for **~4x fee capture**, and exits to **100% USDT** before shocks hit—under hard on-chain slippage, spread-breaker, and cooldown caps no prompt can override.

## Live Proof

| Layer | Status | Proof |
| :--- | :--- | :--- |
| **HSK Mainnet `177` Pool** | Live | Reads real `WHSK/USDT` 0.30% pool [`0x4ff5...05dc`](https://hashkey.blockscout.com/address/0x4ff515761864e7838b0adb8b5b2b8b7a068905dc) + Gate.io `HSK_USDT` |
| **Smart Contract** | Live on Testnet `133` | [`0x400e...E8f0`](https://testnet-explorer.hskchain.net/address/0x400eB97BF37d99073E6f5e69f63AB1734d3CE8f0) · [Calm Tx](https://testnet-explorer.hskchain.net/tx/0xc3017658247011be6b41df5b57118b7d9c663fb4271b50b2317781278c27a0a2) · [Shock Tx](https://testnet-explorer.hskchain.net/tx/0x178518e164d2530b66952b960751f655fe8cec8a8ef588260031802f187044ca) |
| **Backend & EN/KR Copilot** | Passing | Live `/api/telemetry`, `/api/evaluate`, `/api/chat`, `/api/emergency-exit` |
| **Security Audit** | Complete | 4 fixes (`S1`, `S2`, `B1`, `B2`) + regression tests in [`AUDIT.md`](./AUDIT.md) |

## Verify in 2 Commands

```bash
npm install && npm test
```

- `npm run probe` — live HSK Mainnet `177` pool tick, liquidity, and Gate.io spread.
- `npm start` — runs backend API on `http://localhost:3001`.

## Built Today vs. Next

- **Today:** Live Mainnet `177` pool + Gate.io reader, tested `BreakwaterVault.sol`, bilingual EN/KR shock classifier with hard-cap prompt refusal, and `AUDIT.md`.
- **Next:** 8-Hour Night (`11 PM -> 7 AM`) web terminal, HSK Testnet `133` + Mainnet `177` contract verification, and live V3 position-manager custody.
