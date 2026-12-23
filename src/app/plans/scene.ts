import { tinPicture, TINS, type Tin } from "../data/tins";
import { lidPrint } from "../lib/brand";
import { still } from "../lib/motion";

export interface PlanScene {
  /** Shows one tin open, or null for the closed tin that keeps guessing between `fits`. */
  show: (picked: Tin | null, fits: Tin[]) => void;
  stop: () => void;
}

const OFF = "translate(112%,-88%) rotate(300deg)";
const ground = (t: Tin) => `radial-gradient(120% 110% at 22% 0,${t.colors.bg[0]},${t.colors.bg[1]} 80%)`;

/** The big tin on Plans. Plain script, because it runs on its own clock, not on React's. */
export function startPlanScene(root: HTMLElement): PlanScene {
  const calm = still();
  const flood = root.querySelector<HTMLElement>(".flood")!, tin = root.querySelector<HTMLElement>(".big .tin")!;
  const lid = tin.querySelector<HTMLElement>(".lid")!, cookies = tin.querySelector<HTMLImageElement>(".in img")!;
  let on = TINS[0], isOpen = false, turn = 0, started = false;
  let guessing: ReturnType<typeof setInterval> | undefined, swap: ReturnType<typeof setTimeout> | undefined;

  /** The new color spreads out from the tin. */
  function color(t: Tin, now = false) {
    const c = t.colors;
    if (flood.style.background) root.style.background = flood.style.background;
    for (const [k, v] of [["--ink", c.ink], ["--title", c.title], ["--bg", c.bg[1]]]) root.style.setProperty(k, v);
    flood.style.background = ground(t);
    if (calm || now) return;
    const r = root.getBoundingClientRect(), b = tin.getBoundingClientRect();
    const at = `${b.left + b.width / 2 - r.left}px ${b.top + b.height / 2 - r.top}px`;
    flood.animate([{ clipPath: `circle(0 at ${at})` }, { clipPath: `circle(${Math.hypot(r.width, r.height)}px at ${at})` }], { duration: 620, easing: "cubic-bezier(.4,.1,.3,1)" });
  }
  function dress(t: Tin) {
    lid.style.backgroundImage = `url(${tinPicture(`tin-lid-${t.id}`)})`;
    lid.innerHTML = lidPrint(t);
  }
  function guess(fits: Tin[]) {
    if (document.hidden) return;
    const next = fits[(fits.indexOf(on) + 1) % fits.length];
    on = next;
    lid.animate([{ transform: "none" }, { transform: "rotate(-14deg)", offset: 0.18 }, { transform: "rotate(360deg)" }], { duration: 760, easing: "cubic-bezier(.45,0,.2,1)" });
    swap = setTimeout(() => { dress(next); color(next); }, 300);
  }

  return {
    show(picked, fits) {
      clearInterval(guessing);
      clearTimeout(swap);
      const mine = ++turn, was = on, first = !started;
      started = true;
      lid.getAnimations().forEach((a) => a.cancel());
      on = picked ?? (fits.includes(on) ? on : fits[0]);
      if (first || on !== was || lid.innerHTML === "") color(on, first);

      if (!picked) {
        dress(on);
        lid.style.transform = "";
        if (isOpen && !calm) lid.animate([{ transform: "translate(70%,-60%) rotate(200deg)" }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(.3,1.25,.5,1)" });
        isOpen = false;
        // With less motion the lid stays put; the words already say it's a surprise.
        if (fits.length > 1 && !calm) guessing = setInterval(guess, 2600, fits);
        return;
      }

      const picture = tinPicture(`packed-${on.id}`);
      if (isOpen && !calm) {
        cookies.animate([{ transform: "none", opacity: 1 }, { transform: "scale(.86) rotate(-30deg)", opacity: 0 }], { duration: 150 }).finished.then(() => {
          if (mine !== turn) return;
          cookies.src = picture;
          cookies.animate([{ transform: "scale(.8) rotate(-60deg)", opacity: 0 }, { transform: "scale(1.04) rotate(4deg)", opacity: 1, offset: 0.7 }, { transform: "none" }], { duration: 460, easing: "cubic-bezier(.2,.8,.3,1)" });
        }, () => {});
      } else cookies.src = picture;
      if (!isOpen) {
        dress(on);
        lid.style.transform = OFF;
        if (!calm) lid.animate([{ transform: "none" }, { transform: "rotate(-20deg)", offset: 0.16 }, { transform: OFF }], { duration: 640, easing: "cubic-bezier(.5,0,.3,1)" });
      } else dress(on);
      isOpen = true;
    },
    stop() {
      turn++;
      clearInterval(guessing);
      clearTimeout(swap);
    },
  };
}
