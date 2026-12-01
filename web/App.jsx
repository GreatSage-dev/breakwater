import React, { useCallback, useEffect, useState } from "react";
import { Landing } from "./pages/Landing.jsx";
import { Console } from "./pages/Console.jsx";

export function App() {
  const [route, setRoute] = useState(() =>
    window.location.pathname.startsWith("/console") ? "/console" : "/"
  );
  const [telemetry, setTelemetry] = useState(null);
  const [vaultState, setVaultState] = useState(null);

  const navigate = useCallback((nextPath) => {
    window.history.pushState({}, "", nextPath);
    setRoute(nextPath);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const loadTelemetry = useCallback(async () => {
    try {
      const res = await fetch("/api/telemetry");
      if (res.ok) setTelemetry(await res.json());
    } catch {
      // Keep previous snapshot if offline
    }
  }, []);

  const loadState = useCallback(async () => {
    try {
      const res = await fetch("/api/state");
      if (res.ok) setVaultState(await res.json());
    } catch {
      // Keep previous state if offline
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
      <Console
        onNavigate={navigate}
        telemetry={telemetry}
        vaultState={vaultState}
        onStateChange={setVaultState}
        onRefreshTelemetry={loadTelemetry}
      />
    );
  }

  return <Landing onNavigate={navigate} telemetry={telemetry} />;
}
