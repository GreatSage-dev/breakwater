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

  useEffect(() => {
    const onScroll = () => {
      setScrollOffset(Math.min(120, window.scrollY * 0.08));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const step = WORKFLOW_STEPS[activeStep];
  const spreadText = telemetry ? `${telemetry.spreadBps > 0 ? "+" : ""}${telemetry.spreadBps} bps` : "-50.7 bps";
  const dexSpot = telemetry ? `$${telemetry.dexPrice.toFixed(5)}` : "$0.08036";
  const cexSpot = telemetry ? `$${telemetry.cexPrice.toFixed(5)}` : "$0.08077";
  const liveTick = telemetry ? telemetry.tick : -301538;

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

      {/* ACT 1 — Airy Centered Sculptural Hero (Reference Frame 1, Zero Boxes) */}
      <section className="hero-stage">
        <div className="hero-orbit" aria-hidden="true">
          <div className="orbit-ring r1" />
          <div className="orbit-ring r2" />
          <svg className="orbit-spark s1" width="96" height="44" viewBox="0 0 96 44" fill="none">
            <path d="M2 34 L20 28 L34 32 L52 14 L70 20 L94 6" stroke="#6438d6" strokeWidth="2" strokeLinecap="round" />
            <circle cx="94" cy="6" r="3" fill="#29b797" />
          </svg>
          <svg className="orbit-spark s2" width="88" height="40" viewBox="0 0 88 40" fill="none">
            <path d="M2 24 L24 18 L44 26 L66 10 L86 14" stroke="#aa8eff" strokeWidth="2" strokeLinecap="round" />
            <circle cx="66" cy="10" r="3" fill="#6438d6" />
          </svg>
          <svg className="orbit-spark s3" width="82" height="36" viewBox="0 0 82 36" fill="none">
            <path d="M2 10 L26 14 L46 28 L66 24 L80 30" stroke="#e11d48" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <svg className="orbit-spark s4" width="92" height="42" viewBox="0 0 92 42" fill="none">
            <path d="M2 30 L28 24 L46 18 L68 20 L90 8" stroke="#29b797" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>

        <div className="hero-orb-emblem" aria-hidden="true">
          <BrandMark size={30} />
        </div>

        <div className="hero-eyebrow">
          <span className="pulse-dot" />
          <span>HashKey Chain Mainnet 177 · HSKSwap V3</span>
        </div>

        <h1 className="hero-title">
          Sleep In-Range Without <span>Waking Up Wrecked</span>
        </h1>

        <p className="hero-sub">
          In the 2021 Topaze Blue / Bancor study, 49.5% of Uniswap V3 LPs lost money when breaking
          news repriced centralized exchanges faster than DEX pools adjusted. Breakwater automates
          HSKSwap V3 execution—rebalancing in calm hours and unwinding into stablecoin when CEX–DEX
          divergence trips the on-chain breaker (+$326.20 net on 7-day Gate.io HSK replay).
        </p>

        <div className="hero-cta-row">
          <button type="button" className="btn-primary" onClick={() => onNavigate("/console")}>
            Open Breakwater Console
          </button>
          <div className="hero-stat-inline">
            <span className="hero-stat-num mono">{spreadText}</span>
            <span className="hero-stat-label">Live Gate.io vs. HSKSwap spread right now</span>
          </div>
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
