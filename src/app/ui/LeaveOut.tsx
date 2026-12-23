import { ALLERGENS, type Allergen } from "../data/tins";

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

export function LeaveOut({ avoid, onToggle, label, prefix = "" }: { avoid: Allergen[]; onToggle: (a: Allergen) => void; label: string; prefix?: string }) {
  return (
    <div className="avoid" role="group" aria-label={label}>
      {ALLERGENS.map((a) => (
        <button key={a} type="button" className="chip" aria-pressed={avoid.includes(a)} onClick={() => onToggle(a)}>
          {prefix ? `${prefix} ${a}` : capital(a)}
        </button>
      ))}
    </div>
  );
}
