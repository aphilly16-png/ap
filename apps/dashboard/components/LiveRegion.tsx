"use client";

import { createContext, useContext, useState, useCallback, useEffect } from "react";

type Announce = (message: string, politeness?: "polite" | "assertive") => void;

const LiveRegionContext = createContext<Announce>(() => {});

export function LiveRegionProvider({ children }: { children: React.ReactNode }) {
  const [polite, setPolite] = useState("");
  const [assertive, setAssertive] = useState("");

  const announce: Announce = useCallback((message, politeness = "polite") => {
    if (politeness === "assertive") setAssertive(message);
    else setPolite(message);
  }, []);

  // Clear after announcement so repeat messages are re-announced
  useEffect(() => {
    if (!polite) return;
    const t = setTimeout(() => setPolite(""), 1500);
    return () => clearTimeout(t);
  }, [polite]);

  return (
    <LiveRegionContext.Provider value={announce}>
      {children}
      <div aria-live="polite" aria-atomic="true" className="sr-only" data-testid="live-polite">{polite}</div>
      <div aria-live="assertive" aria-atomic="true" role="alert" className="sr-only" data-testid="live-assertive">{assertive}</div>
    </LiveRegionContext.Provider>
  );
}

export function useAnnounce() { return useContext(LiveRegionContext); }
