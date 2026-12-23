import { Link, NavLink } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { LOGO, LOGO_BOX } from "../lib/brand";
import { useOpenGoodies } from "./Goodies";

const PAGES = [["/shop", "Shop"], ["/plans", "Plans"], ["/about", "About"]];

export const Logo = () => (
  <svg viewBox={LOGO_BOX} role="img" aria-label="Calora"><path d={LOGO.join("")} fill="currentColor" /></svg>
);

export function BagButton() {
  const { cartCount } = useCart();
  const open = useOpenGoodies();
  return (
    <button type="button" id="bag" className="pill" aria-haspopup="dialog" aria-label={`Goodies, ${cartCount} ${cartCount === 1 ? "tin" : "tins"}`} onClick={open}>
      Goodies{cartCount > 0 && <b>{cartCount}</b>}
    </button>
  );
}

const Links = () => <>{PAGES.map(([to, name]) => <NavLink key={to} to={to}>{name}</NavLink>)}</>;

/** The bar on every page except Home, which draws its own over the tin. */
export default function Header() {
  return (
    <>
      <header className="bar">
        <Link className="logo" to="/" aria-label="Calora home"><Logo /></Link>
        <nav className="links" aria-label="Main"><Links /></nav>
        <BagButton />
      </header>
      {/* Phones get the links in their own row, so nothing hides behind a menu button. */}
      <nav className="links row-links" aria-label="Main"><Links /></nav>
    </>
  );
}
