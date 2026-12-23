const KEY = "calora_scroll";

/**
 * Browsers restore the scroll position before the app has drawn the page. Finding it too short,
 * Safari stays at the top and Chrome stops part-way on pages that load on demand. This remembers the place and returns to it after a reload.
 */
export function keepPlaceOnReload(): () => void {
  let frame = 0;
  const stop = () => cancelAnimationFrame(frame);
  const save = () => {
    try { sessionStorage.setItem(KEY, JSON.stringify({ path: location.pathname, y: window.scrollY })); } catch { /* storage is off */ }
  };

  const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  let saved: { path?: string; y?: number } | null = null;
  try { saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null"); } catch { /* damaged or off */ }
  const y = saved?.path === location.pathname && typeof saved.y === "number" ? saved.y : 0;

  if (entry?.type === "reload" && y > 0) {
    const giveUp = performance.now() + 2000;
    const tryScroll = () => {
      // Pages that load on demand take a moment to reach their full height.
      if (document.documentElement.scrollHeight - window.innerHeight >= y) window.scrollTo({ top: y, behavior: "instant" });
      else if (performance.now() < giveUp) frame = requestAnimationFrame(tryScroll);
    };
    tryScroll();
  }

  const byHand = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
  byHand.forEach((e) => window.addEventListener(e, stop, { passive: true, once: true }));
  window.addEventListener("pagehide", save);
  return () => {
    stop();
    byHand.forEach((e) => window.removeEventListener(e, stop));
    window.removeEventListener("pagehide", save);
  };
}
