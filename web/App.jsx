import React, { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { Landing } from "./pages/Landing.jsx";

// Lazy-load Console + wagmi/RainbowKit so Landing (/) stays fast and lightweight
const ConsoleWithWallet = lazy(() => import("./components/ConsoleWithWallet.jsx"));

export function App() {
  const [route, setRoute] = useState(() =>
    window.location.pathname.startsWith("/console") ? "/console" : "/"
  );
  const [telemetry, setTelemetry] = useState(null);
  const [vaultState, setVaultState] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const navigate = useCallback((nextPath) => {
    window.history.pushState({}, "", nextPath);
    setRoute(nextPath);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const loadTelemetry = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/telemetry");
      if (!res.ok) throw new Error(`Telemetry HTTP ${res.status}`);
      setTelemetry(await res.json());
      setApiError(null);
    } catch (err) {
      setApiError(`Unable to reach live telemetry (${err.message}). Check backend or retry.`);
    } finally {
      setRefreshing(false);
    }
  }, []);

  const loadState = useCallback(async () => {
    try {
      const res = await fetch("/api/state");
      if (!res.ok) throw new Error(`Vault state HTTP ${res.status}`);
      setVaultState(await res.json());
    } catch (err) {
      setApiError(`Unable to load vault state (${err.message}). Retry below.`);
    }
  }, []);

  useEffect(() => {
    const onPop = () => {
      setRoute(window.location.pathname.startsWith("/console") ? "/console" : "/");
    };
    window.addEventListener("popstate", onPop);
    loadTelemetry();
    loadState();
    return () => window.removeEventListener("popstate", onPop);
  }, [loadTelemetry, loadState]);

  if (route === "/console") {
    return (
      <Suspense
        fallback={
          <div className="console-wrap">
            <div className="metric-label">Breakwater</div>
            <div className="console-title">Loading Vault Console…</div>
          </div>
        }
      >
        <ConsoleWithWallet
          onNavigate={navigate}
          telemetry={telemetry}
          vaultState={vaultState}
          onStateChange={setVaultState}
          onRefreshTelemetry={loadTelemetry}
          refreshing={refreshing}
          apiError={apiError}
          onRetry={() => {
            loadTelemetry();
            loadState();
          }}
        />
      </Suspense>
    );
  }

  return <Landing onNavigate={navigate} telemetry={telemetry} />;
}
