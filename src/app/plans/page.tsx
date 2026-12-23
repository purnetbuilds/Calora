import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MONTHLY_TIN_PRICE } from "../data/products";
import { factLine, listWords, tinById, tinName, tinPicture, TINS, tinsWithout, type Allergen } from "../data/tins";
import { useAvoid } from "../lib/avoid";
import { MAX_MONTHLY, type MonthlyChoice } from "../lib/monthly";
import { rupees } from "../lib/orders";
import { useTitle } from "../lib/useTitle";
import { Minus, Plus } from "../ui/icons";
import { LeaveOut } from "../ui/LeaveOut";
import { startPlanScene, type PlanScene } from "./scene";
import "./plans.css";

function explain(pick: string, avoid: Allergen[]) {
  const tin = tinById(pick);
  if (tin) return `${tinName(tin)}. ${tin.line} ${factLine(tin)}`;
  const fits = tinsWithout(avoid);
  if (fits.length === 1) return `Only ${tinName(fits[0])} skips all of those, so that’s your tin every month.`;
  return `A different flavor each time, from ${fits.length === TINS.length ? "all five tins" : listWords(fits.map((t) => t.title[0]))}.`;
}

export default function PlansPage() {
  useTitle("Plans");
  const [pick, setPick] = useState("any");
  const [tins, setTins] = useState(1);
  const [avoid, toggle] = useAvoid();
  const navigate = useNavigate();
  const box = useRef<HTMLElement>(null);
  const scene = useRef<PlanScene | null>(null);
  const surprise = pick === "any";

  useEffect(() => {
    scene.current = startPlanScene(box.current!);
    return () => scene.current?.stop();
  }, []);
  useEffect(() => scene.current?.show(tinById(pick) ?? null, tinsWithout(avoid)), [pick, avoid]);

  const start = (e: React.FormEvent) => {
    e.preventDefault();
    const monthly: MonthlyChoice = { pick, tins, avoid: surprise ? avoid : [] };
    navigate("/checkout", { state: { monthly } });
  };

  return (
    <main ref={box} className="plans">
      <div className="flood" />
      <form onSubmit={start}>
        <h1>A tin a month</h1>
        <p className="sub" role="status">{explain(pick, avoid)}</p>
        <fieldset>
          <legend>Every month, send</legend>
          <div className="picks">
            <label className="any"><input type="radio" name="pick" checked={surprise} onChange={() => setPick("any")} /><span>Surprise me</span></label>
            {TINS.map((t) => (
              <label key={t.id} className="one">
                <input type="radio" name="pick" checked={pick === t.id} onChange={() => setPick(t.id)} aria-label={tinName(t)} />
                <span><img src={tinPicture(`packed-${t.id}`)} alt="" /></span>
              </label>
            ))}
          </div>
        </fieldset>
        {/* Keeps its space when a flavor is picked, so the button below never jumps. */}
        <fieldset className={surprise ? "never" : "never off"} disabled={!surprise}>
          <legend>Never send tins with</legend>
          <LeaveOut avoid={avoid} onToggle={toggle} label="Never send tins with" />
        </fieldset>
        <div className="go">
          <div className="step has">
            <button type="button" disabled={tins < 2} onClick={() => setTins(tins - 1)} aria-label="One tin fewer"><Minus /></button>
            <i role="status" aria-label={`${tins} ${tins === 1 ? "tin" : "tins"} a month`}>{tins}</i>
            <button type="button" disabled={tins >= MAX_MONTHLY} onClick={() => setTins(tins + 1)} aria-label="One tin more"><Plus /></button>
          </div>
          <p className="cost">{rupees(MONTHLY_TIN_PRICE * tins)} <small>a month</small></p>
          <button className="pill cream">Start</button>
        </div>
        <p className="note">Delivery included. Skip a month or stop anytime.</p>
      </form>
      <div className="big" aria-hidden="true">
        <div className="tin"><div className="base" /><div className="in"><img alt="" src={tinPicture(`packed-${TINS[0].id}`)} /></div><div className="lid" /></div>
      </div>
    </main>
  );
}
