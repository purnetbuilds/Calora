import { Fragment, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { tinById, tinName, tinPicture, tinsWithout, type Allergen } from "../data/tins";
import { still } from "../lib/motion";
import { useTitle } from "../lib/useTitle";
import { OpenTin, tinColors } from "../ui/Tin";
import "./about.css";

/** DRAFT story and swaps, waiting for Purnet's words. A name in brackets becomes that cookie's picture. */
const STORY = "There is always one person [r-heart] who can’t have the cookie. It’s the nuts, [b-thumb] or the butter, or the flour. So we made five tins [m-check] with a way in for everyone, and say what’s in every one [l-star] before you open it.";
const SWAPS: { without: Allergen; color: string; line: string }[] = [
  { without: "nuts", color: "raspberry", line: "Toasted seeds do the crunching." },
  { without: "dairy", color: "matcha", line: "Coconut cream does the melting." },
  { without: "gluten", color: "blueberry", line: "Rice flour does the crumbling." },
];

export default function AboutPage() {
  useTitle("About");
  const page = useRef<HTMLElement>(null);

  useEffect(() => {
    if (still()) return;
    const root = page.current!;
    root.querySelectorAll(".story img").forEach((m, i) =>
      m.animate([{ transform: "scale(0) rotate(-120deg)" }, { transform: "scale(1.18) rotate(12deg)", offset: 0.7 }, { transform: "none" }], { duration: 560, delay: 180 + i * 130, easing: "ease-out", fill: "backwards" }));

    // Tins are round, so they roll in, once, when their band arrives.
    const rows = [...root.querySelectorAll<HTMLElement>(".roll")];
    const io = new IntersectionObserver((seen) => seen.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      e.target.classList.remove("waiting");
      e.target.querySelectorAll<HTMLElement>(".tin").forEach((t, i) => {
        const far = innerWidth - t.getBoundingClientRect().left + 60, turn = (far / (t.offsetWidth * Math.PI)) * 360;
        t.animate([{ transform: `translateX(${far}px) rotate(${turn}deg)` }, { transform: "translateX(-7px) rotate(-6deg)", offset: 0.86 }, { transform: "none" }], { duration: 980, delay: i * 130, easing: "cubic-bezier(.2,.75,.3,1)", fill: "backwards" });
      });
    }), { threshold: 0.3 });
    rows.forEach((r) => { r.classList.add("waiting"); io.observe(r); });
    return () => { io.disconnect(); rows.forEach((r) => r.classList.remove("waiting")); };
  }, []);

  const twirl = (e: React.PointerEvent<HTMLImageElement>) => {
    const m = e.currentTarget;
    if (still() || m.getAnimations().length) return;
    m.animate([{ transform: "none" }, { transform: "scale(1.22) rotate(180deg)", offset: 0.5 }, { transform: "rotate(360deg)" }], { duration: 620, easing: "ease-in-out" });
  };

  return (
    <main ref={page} className="about">
      <section className="story">
        <h1>{STORY.split(/\[(.*?)\]/).map((part, i) => (i % 2 ? <img key={part} src={tinPicture(part)} alt="" onPointerEnter={twirl} /> : <Fragment key={i}>{part}</Fragment>))}</h1>
      </section>
      {SWAPS.map(({ without, color, line }) => (
        <section key={without} className="band" style={tinColors(tinById(color)!)}>
          <div><h2>No {without}</h2><p>{line}</p></div>
          <ul className="roll">
            {tinsWithout([without]).map((t) => <li key={t.id}><Link to={`/shop#${t.id}`}><OpenTin tin={t} />{tinName(t)}</Link></li>)}
          </ul>
        </section>
      ))}
      <section className="last">
        <h2>Dessert for every diet</h2>
        <Link className="pill cream" to="/shop">Pick your tins</Link>
      </section>
    </main>
  );
}
