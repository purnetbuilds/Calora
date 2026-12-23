import { ALLERGENS, tinById, tinsWithout, type Allergen, type Tin } from "../data/tins";

/** What someone chose on Plans, passed along to checkout. */
export interface MonthlyChoice {
  /** A tin's id, or "any" for a surprise. */
  pick: string;
  tins: number;
  avoid: Allergen[];
}

export const MAX_MONTHLY = 9;

/** Page state survives reloads and can be stale, so it is checked before use. */
export function parseMonthly(value: unknown): MonthlyChoice | null {
  const v = value as Partial<MonthlyChoice> | null | undefined;
  if (!v || typeof v !== "object" || typeof v.pick !== "string") return null;
  if (v.pick !== "any" && !tinById(v.pick)) return null;
  if (!Number.isInteger(v.tins) || v.tins! < 1 || v.tins! > MAX_MONTHLY) return null;
  return { pick: v.pick, tins: v.tins!, avoid: Array.isArray(v.avoid) ? ALLERGENS.filter((a) => v.avoid!.includes(a)) : [] };
}

/** The tin that arrives first. A surprise starts with a random one that skips everything they avoid. */
export function firstTin(choice: MonthlyChoice, random = Math.random): Tin {
  const fits = tinsWithout(choice.avoid);
  return tinById(choice.pick) ?? fits[Math.floor(random() * fits.length)];
}
