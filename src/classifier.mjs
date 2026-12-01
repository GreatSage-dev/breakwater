// Bilingual EN/KR AI Regime & Conversational Policy Classifier.
// Uses Gemini/OpenAI if API key is configured; otherwise runs deterministic bilingual NLP rules
// so tests and zero-key Demo Day runs always succeed with exit code 0.

const SHOCK_TERMS = [
  "halt", "delist", "hack", "exploit", "depeg", "insolvency", "emergency", "sec ", "lawsuit",
  "suspend", "flash crash", "bank run", "liquidation cascade", "outage", "breach",
  "상장폐지", "입출금 중단", "해킹", "긴급", "급락", "거래 정지", "유의종목", "디페그", "폭락"
];

const ELEVATED_TERMS = [
  "listing", "hkex", "filing", "earnings", "cpi", "fomc", "rate hike", "volatility", "whale",
  "unlock", "partnership", "announcement", "upgrade", "snapshot",
  "상장", "공시", "변동성", "금리", "발표", "락업해제", "대규모 이체", "업그레이드"
];

function deterministicClassify(headline, absSpreadBps) {
  const lower = String(headline || "").toLowerCase();
  const shockHits = SHOCK_TERMS.filter((t) => lower.includes(t));
  const elevatedHits = ELEVATED_TERMS.filter((t) => lower.includes(t));

  if (shockHits.length > 0 || absSpreadBps >= 90) {
    return {
      regime: "SHOCK",
      shockScoreBps: Math.max(120, absSpreadBps + shockHits.length * 45),
      catalyst: shockHits[0] || "cex-dex-dislocation",
      summary: shockHits.length
        ? `High-severity volatility catalyst detected ("${shockHits[0]}"). Recommending immediate exit to 100% USDT.`
        : `Severe CEX-DEX spread dislocation (${absSpreadBps} bps). Recommending immediate exit to 100% USDT.`,
      model: "deterministic-bilingual-nlp"
    };
  }

  if (elevatedHits.length > 0 || absSpreadBps >= 40) {
    return {
      regime: "ELEVATED",
      shockScoreBps: Math.max(45, absSpreadBps + elevatedHits.length * 20),
      catalyst: elevatedHits[0] || "moderate-spread",
      summary: elevatedHits.length
        ? `Moderate catalyst detected ("${elevatedHits[0]}"). Widening LP range and tightening monitoring.`
        : `Elevated CEX-DEX spread (${absSpreadBps} bps). Operating with widened protective range.`,
      model: "deterministic-bilingual-nlp"
    };
  }

  return {
    regime: "CALM",
    shockScoreBps: Math.max(10, absSpreadBps),
    catalyst: "steady-orderflow",
    summary: `Calm market regime (${absSpreadBps} bps spread). Safe to concentrate V3 liquidity around spot for ~4x fee capture.`,
    model: "deterministic-bilingual-nlp"
  };
}

export async function classifyMarketRegime(headline, absSpreadBps = 0) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey && headline) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                'Classify this Korean/English crypto market headline and CEX-DEX spread (bps) for an HSKSwap V3 liquidity vault. Return JSON only: {"regime":"CALM"|"ELEVATED"|"SHOCK","shockScoreBps":number,"catalyst":string,"summary":string}.'
            },
            { role: "user", content: `Headline: ${headline}\nCEX-DEX Spread: ${absSpreadBps} bps` }
          ]
        }),
        signal: AbortSignal.timeout(6000)
      });
      if (res.ok) {
        const data = await res.json();
        const parsed = JSON.parse(data.choices[0].message.content);
        if (["CALM", "ELEVATED", "SHOCK"].includes(parsed.regime)) {
          return { ...parsed, model: process.env.OPENAI_MODEL || "gpt-4o-mini" };
        }
      }
    } catch {
      // Fall back to deterministic classifier below so requests never fail on upstream LLM timeout
    }
  }
  return deterministicClassify(headline, absSpreadBps);
}

// Parses plain-English or Korean conversational risk directives into bounded policy patches.
export function parsePolicyDirective(message, currentPolicy) {
  const text = String(message || "");
  const lower = text.toLowerCase();
  const patch = {};
  const changes = [];

  if (lower.includes("conservative") || lower.includes("safe") || lower.includes("보수") || lower.includes("안전")) {
    patch.divergenceCircuitBreakerBps = 45;
    patch.maxSlippageBps = 30;
    patch.targetHalfWidthTicks = 180;
    changes.push("preset=conservative (breaker 45 bps, slippage 30 bps, half-width 180 ticks)");
  } else if (lower.includes("aggressive") || lower.includes("max fee") || lower.includes("공격") || lower.includes("수수료")) {
    patch.divergenceCircuitBreakerBps = 95;
    patch.maxSlippageBps = 50;
    patch.targetHalfWidthTicks = 60;
    changes.push("preset=aggressive (breaker 95 bps, slippage 50 bps, half-width 60 ticks)");
  }

  const breakerMatch = lower.match(/(?:breaker|spread|divergence|괴리|차단)[^\d]{0,16}(\d{2,4})\s*(?:bps|bp)?/);
  if (breakerMatch) {
    const val = Math.min(2000, Math.max(10, Number(breakerMatch[1])));
    patch.divergenceCircuitBreakerBps = val;
    changes.push(`divergenceCircuitBreakerBps=${val}`);
  }

  const slipMatch = lower.match(/(?:slippage|슬리피지)[^\d]{0,16}(\d{1,3})\s*(?:bps|bp)?/);
  if (slipMatch) {
    const val = Math.min(500, Math.max(5, Number(slipMatch[1])));
    patch.maxSlippageBps = val;
    changes.push(`maxSlippageBps=${val}`);
  }

  const cooldownMatch = lower.match(/(?:cooldown|interval|쿨다운|주기)[^\d]{0,16}(\d{1,4})\s*(?:s|sec|초)?/);
  if (cooldownMatch) {
    const val = Math.min(3600, Math.max(10, Number(cooldownMatch[1])));
    patch.cooldownSeconds = val;
    changes.push(`cooldownSeconds=${val}`);
  }

  const shouldExit =
    lower.includes("exit") ||
    lower.includes("unwind") ||
    lower.includes("pull") ||
    lower.includes("철수") ||
    lower.includes("전량 매도");

  return {
    patch,
    changes,
    shouldExit,
    mergedPolicy: { ...currentPolicy, ...patch }
  };
}
