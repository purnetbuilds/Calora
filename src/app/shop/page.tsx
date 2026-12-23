import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useLocation } from "react-router-dom";
import { allergensIn, factLine, listWords, tinName, tinPicture, tinProduct, TINS, tinsWithout, type Tin } from "../data/tins";
import { useAvoid } from "../lib/avoid";
import { still, tossIntoGoodies } from "../lib/motion";
import { rupees } from "../lib/orders";
import { useTitle } from "../lib/useTitle";
import { LeaveOut } from "../ui/LeaveOut";
import { Stepper } from "../ui/Stepper";
import { Lid, OpenTin, tinColors } from "../ui/Tin";
import "./shop.css";

function Tile({ tin, open, hits, onOpen }: { tin: Tin; open: boolean; hits: string[]; onOpen: () => void }) {
  const box = useRef<HTMLElement>(null);
  const { price, calories } = tinProduct(tin);
  const name = tinName(tin);
  return (
    <article ref={box} id={tin.id} className={`tile${open ? " is-open" : ""}${hits.length ? " out" : ""}`} style={{ ...tinColors(tin), viewTransitionName: `tin-${tin.id}` } as React.CSSProperties}>
      <h2><button type="button" className="open-it" aria-expanded={open} onClick={onOpen}><span>{tin.title[0]} </span><span>{tin.title[1]}</span></button></h2>
      {open && <p className="line">{tin.line}</p>}
      <div className="stand">
        <OpenTin tin={tin}>
          <Lid tin={tin} plain />
          <img className="loose l1" src={tinPicture(tin.cookies[0][0])} alt="" />
          <img className="loose l2" src={tinPicture(tin.cookies[3][0])} alt="" />
        </OpenTin>
      </div>
      {open && (
        <div className="more">
          <ul className="kinds">{tin.cookies.map(([pic, label]) => <li key={pic}><img src={tinPicture(pic)} alt="" />{label}</li>)}</ul>
          <p className="facts">{factLine(tin).replace(".", "")}</p>
        </div>
      )}
      {hits.length > 0 ? (
        <p className="why">Contains {listWords(hits)}</p>
      ) : (
        <>
          <p className="per">12 cookies, {calories} cal each</p>
          <div className="info">
            <p className="price">{rupees(price)}</p>
            <Stepper productId={tin.productId} name={name} onAdd={() => tossIntoGoodies(tin, box.current!.querySelector(".tin"))} />
          </div>
        </>
      )}
    </article>
  );
}

/** Shrinks a name only when it is wider than its tile, so enlarged phone text still fits. */
function fitNames(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>(".tile h2").forEach((h) => {
    h.style.fontSize = "";
    if (h.closest(".is-open")) return;
    const widest = Math.max(...[...h.querySelectorAll("span")].map((s) => {
      const r = document.createRange();
      r.selectNodeContents(s);
      return r.getBoundingClientRect().width;
    }));
    if (widest > h.clientWidth) h.style.fontSize = `${parseFloat(getComputedStyle(h).fontSize) * (h.clientWidth / widest) * 0.98}px`;
  });
}

export default function ShopPage() {
  useTitle("Shop");
  const { hash } = useLocation();
  const [avoid, toggle] = useAvoid();
  const [open, setOpen] = useState<string | null>(null);
  const list = useRef<HTMLElement>(null);
  const fit = tinsWithout(avoid).length;

  // A link such as /shop#lemon opens that tin and brings it into view.
  useLayoutEffect(() => {
    const id = TINS.find((t) => `#${t.id}` === hash)?.id;
    if (id) setOpen(id);
  }, [hash]);
  useEffect(() => {
    if (open && hash === `#${open}`) list.current?.querySelector(".is-open")?.scrollIntoView({ block: "start" });
  }, [hash, open]);

  useLayoutEffect(() => { if (list.current) fitNames(list.current); }, [open, avoid]);
  useEffect(() => {
    const again = () => list.current && fitNames(list.current);
    window.addEventListener("resize", again);
    document.fonts.ready.then(again);
    return () => window.removeEventListener("resize", again);
  }, []);

  const choose = (id: string) => {
    const go = () => flushSync(() => setOpen((now) => (now === id ? null : id)));
    const see = () => {
      const tile = list.current?.querySelector(".is-open");
      if (!tile) return;
      const r = tile.getBoundingClientRect(), bar = document.querySelector("header")!.offsetHeight + 8;
      if (r.top < bar || r.bottom > innerHeight) scrollBy({ top: r.top - bar, behavior: still() ? "auto" : "smooth" });
    };
    if (still() || !document.startViewTransition) { go(); see(); }
    else document.startViewTransition(go).finished.then(see, see);
  };

  return (
    <main className="shop">
      <div className="intro">
        <h1>Pick your tins</h1>
        <LeaveOut avoid={avoid} onToggle={toggle} label="Leave out tins that contain" prefix="No" />
      </div>
      <p className="sr" role="status">{avoid.length > 0 && `${fit} of ${TINS.length} tins ${fit === 1 ? "fits" : "fit"}`}</p>
      <section ref={list} className="tins" aria-label="Tins">
        {TINS.map((t) => <Tile key={t.id} tin={t} open={open === t.id} hits={allergensIn(t).filter((a) => avoid.includes(a))} onOpen={() => choose(t.id)} />)}
      </section>
    </main>
  );
}
