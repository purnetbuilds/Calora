import { useLayoutEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTitle } from "../lib/useTitle";
import { BagButton, Logo } from "../ui/Header";
import { Down } from "../ui/icons";
import { startTinStage, type TinStage } from "./tinStage";
import "./home.css";

/** The markup only. tinStage.ts fills and moves everything whose id starts with "h-". */
export default function Home() {
  useTitle();
  const box = useRef<HTMLElement>(null);
  const stage = useRef<TinStage | null>(null);
  const navigate = useNavigate();

  useLayoutEffect(() => {
    stage.current = startTinStage(box.current!);
    return () => stage.current?.stop();
  }, []);

  // Shop opens on the flavor being looked at.
  const shop = (e: React.MouseEvent) => {
    const id = stage.current?.flavor();
    if (!id || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    navigate(`/shop#${id}`);
  };

  return (
    <main ref={box} id="h-stage">
      <div id="h-bg" />
      <div id="h-wash" />
      <h1 aria-live="polite"><span><i id="h-t0" /></span> <span><i id="h-t1" /></span></h1>
      <svg id="h-goo" aria-hidden="true" />
      <button type="button" id="h-tin" aria-label="Calora tin">
        <div id="h-base" />
        <div id="h-inside" />
        <div id="h-lid"><div id="h-metal" /><div id="h-face" /><div id="h-shine" /></div>
      </button>
      <p id="h-hello">Dessert for everyone who’s been handed the fruit plate.</p>
      <div id="h-cue"><Down /><span className="by-mouse">Scroll to open</span><span className="by-touch">Swipe up to open</span></div>
      <div id="h-badge">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <defs><linearGradient id="h-gloss" x1="0" y1="0" x2="1" y2="1"><stop offset=".1" stopColor="#fff" stopOpacity=".5" /><stop offset=".45" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".14" /></linearGradient></defs>
          <path id="h-star" />
          <circle cx="50" cy="50" r="43" fill="url(#h-gloss)" />
          <circle cx="50" cy="50" r="38.5" fill="none" stroke="currentColor" strokeWidth="1.1" strokeDasharray=".1 3.6" strokeLinecap="round" />
        </svg>
        <b>New flavor</b>
      </div>
      <div id="h-near" aria-hidden="true" />
      <div id="h-pop" aria-hidden="true" />
      <header className="home-bar">
        <span className="logo"><Logo /></span>
        <nav className="links" aria-label="Main">
          <Link to="/shop" onClick={shop}>Shop</Link>
          <Link to="/plans">Plans</Link>
          <Link to="/about">About</Link>
        </nav>
        <BagButton />
      </header>
      <div id="h-say"><p /><Link className="pill cream" to="/shop" onClick={shop}>Shop</Link></div>
      <div id="h-rail" role="group" aria-label="Choose a flavor" />
    </main>
  );
}
