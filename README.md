# Breakwater

**Autonomous HSKSwap V3 liquidity & inventory execution vault on HashKey Chain (`Track 1: AI Agent Trading`).**

Per the [2021 Topaze Blue / Bancor study](https://arxiv.org/abs/2111.09192), **49.5% of Uniswap V3 LPs lost money**: wide ranges under-earn, while tight ranges bleed when CEXs reprice faster than thin DEX pools.

- **AI monitors:** reads live Gate.io `HSK_USDT` vs. Mainnet `177` spread, Korean/English news, and plain-language risk directives.
- **Solidity executes:** `BreakwaterVault.sol` holds real `WHSK`/`USDC` custody, swaps via `SwapRouter02` in calm hours, and unwinds 100% into stablecoin when CEX–DEX divergence trips hard on-chain caps no prompt can override.

## Verified Proof

| Proof | Result | Link |
| :--- | :--- | :--- |
| **Live App** | Zero-wallet console + API + RainbowKit | [`usebreakwater.vercel.app`](https://usebreakwater.vercel.app/) |
| **Testnet `133` Vault** | Verified ERC-20 custody + `SwapRouter02` | [`0xC183...Ca83`](https://testnet-explorer.hskchain.net/address/0xC1839656f2e164000F813D6327D4b52204efCa83#code) |
| **Live Txs (`133`)** | Real swaps + mined revert (`185 bps`) | [Fund](https://testnet-explorer.hskchain.net/tx/0x6e8651f0399ef162c7d13f80a010bb026c935479aa6b0d1355fde87c3d218e3b) · [Calm](https://testnet-explorer.hskchain.net/tx/0xaf02ec26ff46f31c0fa0f4a49e7b197dcbd56f90bae855226d710add946f55f3) · [Revert](https://testnet-explorer.hskchain.net/tx/0xe9532c7aa093218e551405f81eea3b8c8363f0777f06c8de4ad73bf4c8bd5820) · [Shock](https://testnet-explorer.hskchain.net/tx/0x6c19497795a56ebac992c55fe538620966b2069f21ea69e1d937598986f9358e) |
| **7d Gate.io Replay** | `168h` (`$195k` vol): Passive `-$320.79` vs. Breakwater `+$5.41` (**`+$326.20`** net, `1.44×` fees, `19` exits) | [`backtest-7d.json`](./data/backtest-7d.json) |
| **Mainnet `177` Pool** | Live `slot0()` + `liquidity()` (`WHSK/USDT`) | [`0x4ff5...05dc`](https://hashkey.blockscout.com/address/0x4ff515761864e7838b0adb8b5b2b8b7a068905dc) |
| **Audits** | 7 findings patched + regression tests | [`AUDIT.md`](./AUDIT.md) |

## Verify Locally

```bash
npm install && npm test
```

`npm run backtest` (168h replay) · `npm run probe` (Mainnet `177`) · `npm start` (`:3001`).

## Today vs. Next

- **Today:** Verified ERC-20 custody & `SwapRouter02` swaps + mined revert on Testnet `133`, 7-day Gate.io replay, live Mainnet `177` reader, EN/KR copilot, and regression tests.
- **Next:** Mainnet `177` migration (`npm run deploy:mainnet`) and direct V3 `NonfungiblePositionManager` NFT custody once deployed on HSKSwap.
