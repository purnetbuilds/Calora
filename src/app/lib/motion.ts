import { tinPicture, type Tin } from "../data/tins";

/** The visitor asked their device for less motion. */
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Adding: the tin hops and three cookies jump out of it into Goodies. */
export function tossIntoGoodies(tin: Tin, el: HTMLElement | null) {
  const bag = document.getElementById("bag");
  if (!el || !bag || still()) return;
  const a = el.getBoundingClientRect(), b = bag.getBoundingClientRect(), size = Math.max(58, a.width * 0.34);
  el.animate([{ transform: "none" }, { transform: "scale(1.07,.92)", offset: 0.25 }, { transform: "translateY(-9%) scale(.96,1.05)", offset: 0.55 }, { transform: "none" }], { duration: 420, easing: "ease-out" });
  el.querySelector(".in img")?.animate([{}, { transform: "scale(1.09) rotate(9deg)", offset: 0.4 }, {}], { duration: 480, easing: "ease-in-out" });

  tin.cookies.slice(0, 3).forEach(([name], i) => {
    const e = new Image();
    e.src = tinPicture(name);
    e.alt = "";
    e.className = "fly";
    e.style.width = `${size}px`;
    document.body.append(e);
    const x0 = a.left + a.width * (0.3 + i * 0.12) - size / 2, y0 = a.top + a.height * 0.35 - size / 2;
    const x1 = b.left + b.width / 2 - size / 2, y1 = b.top + b.height / 2 - size / 2;
    const top = Math.max(8, Math.min(y0, y1 + 90) - 110 - i * 18);
    // A curve through a high middle point, sampled so it can run off the main thread.
    const path = Array.from({ length: 17 }, (_, k) => {
      const t = k / 16, u = 1 - t;
      const x = x0 * u * u + 2 * u * t * (x0 * 0.55 + x1 * 0.45) + x1 * t * t, y = y0 * u * u + 2 * u * t * top + y1 * t * t;
      return { transform: `translate(${x}px,${y}px) rotate(${t * (260 + i * 70)}deg) scale(${t < 0.35 ? 0.6 + t * 1.5 : 1.12 - (t - 0.35) * 1.28})` };
    });
    const land = () => {
      e.remove();
      if (i === 0) bag.animate([{ transform: "none" }, { transform: "scale(1.16,.88)" }, { transform: "scale(.95,1.08)" }, { transform: "none" }], { duration: 380 });
    };
    e.animate(path, { duration: 620, delay: i * 70, easing: "cubic-bezier(.35,.1,.6,1)", fill: "both" }).finished.then(land, () => e.remove());
  });
}
