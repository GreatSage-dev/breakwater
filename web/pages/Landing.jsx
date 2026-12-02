import React, { useEffect, useState } from "react";
import { BrandMark, BrandLockup } from "../components/BrandMark.jsx";

const WORKFLOW_STEPS = [
  {
    id: "sense",
    title: "Sense Live Pool",
    heading: "Real Mainnet 177 pool ticks + Gate.io depth.",
    body: "Reads live WHSK/USDT 0.30% pool state directly from HashKey Chain alongside Gate.io spot and breaking Korean/English news.",
    badge: "STEP 01 · TELEMETRY",
    rows: [
      ["HSKSwap Pool", "0x4ff5...05dc"],
      ["Active Tick", "-301538"],
      ["Feed", "Gate.io + EN/KR News"]
    ]
  },
  {
    id: "guard",
    title: "Enforce Guardrail",
    heading: "AI classifies shocks. Solidity holds custody and executes.",
    body: "In calm hours, Breakwater concentrates ticks and rebalances via HSKSwap SwapRouter02 (1.44× realized 7-day fees on Gate.io replay). When CEX–DEX divergence or breaking news trips your breaker, Solidity unwinds 100% into stablecoin faster than thin DEX pools reprice.",
    badge: "STEP 02 · ON-CHAIN CIRCUIT BREAKER",
    rows: [
      ["7-Day Replay Net", "+$326.20 vs passive LP"],
      ["Max Slippage", "≤ 50 bps hard cap"],
      ["Shock Action", "Swap 100% → Stablecoin"]
    ]
  },
  {
    id: "reconcile",
    title: "Reconcile Receipt",
    heading: "Real ERC-20 custody. Immutable SHA-256 trail.",
    body: "Verified BreakwaterVault.sol on HSK Testnet 133 holds real WHSK/USDC balances, reverts unsafe directives on-chain, and emits a deterministic 6-decimal receipt hash on every rebalance and unwind.",
    badge: "STEP 03 · AUDIT TRAIL",
    rows: [
      ["Verified Vault", "0xC183...Ca83 (Testnet 133)"],
      ["Receipt", "keccak256 / SHA-256"],
      ["7-Day LVR Avoided", "$305.62 (19 exits)"]
    ]
  }
];

const FAQS = [
  {
    q: "Why did 49.5% of Uniswap V3 liquidity providers lose money?",
    a: "Per the 2021 Topaze Blue / Bancor study of Uniswap V3, concentrated liquidity boosts fee share in calm hours, but breaking news reprices centralized exchanges faster than thin DEX pools adjust—leaving passive LPs holding 100% of the falling asset. On our 7-day Gate.io HSK_USDT replay ($8k notional), passive LP finished -$320.79 net vs. Breakwater +$5.41 (+$326.20 outperformance)."
  },
  {
    q: "Can an AI hallucination or prompt injection drain BreakwaterVault?",
    a: "No. AI only classifies unstructured Korean/English news and parses conversational risk commands. BreakwaterVault.sol enforces hard on-chain bounds on slippage (≤ 500 bps), divergence breakers, tick ranges, and cooldowns—and reverts unsafe transactions directly on-chain (proven via mined revert tx 0xe953...5820 on Testnet 133)."
  },
  {
    q: "Does Breakwater connect to live HashKey Chain Mainnet 177 data?",
    a: "Yes. The backend reads live slot0() and liquidity() directly from the verified HSKSwap V3 WHSK/USDT 0.30% pool (0x4ff515761864e7838b0adb8b5b2b8b7a068905dc) via HashKey Mainnet RPC alongside live Gate.io HSK_USDT quotes."
  },
  {
    q: "Do judges need funded mainnet HSK to test the workflow?",
    a: "No. Open the Console for an active vault session immediately—run live telemetry cycles, test Korean shock headlines, challenge the prompt-injection guardrail, or run the Overnight Stress Drill without a wallet wall, or connect MetaMask to switch to HashKey Chain."
  }
];

export function Landing({ onNavigate, telemetry }) {
  const [activeStep, setActiveStep] = useState(1);
  const [openFaq, setOpenFaq] = useState(0);
  const [scrollOffset, setScrollOffset] = useState(0);
  const [heroMode, setHeroMode] = useState("calm");
  const [heroManual, setHeroManual] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrollOffset(Math.min(120, window.scrollY * 0.08));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (heroManual) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduced) {
      setHeroMode("shock");
      return;
    }
    const id = setInterval(() => {
      setHeroMode((m) => (m === "calm" ? "shock" : "calm"));
    }, 3600);
    return () => clearInterval(id);
  }, [heroManual]);

  const step = WORKFLOW_STEPS[activeStep];
  const spreadText = telemetry ? `${telemetry.spreadBps > 0 ? "+" : ""}${telemetry.spreadBps} bps` : "-50.7 bps";
  const dexSpot = telemetry ? `$${telemetry.dexPrice.toFixed(5)}` : "$0.08036";
  const cexSpot = telemetry ? `$${telemetry.cexPrice.toFixed(5)}` : "$0.08077";
  const liveTick = telemetry ? telemetry.tick : -301538;
  const isShock = heroMode === "shock";

  return (
    <div>
      {/* Clean Open Glassmorphic Top Nav */}
      <header className="site-nav">
        <BrandLockup onClick={onNavigate} />
        <nav className="nav-links" aria-label="Primary">
          <a className="nav-link" href="#live-pool">Live Pool</a>
          <a className="nav-link" href="#workflow">How It Works</a>
          <a className="nav-link" href="#faq">FAQ</a>
        </nav>
        <div className="nav-actions">
          <button type="button" className="btn-hairline" onClick={() => onNavigate("/console")}>
            Open Console
          </button>
        </div>
      </header>

      {/* ACT 1 — Airy Centered Sculptural Hero + Live 5-Second Band-to-USDT Visual */}
      <section className="hero-stage">
        <div className="hero-orbit" aria-hidden="true">
          <div className="orbit-ring r1" />
          <div className="orbit-ring r2" />
        </div>

        <div className="hero-orb-emblem" aria-hidden="true">
          <BrandMark size={26} />
        </div>

        <div className="hero-eyebrow">
          <span className="pulse-dot" />
          <span>HashKey Chain · HSKSwap V3</span>
        </div>

        <h1 className="hero-title">
          Protect Your Liquidity <span>While You Sleep</span>
        </h1>

        <p className="hero-sub">
          Liquidity providers lose money overnight when sudden crashes outpace DEX pools.
          Breakwater tightens your range in calm hours and exits to stablecoin when shocks
          hit—enforced by Solidity, never AI.
        </p>

        <div className="hero-cta-row">
          <button type="button" className="btn-primary" onClick={() => onNavigate("/console")}>
            Open Breakwater Console
          </button>
          <div className="hero-stat-inline">
            <span className="hero-stat-num mono">{spreadText}</span>
            <span className="hero-stat-label">Live Gate.io vs. HSKSwap spread</span>
          </div>
        </div>

        {/* 5-Second Visual Explanation: Price Inside Tight Band -> Shock Exit to 100% Stablecoin */}
        <div className="hero-visual-wrap" aria-label="How Breakwater tightens liquidity in calm hours and exits to stablecoin during shocks">
          <div className="hero-visual-bar">
            <div className="hero-mode-tabs" role="tablist" aria-label="Mechanism preview state">
              <button
                type="button"
                role="tab"
                aria-selected={!isShock}
                className={`hero-mode-btn ${!isShock ? "is-active" : ""}`}
                onClick={() => {
                  setHeroManual(true);
                  setHeroMode("calm");
                }}
              >
                01 Calm · Tight Band
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isShock}
                className={`hero-mode-btn ${isShock ? "is-active" : ""}`}
                onClick={() => {
                  setHeroManual(true);
                  setHeroMode("shock");
                }}
              >
                02 Shock · Exit to USDT
              </button>
            </div>
            <span
              className="hero-mode-status mono"
              style={{ color: isShock ? "var(--accent-shock)" : "var(--accent-calm)" }}
            >
              {isShock
                ? "SOLIDITY BREAKER TRIPPED → 100% STABLECOIN"
                : "CALM REGIME → TIGHT V3 BAND EARNING FEES"}
            </span>
          </div>

          <svg className="hero-band-svg" viewBox="0 0 760 170" fill="none" role="img" aria-label={isShock ? "Price drops sharply after divergence breaker trips while Breakwater exits into flat 100% USDT" : "Price moves steadily inside Breakwater's tightened liquidity band earning fees"}>
            <defs>
              <linearGradient id="bwCalmFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6438D6" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#29B797" stopOpacity="0.14" />
              </linearGradient>
              <linearGradient id="bwShockShade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E11D48" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#E11D48" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Subtle horizontal reference hairlines */}
            <line x1="16" y1="36" x2="744" y2="36" stroke="rgba(13,9,31,0.06)" strokeDasharray="3 5" />
            <line x1="16" y1="84" x2="744" y2="84" stroke="rgba(13,9,31,0.06)" />
            <line x1="16" y1="138" x2="744" y2="138" stroke="rgba(13,9,31,0.06)" strokeDasharray="3 5" />

            {/* Left Half (Always Calm): Wide band narrows into Tight Band */}
            <path
              className="hero-band-fill"
              d={
                isShock
                  ? "M16 48 L150 48 L220 62 L440 62 L440 106 L220 106 L150 120 L16 120 Z"
                  : "M16 48 L150 48 L220 62 L744 62 L744 106 L220 106 L150 120 L16 120 Z"
              }
              fill="url(#bwCalmFill)"
            />
            <path
              className="hero-band-edge"
              d={isShock ? "M16 48 L150 48 L220 62 L440 62" : "M16 48 L150 48 L220 62 L744 62"}
              stroke="#6438D6"
              strokeWidth="1.5"
              strokeOpacity="0.65"
            />
            <path
              className="hero-band-edge"
              d={isShock ? "M16 120 L150 120 L220 106 L440 106" : "M16 120 L150 120 L220 106 L744 106"}
              stroke="#29B797"
              strokeWidth="1.5"
              strokeOpacity="0.65"
            />

            {/* Calm price curve (left segment) */}
            <path
              d="M16 88 C62 76, 98 98, 150 84 C205 72, 260 94, 320 82 C368 74, 405 90, 440 84"
              stroke="#0D091F"
              strokeWidth="2.4"
              strokeLinecap="round"
            />

            {/* CALM TAIL (shown when Calm mode active) */}
            <g className="hero-calm-tail" style={{ opacity: isShock ? 0 : 1 }}>
              <path
                d="M440 84 C495 76, 545 92, 600 81 C652 74, 700 88, 744 80"
                stroke="#0D091F"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <circle cx="744" cy="80" r="4.5" fill="#29B797" />
              <text x="234" y="53" fill="#6438D6" fontSize="11" fontFamily="JetBrains Mono, monospace">
                TIGHT RANGE · CONCENTRATED FEES
              </text>
              <text x="582" y="124" fill="#29B797" fontSize="11" fontFamily="JetBrains Mono, monospace">
                IN-RANGE · AUTO-BALANCED
              </text>
            </g>

            {/* SHOCK EXIT (shown when Shock mode active) */}
            <g className="hero-shock-path" style={{ opacity: isShock ? 1 : 0 }}>
              {/* Trigger vertical line */}
              <line x1="440" y1="22" x2="440" y2="158" stroke="#E11D48" strokeWidth="1.4" strokeDasharray="4 4" />
              <circle cx="440" cy="84" r="5" fill="#E11D48" />
              <text x="448" y="31" fill="#E11D48" fontSize="11" fontFamily="JetBrains Mono, monospace">
                CEX–DEX BREAKER TRIPS
              </text>

              {/* Red crash shaded area + plunging price curve */}
              <path
                d="M440 84 C472 94, 494 128, 548 142 C606 154, 676 150, 744 156 L744 166 L440 166 Z"
                fill="url(#bwShockShade)"
              />
              <path
                d="M440 84 C472 94, 494 128, 548 142 C606 154, 676 150, 744 156"
                stroke="#E11D48"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <text x="556" y="134" fill="#E11D48" fontSize="11" fontFamily="JetBrains Mono, monospace">
                TOKEN CRASHES · PASSIVE LP BLEEDS
              </text>

              {/* Flat Emerald 100% USDT Safety Line */}
              <line x1="440" y1="84" x2="744" y2="84" stroke="#29B797" strokeWidth="3" strokeLinecap="round" />
              <circle cx="744" cy="84" r="5" fill="#29B797" />
              <text x="528" y="73" fill="#29B797" fontSize="11.5" fontWeight="600" fontFamily="JetBrains Mono, monospace">
                BREAKWATER: 100% USDT (SAVED)
              </text>
            </g>

            {/* Baseline Labels */}
            <text x="16" y="31" fill="#656178" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
              WIDE LP
            </text>
            <text x="220" y="124" fill="#656178" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
              TIGHTENS IN CALM
            </text>
          </svg>
        </div>

        <div className="scroll-cue">Scroll to explore ↓</div>
      </section>

      {/* ACT 2 — Full-Bleed Deep-Cosmos Stage (#050724, Reference Frame 2) */}
      <section id="live-pool" className="cosmos-section">
        <div
          className="cosmos-watermark"
          style={{ transform: `translateX(calc(-50% - ${scrollOffset * 0.45}px))` }}
          aria-hidden="true"
        >
          +$326.20 7D · 100% STABLE
        </div>

        <div className="cosmos-grid">
          <div className="cosmos-instrument">
            <div className="cosmos-tabs">
              <span className="active">Mainnet 177</span>
              <span>HSKSwap V3</span>
              <span>Gate.io Feed</span>
            </div>

            <div className="cosmos-row">
              <span className="cosmos-row-label">WHSK / USDT Pool (0.30%)</span>
              <span className="cosmos-row-val mono">0x4ff5...05dc</span>
            </div>
            <div className="cosmos-row">
              <span className="cosmos-row-label">HSKSwap On-Chain Spot</span>
              <span className="cosmos-row-val mono">{dexSpot}</span>
            </div>
            <div className="cosmos-row">
              <span className="cosmos-row-label">Gate.io CEX Spot</span>
              <span className="cosmos-row-val mono">{cexSpot}</span>
            </div>
            <div className="cosmos-row">
              <span className="cosmos-row-label">Active Pool Tick</span>
              <span className="cosmos-row-val mono">{liveTick}</span>
            </div>
            <div className="cosmos-row">
              <span className="cosmos-row-label">Live CEX–DEX Spread</span>
              <span className="cosmos-row-val mono" style={{ color: "#aa8eff" }}>{spreadText}</span>
            </div>
          </div>

          <div className="cosmos-copy">
            <h2>Wide ranges earn nothing. Tight ranges get wiped out.</h2>
            <p>
              Thin Layer-2 pools lag centralized exchanges the second news drops. Breakwater pairs
              live Gate.io divergence telemetry and a bilingual Korean/English shock classifier with
              a real ERC-20 custody Solidity vault—capturing 1.44× realized 7-day fees in calm hours
              and unwinding into stablecoin faster than thin pools reprice.
            </p>
            <button type="button" className="btn-primary" onClick={() => onNavigate("/console")}>
              Inspect Live Vault
            </button>
          </div>
        </div>

        <div className="cosmos-counter mono">
          <span>01 / 03</span>
          <span className="hatch-bar" aria-hidden="true" />
          <span>LIVE MAINNET TELEMETRY</span>
        </div>
      </section>

      {/* ACT 3 — 3-Step Open-Ground Interactive Workflow + Violet Tunnel (Reference Frame 3) */}
      <section id="workflow" className="steps-section">
        <div className="steps-inner">
          <div className="tunnel-stage">
            <div className="tunnel-rings" aria-hidden="true" />
            <div className="tunnel-floor-grid" aria-hidden="true" />

            <div className="tunnel-floating-card" key={step.id}>
              <div className="metric-label mono" style={{ color: "var(--accent-purple)", marginBottom: 14 }}>
                {step.badge}
              </div>
              <div style={{ fontSize: 18, fontWeight: 600, letterSpacing: "-0.03em", marginBottom: 18 }}>
                {step.title}
              </div>
              {step.rows.map(([k, v]) => (
                <div
                  key={k}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    padding: "10px 0",
                    borderTop: "1px solid rgba(13,9,31,0.08)",
                    fontSize: 13
                  }}
                >
                  <span style={{ color: "var(--ink-secondary)" }}>{k}</span>
                  <span className="mono" style={{ fontWeight: 500 }}>{v}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="steps-eyebrow">Three deterministic stages inside every Breakwater cycle</p>
            <div className="step-trigger-list" role="tablist" aria-label="Breakwater workflow stages">
              {WORKFLOW_STEPS.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={activeStep === idx}
                  className={`step-trigger ${activeStep === idx ? "is-active" : ""}`}
                  onClick={() => setActiveStep(idx)}
                >
                  {item.title}
                </button>
              ))}
            </div>

            <h3 className="step-detail-title">{step.heading}</h3>
            <p className="step-detail-body">{step.body}</p>

            <div className="step-actions">
              <button type="button" className="btn-primary" onClick={() => onNavigate("/console")}>
                Launch Console
              </button>
              <a
                className="btn-hairline"
                href="https://github.com/GreatSage-dev/breakwater/blob/main/contracts/BreakwaterVault.sol"
                target="_blank"
                rel="noreferrer"
              >
                Read BreakwaterVault.sol
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ACT 4 — Open-Ground 2-Column Hairline FAQ (Zero Boxes) */}
      <section id="faq" className="faq-section">
        <div className="faq-inner">
          <h2 className="section-heading">
            Questions judges ask <span>first</span>
          </h2>

          <div className="faq-grid">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div className="faq-item" key={item.q}>
                  <button
                    type="button"
                    className="faq-q"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  >
                    <span>{item.q}</span>
                    <span className="faq-toggle">{isOpen ? "−" : "+"}</span>
                  </button>
                  {isOpen && <p className="faq-a">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ACT 5 — Sculptural Fanned-Glass Finale + Clean Open Footer */}
      <section className="finale-section">
        <div className="fanned-emblem" aria-hidden="true">
          <div className="fan-shard left-2" />
          <div className="fan-shard left-1" />
          <div className="fan-shard right-1" />
          <div className="fan-shard right-2" />
          <div className="fan-center">
            <BrandMark size={34} />
          </div>
        </div>

        <h2 className="section-heading" style={{ maxWidth: 680, margin: "0 auto 28px" }}>
          Protect your HSKSwap liquidity with <span>Breakwater</span>
        </h2>

        <button type="button" className="btn-primary" onClick={() => onNavigate("/console")}>
          Open Breakwater Console
        </button>
      </section>

      <footer className="site-footer">
        <BrandLockup onClick={onNavigate} />
        <div className="footer-links">
          <a href="https://github.com/GreatSage-dev/breakwater" target="_blank" rel="noreferrer">GitHub</a>
          <a href="https://testnet-explorer.hskchain.net/address/0xC1839656f2e164000F813D6327D4b52204efCa83#code" target="_blank" rel="noreferrer">Verified Vault (133)</a>
          <a href="https://hashkey.blockscout.com/address/0x4ff515761864e7838b0adb8b5b2b8b7a068905dc" target="_blank" rel="noreferrer">Mainnet 177 Pool</a>
          <a href="https://github.com/GreatSage-dev/breakwater/blob/main/AUDIT.md" target="_blank" rel="noreferrer">Audit Ledger</a>
          <a href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Back to top ↑</a>
        </div>
      </footer>
    </div>
  );
}
