import { useCallback, useEffect, useState } from "react";
import { ALLERGENS, type Allergen } from "../data/tins";

/** Same place the old taste quiz saved it, so a returning shopper's allergies still count. */
export const AVOID_KEY = "calora_taste_profile";

/** Reads the saved choice, dropping anything damaged or unknown. Never throws. */
export function parseAvoid(raw: string | null): Allergen[] {
  try {
    const avoid = JSON.parse(raw ?? "null")?.avoid;
    return Array.isArray(avoid) ? ALLERGENS.filter((a) => avoid.includes(a)) : [];
  } catch {
    return [];
  }
}

const read = () => {
  try {
    return parseAvoid(localStorage.getItem(AVOID_KEY));
  } catch {
    return []; // Storage blocked (private mode)
  }
};

/** What this shopper leaves out. Shop and Plans share it. */
export function useAvoid(): [Allergen[], (a: Allergen) => void] {
  const [avoid, setAvoid] = useState<Allergen[]>(read);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === AVOID_KEY) setAvoid(read());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const toggle = useCallback((a: Allergen) => {
    setAvoid((now) => {
      const next = now.includes(a) ? now.filter((x) => x !== a) : ALLERGENS.filter((x) => x === a || now.includes(x));
      try {
        localStorage.setItem(AVOID_KEY, JSON.stringify({ avoid: next }));
      } catch {
        // Storage full or blocked: the choice still works for this visit.
      }
      return next;
    });
  }, []);

  return [avoid, toggle];
}
