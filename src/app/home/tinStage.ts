import { TINS, tinName, tinPicture, type Tin } from "../data/tins";
import { C_WIDTH, lidPrint, LOGO, LOGO_HEIGHT } from "../lib/brand";
import { between, setBarColor } from "../lib/barColor";
import { still } from "../lib/motion";

/*
 * Home's show. Plain script instead of React state, because about forty things move on every frame.
 * Scrolling first drives the closed tin open, both ways. After that, one flick moves one flavor.
 */

export interface TinStage {
  /** The flavor on show, or null while the tin is still closed. */
  flavor: () => string | null;
  stop: () => void;
}

type Ease = (t: number) => number;
const TAU = Math.PI * 2;
const out: Ease = (t) => 1 - (1 - t) ** 3;
const inOut: Ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const back: Ease = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const linear: Ease = (t) => t;
const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
/** How far x has come from a to b, from 0 to 1. */
const seg = (x: number, a: number, b: number) => clamp((x - a) / (b - a));
const ground = (t: Tin) => `radial-gradient(110% 120% at 22% 8%,${t.colors.bg[0]},${t.colors.bg[1]} 72%)`;

/** Where each piece lands: x and y as a share of the screen, size as a share of the tin, then its angle. */
type Spot = [x: number, y: number, size: number, angle: number];
const WIDE: Spot[] = [[.45, .64, .34, -16], [.63, .2, .26, 18], [.335, .86, .17, -34], [.83, .24, .18, 30], [.545, .42, .1, 10], [.53, .13, .07, 40], [.28, .66, .08, -20], [.55, .79, .1, 60], [.72, .13, .06, 15], [.17, .17, .055, -50], [.25, .93, .065, 25], [.8, .13, .07, -10]];
const TALL: Spot[] = [[.22, .575, .34, -16], [.79, .465, .27, 16], [.08, .73, .18, -30], [.54, .492, .18, 30], [.95, .375, .09, 10], [.055, .512, .08, 40], [.5, .6, .1, -20], [.95, .3, .06, 60], [.66, .405, .055, 15], [.34, .68, .07, -50], [.42, .52, .05, 25], [.62, .55, .06, -10]];
/** Blurred pieces close to the viewer. */
const NEAR_WIDE: Spot[] = [[.375, 1, .36, -20], [1.03, 1.03, .3, 24], [-.012, .565, .17, 50]];
const NEAR_TALL: Spot[] = [[-.05, .84, .26, -20], [1.05, 1.02, .26, 24], [1.04, .2, .14, 50]];
/** A piece's flight: it is at its highest at TOP and touches down at LAND. */
const TOP = 0.4, LAND = 0.8;
const SHOWER = 30;

export function startTinStage(stage: HTMLElement): TinStage {
  const calm = still();
  const el = <T extends Element = HTMLElement>(id: string) => stage.querySelector<T & HTMLElement>(`#h-${id}`)!;
  const bg = el("bg"), wash = el("wash"), goo = el<SVGSVGElement>("goo") as unknown as SVGSVGElement, tin = el("tin"), inside = el("inside");
  const lid = el("lid"), metal = el("metal"), face = el("face"), shine = el("shine"), nearBox = el("near"), popBox = el("pop");
  const say = el("say"), badge = el("badge"), star = el("star"), hello = el("hello"), cue = el("cue"), rail = el("rail");
  const lines = [el("t0"), el("t1")], title = stage.querySelector("h1")!, sayText = say.querySelector("p")!, badgeText = badge.querySelector("b")!;
  const off = new AbortController();
  const on = <K extends keyof WindowEventMap>(name: K, fn: (e: WindowEventMap[K]) => void, passive = false) => window.addEventListener(name, fn, { signal: off.signal, passive });
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const wait = (ms: number, fn: () => void) => {
    const t = setTimeout(() => { timers.delete(t); fn(); }, calm ? 0 : ms);
    timers.add(t);
    return t;
  };

  /* ── Pieces on the page ───────────────────────────────────── */

  star.setAttribute("d", `M${Array.from({ length: 36 }, (_, i) => {
    const r = i % 2 ? 43 : 50, a = (i / 36) * TAU;
    return `${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`;
  }).join("L")}Z`);

  // Every flavor is built once, stacked. A change only switches which layer is visible.
  const layer = (names: string[]) => names.map((n) => `<div class="lay"><img src="${tinPicture(n)}" alt="" draggable="false"></div>`).join("");
  const showLayer = (box: Element, n: number) => [...box.children].forEach((c, k) => ((c as HTMLElement).style.visibility = k === n ? "inherit" : "hidden"));
  inside.innerHTML = layer(TINS.map((t) => `full-${t.id}`));

  interface Rest { X: number; Y: number; R: number; K: number; raw: number }
  const bits = WIDE.map((_, i) => {
    const e = document.createElement("div");
    e.className = "bit";
    e.style.zIndex = i < 2 ? "6" : "5";
    e.innerHTML = layer(TINS.map((t) => t.show.pieces[i]));
    stage.append(e);
    return { e, hx: 0, hy: 0, home: null as Rest | null, now: null as Rest | null };
  });

  goo.innerHTML = "<g></g><g></g><g></g>";
  const strands = [...goo.children].map((g) => {
    g.innerHTML = `<path/><path/><path/>${"<circle/>".repeat(7)}`;
    return { paths: [...g.querySelectorAll("path")], drops: [...g.querySelectorAll("circle")] };
  });

  const picture = (box: HTMLElement) => {
    const m = new Image();
    m.alt = "";
    box.append(m);
    return m;
  };
  nearBox.replaceChildren();
  popBox.replaceChildren();
  const near = NEAR_WIDE.map(() => picture(nearBox));
  const shower = Array.from({ length: SHOWER }, () => ({ e: picture(popBox), on: false, dying: false, g: 0, x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0, z: 0, age: 0 }));

  // Loaded ahead, so a change never waits for the network.
  const ahead = TINS.flatMap((t) => [...t.show.near, ...t.show.shower, `tin-lid-${t.id}`].map((n) => {
    const m = new Image();
    m.src = tinPicture(n);
    return m;
  }));

  rail.innerHTML = TINS.map((t, i) => `<button type="button" aria-label="${tinName(t)}" aria-pressed="${i === 0}"><span class="mini"><span class="mb"></span><span class="mc"><img src="${tinPicture(t.cookies[0][0])}" alt=""></span><span class="ml" style="background-image:url(${tinPicture(`tin-lid-${t.id}`)})"><svg viewBox="0 0 100 100" aria-hidden="true"><path transform="translate(50 50) scale(${54 / LOGO_HEIGHT}) translate(${-C_WIDTH / 2} ${-LOGO_HEIGHT / 2})" d="${LOGO[0]}" fill="${t.colors.onLid}"/></svg></span></span><em>${t.title[0]}</em></button>`).join("");
  const railButtons = [...rail.querySelectorAll("button")];

  /* ── Values that glide ────────────────────────────────────── */

  // Each glides from wherever it is, so a new choice can interrupt at any point.
  interface Glide { v: number; from: number | null; to: number; start: number; ms: number; ease: Ease }
  const V: Record<string, Glide> = {};
  const set = (k: string, v: number) => (V[k] = { v, from: v, to: v, start: 0, ms: 1, ease: linear });
  const go = (k: string, to: number, ms: number, ease = out, delay = 0) => {
    Object.assign(V[k], { from: null, to, start: performance.now() + delay, ms: calm ? 1 : ms, ease });
    wake();
  };
  for (const k of ["open", "spin", "goo", "wash", "say", "badge", "peek", "hop", "squash", "near"]) set(k, 0);
  for (const k of ["line0", "line1", "home"]) set(k, 1);
  bits.forEach((_, i) => set(`bit${i}`, 0));

  let W = 0, H = 0, T = 0, cx = 0, cy = 0, tall = false; // Stage size, tin size and tin center
  let want = 0, shown = -1, lidOn = -1; // The flavor chosen, the one drawn, the one on the lid
  let mx = 0, my = 0, tx = 0, ty = 0, px = -999, py = -999; // Mouse: eased tilt, target tilt, position
  let peekX = 0, peekY = -1;

  /* ── Opening ──────────────────────────────────────────────── */

  let boxed = true, openedAt = 0, u = 0, uTo = 0, pushedAt = 0, turnFrom = 0, unboxedAt = 0;
  /** The logo squashes like soft dough each time the lid lands. */
  const squash = () => { set("squash", 0); go("squash", 1, 560, linear); };

  /** However hard the flick, the opening never outruns the eye: the lid makes its full turn first, then slides off. */
  function unbox() {
    const was = u, now = performance.now(), passed = now - unboxedAt, most = Math.min(34, passed) * 0.00092;
    unboxedAt = now;
    u += calm ? uTo - u : clamp((uTo - u) * (1 - 0.87 ** (Math.min(100, passed) / 16.7)), -most * 1.4, most);
    if (Math.abs(uTo - u) < 0.0006) u = uTo;
    // Left half open, it settles to whichever end is closer.
    if (now - pushedAt > 420 && uTo > 0 && uTo < 1) uTo = uTo > 0.3 ? 1 : 0;
    const put = (k: string, v: number) => { V[k].v = V[k].to = v; V[k].start = 0; };
    if (u > 0 || was > 0) put("spin", turnFrom + 360 * (1 - (1 - seg(u, 0, 0.58)) ** 2));
    else turnFrom = Math.round(V.spin.to / 360) * 360;
    if ((was < 0.6 && u >= 0.6) || (was > 0.03 && u <= 0.03 && uTo === 0)) squash();
    put("home", 1 - inOut(seg(u, 0.06, 0.54)));
    put("open", back(seg(u, 0.46, 0.8)));
    if (was < 0.54 && u >= 0.54) spill();
    else if (was >= 0.54 && u < 0.54) tuck();
    put("line0", 1 - out(seg(u, 0.56, 0.86)));
    put("line1", 1 - out(seg(u, 0.62, 0.92)));
    put("say", seg(u, 0.8, 0.97));
    put("badge", seg(u, 0.8, 0.95));
    if (uTo === 1 && u > 0.995) { boxed = false; openedAt = now; next(); }
  }
  function push(by: number) {
    wake();
    if (V.spin.start) return;
    if (by < 0) queued = null;
    pushedAt = performance.now();
    uTo = clamp(uTo + by);
  }
  function reseal() {
    run++;
    bg.style.background = ground(TINS[want]);
    set("wash", 0);
    printLid();
    fill();
    boxed = true;
    u = uTo = 1;
    turnFrom = Math.round(V.spin.to / 360) * 360 - 360;
  }
  const settled = () => performance.now() > openedAt + 500;

  /* ── Changing flavor ──────────────────────────────────────── */

  function printLid() {
    if (lidOn === want) return;
    lidOn = want;
    face.innerHTML = lidPrint(TINS[want]);
    metal.style.backgroundImage = `url(${tinPicture(`tin-lid-${TINS[want].id}`)})`;
  }
  function words(t: Tin) {
    lines.forEach((l, i) => (l.textContent = t.title[i]));
    sayText.textContent = t.line;
  }
  function fill() {
    wake();
    if (shown === want) return;
    shown = want;
    const t = TINS[want], { sauce, sticker } = t.colors;
    showLayer(inside, want);
    bits.forEach((b) => showLayer(b.e, want));
    near.forEach((e, i) => (e.src = tinPicture(t.show.near[i])));
    strands.forEach((s) => {
      s.paths.forEach((p, i) => p.setAttribute("fill", sauce[i]));
      s.drops.forEach((c, i) => c.setAttribute("fill", sauce[i % 2]));
    });
    words(t);
    badge.style.visibility = t.isNew ? "visible" : "hidden";
    badge.style.color = sticker[1];
    star.setAttribute("fill", sticker[0]);
    const fitted = sizes[want];
    if (fitted) [title.style.fontSize, title.style.top, say.style.top] = fitted;
    else fit();
  }

  /** Pieces fly for about a second: up through the middle, toward the viewer, then out to where they rest. */
  function spill() {
    go("goo", 1, 800, out, 40);
    go("near", 1, 1000, linear, 40);
    bits.forEach((b, i) => { b.home = null; go(`bit${i}`, 1, tall ? 1100 : 1000, linear, 10 + i * 20); });
    fountain(tall ? 14 : 10);
  }
  function tuck() {
    go("near", 0, 170, linear);
    go("goo", 0, 160);
    bits.forEach((b, i) => { b.home ??= b.now; go(`bit${i}`, 0, 150, out, i * 2); });
    shower.forEach((q) => (q.dying = q.on));
  }
  function burst() {
    go("open", 1, 520, back);
    spill();
    go("line0", 0, 480, out, 80);
    go("line1", 0, 480, out, 150);
    go("say", 1, 260, out, 220);
    go("badge", 1, 260, out, 260);
  }
  function shut() {
    tuck();
    go("line0", 1, 150);
    go("line1", 1, 150, out, 15);
    go("say", 0, 100);
    go("badge", 0, 100);
    go("open", 0, 200);
  }

  /*
   * The lid spins from the very first moment while the cookies duck in; the new flavor bursts out as the spin lands.
   * A choice made meanwhile, or while the tin is still opening, waits (only the latest is kept) and plays once this one has landed.
   */
  let run = 0, busy = false, queued: [number, number] | null = null, freedAt = 0;
  const later = (ms: number, fn: () => void) => { const mine = run; wait(ms, () => mine === run && fn()); };
  function pick(to: number, dir = 1) {
    const i = (to + TINS.length) % TINS.length;
    if (busy || (boxed && uTo > 0)) { queued = i === want ? null : [i, dir]; return; }
    if (i === want) return;
    run++;
    busy = true;
    want = i;
    const { colors } = TINS[i];
    if (!boxed) shut();
    railButtons.forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
    go("spin", Math.round(V.spin.to / 360) * 360 + 360 * dir, 560);
    set("wash", 0);
    wash.style.background = ground(TINS[i]);
    go("wash", 1, 460, out, 50);
    later(130, () => { printLid(); ink(colors); });
    later(210, fill);
    later(370, () => { squash(); if (!boxed) burst(); });
    later(540, () => { bg.style.background = ground(TINS[i]); set("wash", 0); });
    later(boxed ? 600 : 930, () => {
      busy = false;
      freedAt = performance.now();
      next();
    });
  }
  function next() {
    const waiting = queued;
    queued = null;
    if (waiting) pick(...waiting);
  }
  function ink(c: Tin["colors"]) {
    stage.style.setProperty("--ink", c.ink);
    stage.style.setProperty("--title", c.title);
    setBarColor(between(c.bg));
  }

  /* ── Size and text ────────────────────────────────────────── */

  let sizes: [string, string, string][] = [];
  /** Text is measured for all flavors up front, so nothing is measured during a change. */
  function fitAll() {
    sizes = TINS.map((t) => { words(t); fit(); return [title.style.fontSize, title.style.top, say.style.top]; });
    words(TINS[want]);
    [title.style.fontSize, title.style.top, say.style.top] = sizes[want];
  }
  /** Measured on the page, so a phone set to larger text still fits the frame. */
  function fit() {
    const q = title.style, cueTop = H * (tall ? 0.385 : 0.39);
    q.width = "max-content";
    q.fontSize = "100px";
    q.left = `${W * (tall ? 0.055 : 0.035)}px`;
    q.transform = `rotate(${tall ? -5 : -6}deg)`;
    let s = 100 * Math.min((W * (tall ? 0.68 : 0.325)) / title.offsetWidth, (H * (tall ? 0.165 : 0.34)) / title.offsetHeight);
    say.style.maxWidth = `${W * (tall ? 0.6 : 0.24)}px`;
    for (let n = 0; n < 14; n++, s *= 0.95) {
      q.fontSize = `${s}px`;
      const top = tall ? 80 + title.offsetWidth * 0.08 : H * 0.235;
      q.top = `${top}px`;
      if (!tall) break;
      say.style.top = `${top + title.offsetHeight + 4}px`;
      if (say.offsetTop + say.offsetHeight < H * 0.462) break;
    }
    let k = clamp(W * 0.044, tall ? 34 : 32, 74);
    for (let n = 0; n < 14; n++, k *= 0.95) {
      hello.style.fontSize = `${k}px`;
      if (hello.offsetTop + hello.offsetHeight < cueTop - 14 && hello.scrollWidth <= W) break;
    }
    const wide = badge.offsetWidth;
    let z = wide * 0.2;
    for (let n = 0; n < 10; n++, z *= 0.95) {
      badgeText.style.fontSize = `${z}px`;
      if (badgeText.offsetWidth < wide * 0.68) break;
    }
  }
  function size() {
    wake();
    const r = stage.getBoundingClientRect();
    W = r.width;
    H = r.height;
    tall = W <= H;
    T = tall ? Math.min(W * 0.98, H * 0.56) : Math.min(H * 0.8, W * 0.45);
    cx = W * (tall ? 0.56 : 0.655);
    cy = H * (tall ? 0.785 : 0.79);
    Object.assign(tin.style, { width: `${T}px`, height: `${T}px`, left: `${cx - T / 2}px`, top: `${cy - T / 2}px` });
    const place = (e: HTMLElement, at: Partial<CSSStyleDeclaration>) => Object.assign(e.style, { left: "", right: "", top: "", bottom: "" }, at);
    place(say, tall ? { left: "6%" } : { left: "3.6%", bottom: "44px" });
    place(rail, tall ? { bottom: "22px" } : { right: "64px", top: "50%" });
    place(badge, tall ? { right: "14px", top: `${H * 0.492}px` } : { left: `${W * 0.738}px`, top: `${H * 0.365}px` });
    fitAll();
  }

  /* ── Drawing each frame ───────────────────────────────────── */

  /** Three strands of sauce that keep flowing from the tin. */
  function drawSauce(t: number) {
    const g = V.goo.v;
    goo.style.visibility = g > 0.01 ? "visible" : "hidden";
    if (g <= 0.01) return;
    const ox = cx - T * 0.2, oy = cy - T * 0.24;
    const routes = tall
      ? [[ox, oy, W * .5, H * .56, W * .3, H * .5, -W * .12, H * .63], [ox, oy, W * .62, H * .42, W * .8, H * .46, W * 1.08, H * .3], [ox, oy, W * .42, H * .62, W * .2, H * .56, -W * .1, H * .68]]
      : [[ox, oy, W * .5, H * .5, W * .3, H * .84, -W * .06, H * .64], [ox, oy, W * .62, H * .3, W * .66, H * .12, W * .6, -H * .12], [ox, oy, W * .52, H * .7, W * .42, H * .86, W * .2, H * 1.12]];
    const curve = (P: number[], s: number) => {
      const v = 1 - s, a = v ** 3, b = 3 * v * v * s, c = 3 * v * s * s, d = s ** 3;
      return [a * P[0] + b * P[2] + c * P[4] + d * P[6], a * P[1] + b * P[3] + c * P[5] + d * P[7]];
    };
    strands.forEach((strand, k) => {
      const P = routes[k], n = 34, base = T * [0.085, 0.05, 0.055][k];
      const sides: [number[][], number[][]][] = [[[], []], [[], []], [[], []]]; // Shadow, body and shine
      for (let i = 0; i <= n; i++) {
        const s = (i / n) * Math.min(1, g), [x, y] = curve(P, s), [x2, y2] = curve(P, s + 0.01), l = Math.hypot(x2 - x, y2 - y) || 1, nx = -(y2 - y) / l, ny = (x2 - x) / l;
        const wobble = Math.sin(s * 9 + t * 0.0016 + k * 2) * 0.22 + Math.sin(s * 21 - t * 0.0011 + k) * 0.13, tip = Math.min(1, (1 - i / n) * 5);
        const w = base * (0.75 + wobble + s * 0.35) * Math.sqrt(tip) * (0.4 + 0.6 * Math.min(1, s * 8 + 0.3)), sway = Math.sin(s * 7 - t * 0.0013 + k) * base * 0.35;
        [[-1, 1], [-0.72, 0.62], [-0.55, -0.28]].forEach(([a, b], j) => {
          sides[j][0].push([x + nx * (w * a + sway), y + ny * (w * a + sway)]);
          sides[j][1].push([x + nx * (w * b + sway), y + ny * (w * b + sway)]);
        });
      }
      const line = (q: number[][]) => q.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L");
      strand.paths.forEach((p, j) => p.setAttribute("d", `M${line(sides[j][0])}L${line(sides[j][1].reverse())}Z`));
      strand.drops.forEach((c, i) => {
        const [x, y] = curve(P, ((i + 1) / 8) * g), a = i * 2.4 + k, d = base * (1.5 + (i % 3) * 0.55) * g;
        c.setAttribute("cx", String(x + Math.cos(a) * d));
        c.setAttribute("cy", String(y + Math.sin(a) * d + Math.sin(t * 0.001 + i) * 4));
        c.setAttribute("r", String(base * (0.1 + (i % 3) * 0.07) * g));
      });
    });
  }

  function drawNear(t: number) {
    const ox = cx - T * 0.16, oy = cy - T * 0.18;
    near.forEach((e, i) => {
      const [x, y, s, r] = (tall ? NEAR_TALL : NEAR_WIDE)[i], p = clamp(V.near.v * 1.16 - i * 0.08);
      e.style.visibility = p < 0.01 ? "hidden" : "visible";
      if (p < 0.01) return;
      const m = out(p), z = s * T, k = (0.12 + 0.88 * m) * (1 + 1.15 * Math.sin(p * Math.PI) ** 2);
      const X = ox + (x * W - ox) * m + mx * -110 + (calm ? 0 : Math.sin(t * 0.0006 + i * 2) * 9);
      const Y = oy + (y * H - oy) * m - Math.sin(p * Math.PI) * H * 0.14 + my * -80 + (calm ? 0 : Math.cos(t * 0.0007 + i) * 8);
      e.style.width = `${z}px`;
      e.style.opacity = String(Math.min(1, p * 5));
      e.style.transform = `translate(${X - z / 2}px,${Y - z / 2}px) rotate(${r - (1 - m) * 160}deg) scale(${k})`;
    });
  }

  /** Real throw: a quick rise that slows at the top, a fall that speeds up, then one small bounce. */
  function drawBits(t: number, idle: number) {
    const ox = cx - T * 0.16, oy = cy - T * 0.18;
    let moving = 0;
    bits.forEach((b, i) => {
      const [x, y, s, r] = (tall ? TALL : WIDE)[i], raw = V[`bit${i}`].v, z = s * T, depth = 0.5 + s * 3;
      b.e.style.visibility = raw < 0.01 ? "hidden" : "visible";
      if (raw < 0.01) return;
      let X: number, Y: number, R: number, K: number;
      if (b.home) {
        const m = Math.min(1, raw / b.home.raw);
        X = ox + (b.home.X - ox) * m;
        Y = oy + (b.home.Y - oy) * m;
        R = b.home.R - (1 - m) * 120;
        K = 0.15 + (b.home.K - 0.15) * m;
      } else {
        const m = Math.min(1, raw / LAND), fly = Math.sin(Math.PI * m), rest = y * H;
        const top = Math.min(oy, rest) - H * (tall ? 0.13 + 0.15 * ((i * 0.61) % 1) : 0.1 + 0.07 * ((i * 0.61) % 1));
        const q = raw < TOP ? 1 - (1 - raw / TOP) ** 2 : (raw - TOP) / (LAND - TOP), h = (raw - LAND) / (1 - LAND);
        Y = raw < TOP ? oy + (top - oy) * q : raw < LAND ? top + (rest - top) * q * q : rest - (rest - top) * 0.07 * 4 * h * (1 - h);
        X = ox + (x * W - ox) * m;
        X += (W * (tall ? 0.5 : 0.6) + (((i * 0.37) % 1) - 0.5) * W * (tall ? 0.62 : 0.4) - X) * fly * (tall ? 0.6 : 0.25);
        X += mx * -34 * depth;
        Y += my * -26 * depth + Math.sin(t * 0.0011 + i * 1.7) * 7 * idle * m;
        R = r - (1 - m) * 220 + Math.sin(t * 0.0008 + i) * 4 * idle * m;
        K = (0.15 + 0.85 * Math.min(1, raw / 0.3)) * (1 + fly * (tall ? 0.45 + 0.55 * ((i * 0.43) % 1) : 0.4));
        b.now = { X, Y, R, K, raw };
      }
      // Pieces shy away from the mouse.
      const dx = X - px, dy = Y - py, d = Math.hypot(dx, dy) || 1, reach = z * 0.5 + 110, f = d < reach ? (1 - d / reach) * 80 : 0;
      const vx = ((dx / d) * f - b.hx) * 0.12, vy = ((dy / d) * f - b.hy) * 0.12;
      b.hx += vx;
      b.hy += vy;
      moving = Math.max(moving, Math.abs(vx), Math.abs(vy));
      b.e.style.width = b.e.style.height = `${z}px`;
      b.e.style.transform = `translate(${X + b.hx - z / 2}px,${Y + b.hy - z / 2}px) rotate(${R + b.hx * 0.35}deg) scale(${K})`;
    });
    return moving > 0.05;
  }

  /* The shower: small pieces thrown up that fall off the bottom. */
  let nextPiece = 0, fellAt = 0;
  function throwPieces(n: number, make: (i: number) => { a: number; v: number; g: number; x: number; y: number; pull: number; lean: number; r: number; vr: number; z: number; age: number }) {
    if (calm) return;
    const names = TINS[want].show.shower;
    for (let i = 0; i < n; i++) {
      const q = shower[nextPiece++ % SHOWER], m = make(i);
      Object.assign(q, { on: true, dying: false, g: m.g, x: m.x, y: m.y, vx: Math.cos(m.a) * m.v * m.pull + m.lean, vy: Math.sin(m.a) * m.v, r: m.r, vr: m.vr, z: m.z, age: m.age });
      q.e.src = tinPicture(names[i % names.length]);
      q.e.style.width = `${q.z}px`;
    }
    wake();
  }
  const fountain = (n: number) => throwPieces(n, (i) => ({
    a: -Math.PI / 2 + (((i * 0.618) % 1) - 0.5) * (tall ? 0.62 : 0.95), v: H * (1.15 + 0.55 * ((i * 0.37) % 1)), g: 2.4,
    x: (tall ? W * 0.46 : cx - T * 0.2) + (((i * 0.29) % 1) - 0.5) * T * 0.3, y: cy - T * 0.2, pull: 0.7, lean: 0,
    r: i * 70, vr: (i % 2 ? 1 : -1) * (120 + i * 18), z: T * (0.06 + 0.075 * ((i * 0.53) % 1)), age: -i * 0.03,
  }));
  /** Tapping the open tin throws a handful more. */
  const handful = () => throwPieces(10, (i) => ({
    a: -Math.PI / 2 + (i / 9 - 0.5) * 1.5 + (Math.random() - 0.5) * 0.25, v: H * (1.15 + Math.random() * 0.55), g: 2.5,
    x: cx - T * 0.22 + (Math.random() - 0.5) * T * 0.2, y: cy - T * 0.24, pull: 0.72, lean: -W * 0.03,
    r: Math.random() * 360, vr: (Math.random() - 0.5) * 520, z: T * (0.075 + Math.random() * 0.085), age: -i * 0.018,
  }));
  function drawShower(t: number) {
    const dt = Math.min(0.034, (t - fellAt) / 1000 || 0.016);
    fellAt = t;
    let falling = false;
    for (const q of shower) {
      if (!q.on) continue;
      falling = true;
      q.age += dt;
      const s = q.e.style;
      if (q.age < 0) { s.visibility = "hidden"; continue; }
      q.vy += H * q.g * dt;
      if (q.dying) { q.z *= 0.8; s.width = `${q.z}px`; }
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.r += q.vr * dt;
      if (q.y > H + q.z * 2 || q.z < 4) { q.on = false; s.visibility = "hidden"; continue; }
      s.visibility = "visible";
      s.transform = `translate(${q.x - q.z / 2}px,${q.y - q.z / 2}px) rotate(${q.r}deg) scale(${Math.min(1, 0.25 + q.age * 5)})`;
    }
    return falling;
  }

  let raf = 0;
  function wake() { if (!raf && !off.signal.aborted) raf = requestAnimationFrame(frame); }
  function frame(t: number) {
    raf = 0;
    if (boxed) unbox();
    let gliding = false;
    for (const k in V) {
      const g = V[k];
      if (!g.start) continue;
      gliding = true;
      if (t < g.start) continue;
      g.from ??= g.v;
      const p = Math.min(1, (t - g.start) / g.ms);
      g.v = g.from + (g.to - g.from) * g.ease(p);
      if (p >= 1) { g.v = g.to; g.start = 0; }
    }
    mx += (tx - mx) * 0.07;
    my += (ty - my) * 0.07;

    const open = V.open.v, peek = V.peek.v, home = V.home.v, idle = calm ? 0 : 1;
    const hx = (W / 2 - cx) * home, hy = (H * (tall ? 0.74 : 0.93) - cy) * home; // The closed tin waits lower and centered.
    const far = Math.hypot(peekX, peekY) || 1, lean = peek * (1 - Math.min(1, open)) * T * 0.085;
    const turn = V.spin.v - 10 * (1 - home) + open * 16 + peek * 7 + Math.sin(t * 0.0009) * 1.2 * open * idle;
    wash.style.clipPath = `circle(${V.wash.v * Math.hypot(W, H) * 1.05}px at ${cx + hx}px ${cy + hy}px)`;
    tin.style.transform = `translate(${hx + mx * -14 - open * T * 0.05}px,${hy + my * -10 - open * T * 0.03 - V.hop.v * T * 0.04}px) scale(${1 + home * (tall ? 0 : 0.12)}) rotate(${-4 * open + mx * 3}deg)`;
    lid.style.transform = `translate(${(open * 0.235 + peek * 0.05 * open) * T + mx * -10 - (peekX / far) * lean}px,${(open * 0.17 + peek * 0.035 * open) * T - (peekY / far) * lean}px) rotate(${turn}deg)`;
    metal.style.transform = `rotate(${-turn + 4 * open - mx * 3}deg)`; // Its light stays put while the print turns.
    const sq = V.squash.v, dough = sq < 1 ? Math.sin(sq * Math.PI * 3) * Math.exp(-3.2 * sq) : 0;
    face.querySelector(".word")?.setAttribute("transform", `translate(200 229) scale(${1 + 0.13 * dough} ${1 - 0.24 * dough}) translate(-200 -229)`);
    shine.style.opacity = String(peek);
    hello.style.opacity = String(seg(home, 0.45, 0.95));
    hello.style.transform = `translateY(${(home - 1) * 70}px)`;
    cue.style.opacity = String(boxed ? seg(home, 0.8, 1) : 0);
    lines.forEach((l, i) => (l.style.transform = `translateY(${V[`line${i}`].v * 125}%)`));
    say.style.opacity = String(V.say.v);
    say.style.visibility = V.say.v < 0.05 ? "hidden" : "visible"; // Its button can't be reached while it can't be seen.
    badge.style.opacity = String(V.badge.v);
    const shying = drawBits(t, idle);
    drawSauce(calm ? 0 : t);
    drawNear(t);
    const falling = drawShower(t);

    const opening = boxed && (uTo !== u || (uTo > 0 && uTo < 1)), tilting = Math.abs(tx - mx) + Math.abs(ty - my) > 0.0008;
    if (!calm || gliding || opening || tilting || shying || falling) wake();
  }

  /* ── Mouse, touch, wheel and keys ─────────────────────────── */

  // While Goodies is open over the page, the show holds still.
  const covered = () => !!document.querySelector("dialog[open]");
  const signal = off.signal;

  railButtons.forEach((b, i) => {
    const choose = () => pick(i, i > want ? 1 : -1);
    let hover: ReturnType<typeof setTimeout> | undefined;
    b.addEventListener("click", choose, { signal });
    b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && boxed) hover = wait(110, () => { if (uTo === 0) choose(); }); }, { signal });
    b.addEventListener("pointerleave", () => clearTimeout(hover), { signal });
  });

  tin.addEventListener("click", (e) => {
    // The tin opens on scroll only, but someone using a keyboard or screen reader can press it.
    if (boxed && e.detail === 0) { pushedAt = performance.now(); uTo = 1; return wake(); }
    if (!boxed && V.open.v >= 0.8) handful();
    if (!boxed) squash();
    go("hop", 1, 120);
    wait(130, () => go("hop", 0, 420, back));
  }, { signal });
  tin.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const b = tin.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
    peekX = x - 0.5;
    peekY = y - 0.5;
    shine.style.setProperty("--sx", `${x * 100}%`);
    shine.style.setProperty("--sy", `${y * 100}%`);
  }, { signal });
  tin.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") go("peek", 1, 420, back); }, { signal });
  tin.addEventListener("pointerleave", () => go("peek", 0, 420), { signal });

  on("pointermove", (e) => {
    if (e.pointerType !== "mouse" || calm) return;
    tx = e.clientX / W - 0.5;
    ty = e.clientY / H - 0.5;
    px = e.clientX;
    py = e.clientY;
    wake();
  });
  document.documentElement.addEventListener("pointerleave", () => { tx = ty = 0; px = py = -999; wake(); }, { signal });

  // One flick, one flavor: its fading momentum is ignored until it stops or a clearly stronger flick starts.
  let wheelAt = 0, wheelBy = 0, spent = false;
  on("wheel", (e) => {
    if (covered()) return;
    const by = e.deltaY * (e.deltaMode ? 30 : 1), hard = Math.abs(by), now = e.timeStamp, quiet = now - wheelAt; // The event's own time, so a busy moment can't split a flick in two.
    if (quiet > 600 || (quiet > 220 && hard >= 24) || (hard > wheelBy * 1.6 + 20 && now - freedAt > 250)) spent = false;
    wheelAt = now;
    wheelBy = hard;
    if (boxed) { spent = true; return push(by / 1100); }
    if (hard < 8 || !settled() || busy || spent) return;
    spent = true;
    if (by < 0 && want === 0) { reseal(); return push(by / 1100); }
    pick(want + Math.sign(by), Math.sign(by));
  }, true);

  let startX = 0, startY = 0, lastY = 0, dragged = false;
  stage.addEventListener("touchstart", (e) => {
    dragged = false;
    startX = e.touches[0].clientX;
    startY = lastY = e.touches[0].clientY;
  }, { passive: true, signal });
  stage.addEventListener("touchmove", (e) => {
    const x = e.touches[0].clientX, y = e.touches[0].clientY;
    if (!boxed && !busy && want === 0 && y - startY > 30 && settled()) reseal(); // Pulling down on the first flavor closes the tin.
    if (boxed) {
      push((lastY - y) / (H * 0.42));
      dragged = true;
    } else if (!dragged) {
      const a = x - startX, b = y - startY, d = Math.abs(a) > Math.abs(b) ? a : b, dir = d < 0 ? 1 : -1, closing = want === 0 && d === b && d > 0;
      if (!closing && Math.abs(d) > 26) { dragged = true; pick(want + dir, dir); }
      else if (!closing && !busy && !calm) { V.spin.v = V.spin.to - d * 0.7; wake(); } // The lid follows the thumb.
    }
    lastY = y;
  }, { passive: true, signal });
  for (const end of ["touchend", "touchcancel"] as const)
    stage.addEventListener(end, () => {
      if (!dragged && !boxed && !busy) go("spin", V.spin.to, 260, back);
      dragged = false;
    }, { passive: true, signal });

  on("keydown", (e) => {
    const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!dir || covered()) return;
    e.preventDefault();
    wake();
    if (boxed) { pushedAt = performance.now(); uTo = dir > 0 ? 1 : 0; }
    else if (dir < 0 && want === 0) {
      if (busy) return;
      reseal();
      uTo = 0;
      pushedAt = performance.now();
    } else pick(want + dir, dir);
  });
  on("resize", size);

  /* ── Start ────────────────────────────────────────────────── */

  bg.style.background = ground(TINS[0]);
  ink(TINS[0].colors);
  size();
  printLid();
  fill();
  const refit = () => { if (!off.signal.aborted) fitAll(); };
  Promise.race([document.fonts.load("100px Gloock"), new Promise((r) => setTimeout(r, 1200))]).then(refit, refit);
  document.fonts.addEventListener("loadingdone", refit, { signal });

  return {
    flavor: () => (boxed ? null : TINS[want].id),
    stop() {
      off.abort();
      setBarColor();
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      bits.forEach((b) => b.e.remove());
      ahead.length = 0;
    },
  };
}
