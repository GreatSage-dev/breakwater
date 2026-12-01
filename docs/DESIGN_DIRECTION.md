# Breakwater — Design Direction (`UI_CRAFT_WORKFLOW.md` Phase 1)

Extracted directly from the original **Alchemy - Trading Platform** reference showcase (`dribbble.com/shots/26040300` & `26017775` by Sam Halpert / Awsmd) + live production CSS (`alchemymarkets.com`), adapted 100% to **Breakwater (HSKSwap V3 AI Liquidity Manager on HashKey Chain)**.

## 1. Exact Computed Color Tokens
- **Primary Airy Light Ground:** `#FAFAFC` (open white sections `#FFFFFF`, soft ambient radial lavender bloom `rgba(226, 220, 250, 0.55)` -> transparent)
- **Primary Ink:** `#0D091F` (deep obsidian-violet; secondary body `#4B475C`; muted inactive step/meta `#A5A4AB`)
- **Deep Cosmos Contrast Stage (Dark Scroll Act):** `#050724` -> `#0D091F` (body `rgba(255,255,255,0.78)`, giant kinetic backdrop type `rgba(255,255,255,0.06)`)
- **Primary Brand Accent (Strictly <5% Viewport):** `#6438D6` (filled primary pill CTA, active step underline, highlighted keyword), soft lavender `#AA8EFF`
- **Semantic Market Accents:** `#29B797` (`CALM` active V3 fee harvest, hover `#21A586`), `#D97706` (`ELEVATED`), `#E11D48` (`SHOCK` divergence breaker / USDT exit)
- **Architectural Hairlines:** `1px solid rgba(13, 9, 31, 0.08)` on light; `1px solid rgba(255, 255, 255, 0.10)` on dark

## 2. Typography & Spacing Discipline
- **Display & UI Font:** `Poppins` (weights `400`, `500`, `600`) with signature tight editorial tracking `-0.05em` on headings (`-0.03em` on body/buttons).
- **Financial & Technical Data:** `JetBrains Mono` with mandatory `font-variant-numeric: tabular-nums` on every price, tick (`-301538`), basis point (`-50.7 bps`), 6-decimal USDT delta, and SHA-256 receipt hash.
- **Scale:** H1 `clamp(2.75rem, 4.6vw, 4.4rem)` (`line-height: 1.05`, weight `500`), H2 `clamp(2rem, 3.6vw, 3.45rem)`, Body `16px–18px`, Micro-label `12px uppercase`.
- **Generous Whitespace:** `96px–144px` vertical section breathing room on Landing (`/`), `40px–64px` open section pacing on Console (`/console`).

## 3. Anti-Box & Craft Laws (Strict User Mandate)
- **ZERO Text-Inside-Boxes:** Never trap headlines, paragraphs, steps, FAQs, or workflow copy inside bordered/shadowed card boxes. Typography floats directly on open `#FAFAFC` / `#FFFFFF` or `#050724` ground, separated strictly by whitespace and `1px` architectural hairlines.
- **Strict 1-Filled-CTA Rule:** Maximum **1 filled `#6438D6` pill button per view**; secondary actions use clean open hairline pills; destructive unwind uses hairline crimson.
- **Craft Driver (Single Art Director):** `emil-design-eng` (`cubic-bezier(0.23, 1, 0.32, 1)`, `.btn-press` `scale(0.97)`, `scale(0.95)->1` entries, `prefers-reduced-motion` safe) + final `unslop` 9-pass redline + Playwright Desktop (`1440×900`) & Mobile (`390×844`) pixel verification.

## 4. Two-Route Architecture
1. **Landing Page (`/`):** Matches the reference showcase's exact visual rhythm — (1) Airy centered Hero with sculptural luminous orb + orbiting lavender micro-particles + live HSK Mainnet `177` ticker line, (2) Full-bleed `#050724` deep-cosmos scroll stage with giant kinetic background type + floating dark glass live HSKSwap V3 pool telemetry, (3) 3-Step open-ground interactive Breakwater workflow (`Sense Live Pool` -> `Enforce On-Chain Guard` -> `Reconcile 6-Dec Receipt`) paired with a luminous violet perspective-grid tunnel stage, (4) Open-ground 2-column hairline FAQ accordion, (5) Sculptural fanned-glass finale CTA + clean open footer.
2. **Breakwater Console (`/console`):** Dedicated, unjam-packed institutional LP workflow page in the exact same `#FAFAFC` / `Poppins` / `JetBrains Mono` open-ground aesthetic — zero box-soup, clear visual eye-flow: Live Mainnet `177` Pool Strip + optional `Connect Wallet` -> Open V3 Tick Range & Position Bar -> Segmented Workflow Controls (`Live Cycle`, `Bilingual EN/KR Copilot`, `Overnight Stress Drill 11 PM -> 7 AM`, `Emergency Exit`) -> Hairline 6-Decimal Reconciliation Ledger.
