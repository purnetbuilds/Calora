import { useMemo } from "react";
import { tinPicture, type Tin } from "../data/tins";
import { lidPrint } from "../lib/brand";

/** The printed lid, lying exactly over the tin. */
export function Lid({ tin, plain = false }: { tin: Tin; plain?: boolean }) {
  const print = useMemo(() => (plain ? "" : lidPrint(tin)), [tin, plain]);
  return <div className="lid" style={{ backgroundImage: `url(${tinPicture(`tin-lid-${tin.id}`)})` }} dangerouslySetInnerHTML={{ __html: print }} />;
}

/** An open tin seen from above, packed with its twelve cookies. */
export function OpenTin({ tin, children }: { tin?: Tin; children?: React.ReactNode }) {
  return (
    <div className="tin">
      <div className="base" />
      <div className="in">{tin && <img src={tinPicture(`packed-${tin.id}`)} alt="" />}</div>
      {children}
    </div>
  );
}

/** One cookie on its flavor's color, for lists. Older products show their photo. */
export function Thumb({ tin, image }: { tin?: Tin; image?: string }) {
  return tin ? (
    <span className="thumb" style={{ background: tin.colors.bg[1] }}><img src={tinPicture(tin.cookies[0][0])} alt="" /></span>
  ) : (
    <span className="thumb photo"><img src={image} alt="" /></span>
  );
}

/** Colors a block sets for everything inside it. */
export const tinColors = (tin: Tin) =>
  ({ "--a": tin.colors.bg[0], "--b": tin.colors.bg[1], "--ink": tin.colors.ink, "--title": tin.colors.title }) as React.CSSProperties;
