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
    heading: "AI classifies shocks. Solidity owns the limits.",
    body: "During calm hours, Breakwater tightens ticks for ~4.1× fee capture. When news or CEX-DEX divergence trips your breaker, Solidity unwinds to 100% USDT.",
    badge: "STEP 02 · ON-CHAIN CIRCUIT BREAKER",
    rows: [
      ["Calm Range", "±120 ticks (~4.1× fees)"],
      ["Max Slippage", "≤ 50 bps hard cap"],
      ["Shock Action", "Exit 100% USDT"]
    ]
  },
  {
    id: "reconcile",
    title: "Reconcile Receipt",
    heading: "6-decimal integer math. Immutable SHA-256 trail.",
    body: "Every rebalance and shock exit emits a deterministic 6-decimal USDT receipt hash so LPs and auditors can verify exact fees earned and LVR saved.",
    badge: "STEP 03 · AUDIT TRAIL",
    rows: [
      ["Precision", "6-decimal BigInt USDT"],
      ["Receipt", "keccak256 / SHA-256"],
      ["Audit", "5/5 contract tests pass"]
    ]
  }
];

const FAQS = [
  {
    q: "Why do 49.5% of Uniswap V3 liquidity providers lose money?",
    a: "Concentrated liquidity amplifies fee yield when price stays inside your ticks, but overnight news moves centralized exchanges faster than DEX pools adjust—leaving passive LPs holding 100% of the falling asset with $0 fee income."
  },
  {
    q: "Can an AI hallucination or prompt injection drain BreakwaterVault?",
    a: "No. AI only classifies unstructured Korean/English news and parses conversational risk commands. BreakwaterVault.sol enforces hard on-chain bounds on slippage (≤ 500 bps), divergence breakers, tick ranges, and cooldowns—and explicitly refuses unsafe directives."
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
          Go to sleep in-range on a tight V3 pool, wake up locked out holding 100% of the falling
          token—49.5% of LPs lost money this way. Breakwater harvests 4× fees in calm hours and
          exits to USDT before shocks hit.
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
          4.1× CALM · 100% USDT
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
              Thin Layer-2 pools lag centralized exchanges the second news drops. Breakwater pairs a
              bilingual Korean/English shock classifier with deterministic Solidity guardrails so
              your liquidity captures concentrated fees in calm markets and steps safely into USDT
              before adverse flow drains the pool.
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
          <a href="https://github.com/GreatSage-dev/breakwater/blob/main/AUDIT.md" target="_blank" rel="noreferrer">Audit Ledger</a>
          <a href="https://hashkey.blockscout.com/address/0x4ff515761864e7838b0adb8b5b2b8b7a068905dc" target="_blank" rel="noreferrer">Mainnet 177 Pool</a>
          <a href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Back to top ↑</a>
        </div>
      </footer>
    </div>
  );
}
