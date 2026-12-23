import { lazy, type ComponentType } from "react";

type Load = () => Promise<{ default: ComponentType }>;
const loads: Load[] = [];

/**
 * A page that downloads apart from Home. If its file can't be fetched (a dropped connection, or a
 * new version went live), the browser reloads once, landing on the page that was asked for.
 */
export function page(load: Load) {
  loads.push(load);
  return lazy(() =>
    load().catch((problem) => {
      const last = Number(sessionStorage.getItem("calora_reloaded"));
      if (Date.now() - last < 10_000) throw problem;
      sessionStorage.setItem("calora_reloaded", String(Date.now()));
      window.location.reload();
      return new Promise<never>(() => {});
    }),
  );
}

/** Once the first page is up, fetch the rest, so the next tap answers at once even on a slow phone. */
export function fetchPagesSoon() {
  const go = () => loads.forEach((load) => load().catch(() => {}));
  const id = setTimeout(go, 1500);
  return () => clearTimeout(id);
}
