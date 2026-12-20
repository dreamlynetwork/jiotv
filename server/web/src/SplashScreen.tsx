import { useEffect, useState } from "react";

interface SplashScreenProps {
  ready: boolean;
  onDone: () => void;
}

const MIN_VISIBLE_MS = 1400;
const REDUCED_VISIBLE_MS = 250;
const FADE_OUT_MS = 420;

export function SplashScreen({ ready, onDone }: SplashScreenProps) {
  const [minElapsed, setMinElapsed] = useState(false);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const id = window.setTimeout(
      () => setMinElapsed(true),
      reduced ? REDUCED_VISIBLE_MS : MIN_VISIBLE_MS
    );
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!ready || !minElapsed || exiting) return;
    setExiting(true);
  }, [ready, minElapsed, exiting]);

  useEffect(() => {
    if (!exiting) return;
    const id = window.setTimeout(onDone, FADE_OUT_MS);
    return () => window.clearTimeout(id);
  }, [exiting, onDone]);

  const dismiss = () => {
    if (ready && !exiting) setExiting(true);
  };

  return (
    <div
      className={`splash-screen fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 text-center select-none ${
        exiting ? "splash-exit" : ""
      }`}
      role="status"
      aria-live="polite"
      aria-label="Welcome to Dreamly5 Live TV"
      onClick={dismiss}
    >
      <div className="splash-content flex flex-col items-center max-w-md w-full">
        <img
          src="/dreamly5tv.png"
          alt="Dreamly5 LIVE TV"
          className="splash-logo w-64 sm:w-80 md:w-96 max-w-[82vw] h-auto object-contain block"
          decoding="sync"
          fetchPriority="high"
        />
        <h1 className="splash-title mt-5 text-xl sm:text-2xl font-semibold tracking-tight text-fg">
          Welcome to Dreamly5 Live TV
        </h1>
        <div className="splash-progress mt-6 w-48 sm:w-56" aria-hidden="true">
          <div className="splash-progress-fill" />
        </div>
      </div>
      <div className="splash-credit absolute bottom-8 inset-x-0 px-6 flex flex-col items-center gap-0.5">
        <span className="text-[11px] uppercase tracking-[0.18em] text-subtle">
          Created &amp; Designed By
        </span>
        <span className="text-sm font-semibold tracking-[0.22em] text-fg">
          MUKESH
        </span>
      </div>
    </div>
  );
}
