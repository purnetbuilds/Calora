// AI-POWERED
import React, { useState, useRef, useCallback } from "react";
import { Sparkles, X, Info } from "lucide-react";
import * as Tooltip from "@radix-ui/react-tooltip";
import { callClaude, DEMO_MODE } from "../lib/anthropic";
import { ALL_PRODUCTS, Product } from "../data/products";
import { getTasteProfile } from "./TasteProfileModal";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SearchState {
  results: (Product & { category: string })[] | null;
  query: string;
  isFallback: boolean;
}

interface Props {
  onChange: (state: SearchState) => void;
}

// ─── Suggestion chips ─────────────────────────────────────────────────────────

const CHIPS = [
  "Under ₹300",
  "Vegan options",
  "Low calorie",
  "Best for gifting",
  "Something chocolatey",
];

// ─── System prompt builder ────────────────────────────────────────────────────

function buildSystemPrompt(): string {
  const profile = getTasteProfile();
  const catalog = JSON.stringify(
    ALL_PRODUCTS.map(p => ({
      id: p.id,
      name: p.name,
      description: p.description,
      price: p.price,
      calories: p.calories,
      category: p.category,
    }))
  );

  return (
    `You are a dessert recommendation assistant for Calora, a gourmet dessert platform. ` +
    `Here is the full product catalog: ${catalog}. ` +
    `The user's taste profile is: ${profile ? JSON.stringify(profile) : "not set"}. ` +
    `The user will give you a natural language search query. ` +
    `Return ONLY a JSON array of product IDs that match the query, ordered by relevance. ` +
    `If the query is ambiguous (e.g. "under 500" with no unit), assume Indian Rupees. ` +
    `Return at most 8 results. If nothing matches, return an empty array.`
  );
}

// ─── Local keyword search (runs when API is unavailable) ─────────────────────

function localSearch(query: string): (Product & { category: string })[] {
  const q = query.toLowerCase();
  const priceMatch = q.match(/(?:under|below|less than)\s*[₹]?\s*(\d+)/);
  const maxPrice = priceMatch ? parseInt(priceMatch[1]) : Infinity;

  const synonyms: Record<string, string[]> = {
    chocolate: ["choc", "cocoa", "brownie", "velvet", "fudge"],
    vegan: ["plant", "dairy-free"],
    fruity: ["fruit", "berry", "mango", "citrus", "lemon", "raspberry", "blueberry"],
    gift: ["gift", "gifting", "present"],
    calorie: ["cal", "light", "low"],
    creamy: ["cream", "cheesecake", "froyo", "yogurt"],
    frozen: ["sorbet", "froyo", "ice"],
    cookie: ["cookie", "oatmeal"],
    macaron: ["macaron", "french"],
  };

  const expand = (k: string) =>
    Object.entries(synonyms).find(([key, vals]) =>
      key === k || vals.some(v => k.includes(v))
    )?.[1] ?? [];

  const rawKeywords = q
    .replace(/(?:under|below|less than)\s*[₹]?\s*\d+/g, "")
    .replace(/[₹₨]/g, "")
    .trim()
    .split(/\s+/)
    .filter(k => k.length > 2);

  const keywords = [...new Set(rawKeywords.flatMap(k => [k, ...expand(k)]))];

  const scored = ALL_PRODUCTS
    .filter(p => p.price <= maxPrice)
    .map(p => {
      const hay = `${p.name} ${p.description} ${p.category}`.toLowerCase();
      const score = keywords.filter(k => hay.includes(k)).length;
      return { p, score };
    })
    .filter(({ score }) => keywords.length === 0 || score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ p }) => p);

  if (scored.length === 0 && maxPrice < Infinity) {
    return ALL_PRODUCTS
      .filter(p => p.price <= maxPrice)
      .sort((a, b) => a.price - b.price)
      .slice(0, 8);
  }

  return scored.slice(0, 8);
}

// ─── Fallback product picker ──────────────────────────────────────────────────

function getFallback(): (Product & { category: string })[] {
  const profile = getTasteProfile();
  const shuffled = [...ALL_PRODUCTS].sort(() => Math.random() - 0.5);
  if (!profile || profile.flavors.length === 0) return shuffled.slice(0, 4);
  const preferred = shuffled.filter(p =>
    profile.flavors.some(f =>
      p.name.toLowerCase().includes(f.split(" ")[0].toLowerCase()) ||
      p.description.toLowerCase().includes(f.split(" ")[0].toLowerCase())
    )
  );
  return [...preferred, ...shuffled].slice(0, 4);
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function SmartSearch({ onChange }: Props) {
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultMeta, setResultMeta] = useState<{ count: number; isFallback: boolean } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const doSearch = useCallback(
    async (q: string) => {
      const trimmed = q.trim();
      if (!trimmed) {
        onChange({ results: null, query: "", isFallback: false });
        setResultMeta(null);
        setError(null);
        return;
      }

      setIsLoading(true);
      setError(null);
      setResultMeta(null);

      // Demo mode: skip the live API entirely, use the local search engine.
      if (DEMO_MODE) {
        await new Promise(r => setTimeout(r, 280)); // brief "thinking" beat
        const local = localSearch(trimmed);
        if (local.length > 0) {
          onChange({ results: local, query: trimmed, isFallback: false });
          setResultMeta({ count: local.length, isFallback: false });
        } else {
          const fallback = getFallback();
          onChange({ results: fallback, query: trimmed, isFallback: true });
          setResultMeta({ count: 0, isFallback: true });
        }
        setIsLoading(false);
        return;
      }

      try {
        const raw = await callClaude(
          [{ role: "user", content: trimmed }],
          { system: buildSystemPrompt(), maxTokens: 256 }
        );

        const match = raw.match(/\[[\s\S]*?\]/);
        if (!match) throw new Error("Unexpected response format");

        const ids: string[] = JSON.parse(match[0]);
        const productMap = new Map(ALL_PRODUCTS.map(p => [p.id, p]));

        const matched = ids
          .filter(id => productMap.has(id))
          .map(id => productMap.get(id)!);

        if (matched.length === 0) {
          const fallback = getFallback();
          onChange({ results: fallback, query: trimmed, isFallback: true });
          setResultMeta({ count: 0, isFallback: true });
        } else {
          onChange({ results: matched, query: trimmed, isFallback: false });
          setResultMeta({ count: matched.length, isFallback: false });
        }
      } catch {
        const local = localSearch(trimmed);
        if (local.length > 0) {
          onChange({ results: local, query: trimmed, isFallback: false });
          setResultMeta({ count: local.length, isFallback: false });
        } else {
          const fallback = getFallback();
          onChange({ results: fallback, query: trimmed, isFallback: true });
          setResultMeta({ count: 0, isFallback: true });
        }
      } finally {
        setIsLoading(false);
      }
    },
    [onChange]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    doSearch(query);
  };

  const handleChip = (chip: string) => {
    setQuery(chip);
    doSearch(chip);
  };

  const handleClear = () => {
    setQuery("");
    setResultMeta(null);
    setError(null);
    onChange({ results: null, query: "", isFallback: false });
    inputRef.current?.focus();
  };

  return (
    <div className="flex flex-col gap-3 w-full">
      {/* Input */}
      <form onSubmit={handleSubmit} className="w-full max-w-xl mx-auto">
        <div
          className={`flex items-center border-b bg-transparent transition-all duration-300 ${
            isLoading
              ? "border-(--color-taupe)"
              : "border-(--color-ink) focus-within:border-(--color-ink)"
          }`}
        >
          <span className={`pr-3 text-(--color-ink)/70 shrink-0 ${isLoading ? "animate-spin" : ""}`}>
            <Sparkles size={15} />
          </span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Try 'chocolate under ₹400' or 'something vegan and fruity'…"
            style={{ fontFamily: "var(--font-sans)" }}
            className="flex-1 py-3 bg-transparent outline-none text-sm text-(--color-ink) placeholder:text-(--color-taupe) font-light tracking-[0.02em]"
          />
          {query && (
            <button
              type="button"
              onClick={handleClear}
              className="pl-3 text-(--color-ink)/70 hover:text-(--color-ink) transition-colors shrink-0"
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </form>

      {/* Suggestion chips */}
      {!query && (
        <div className="flex flex-wrap gap-2 justify-center max-w-xl mx-auto">
          {CHIPS.map(chip => (
            <button
              key={chip}
              onClick={() => handleChip(chip)}
              style={{ fontFamily: "var(--font-sans)" }}
              className="px-3 py-1.5 border border-(--color-border) text-[11px] font-sans uppercase tracking-[0.1em] text-(--color-ink)/70 hover:border-(--color-ink) hover:text-(--color-ink) transition-all duration-150 cursor-pointer"
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      {/* Error */}
      {error && (
        <p
          style={{ fontFamily: "var(--font-sans)" }}
          className="text-center text-xs text-(--color-ink)/70 max-w-xl mx-auto"
        >
          {error}{" "}
          <button
            onClick={() => doSearch(query)}
            className="underline underline-offset-2 hover:no-underline"
          >
            Retry
          </button>
        </p>
      )}

      {/* Results meta */}
      {resultMeta && !error && (
        <div className="flex items-center justify-center gap-1.5 max-w-xl mx-auto">
          {resultMeta.isFallback ? (
            <p
              style={{ fontFamily: "var(--font-sans)" }}
              className="text-xs text-(--color-ink)/70 text-center uppercase tracking-[0.14em]"
            >
              No exact matches — here are some you might like anyway
            </p>
          ) : (
            <>
              <span
                style={{ fontFamily: "var(--font-sans)" }}
                className="text-xs text-(--color-ink)/70 uppercase tracking-[0.14em]"
              >
                {resultMeta.count} result{resultMeta.count !== 1 ? "s" : ""} found
              </span>
              <Tooltip.Provider delayDuration={200}>
                <Tooltip.Root>
                  <Tooltip.Trigger asChild>
                    <button
                      className="text-(--color-ink)/70 hover:text-(--color-ink) transition-colors"
                      aria-label="Why these results?"
                    >
                      <Info size={12} />
                    </button>
                  </Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Content
                      style={{ fontFamily: "var(--font-sans)" }}
                      className="z-50 bg-(--color-ink) text-(--color-cream) text-xs px-3 py-2 max-w-[220px] leading-relaxed"
                      sideOffset={5}
                    >
                      Results are matched by our AI based on your query and taste profile.
                      <Tooltip.Arrow className="fill-(--color-ink)" />
                    </Tooltip.Content>
                  </Tooltip.Portal>
                </Tooltip.Root>
              </Tooltip.Provider>
            </>
          )}
        </div>
      )}
    </div>
  );
}
