import { useRef } from "react";
import { MAX_PER_ITEM, useCart } from "../context/CartContext";
import { Minus, Plus } from "./icons";

interface Props {
  productId: string;
  name: string;
  onAdd?: () => void;
  /** Called when the last one is taken out, for lists where the row disappears. */
  onEmpty?: () => void;
}

/** A + that turns into − 1 + once something is in the cart. */
export function Stepper({ productId, name, onAdd, onEmpty }: Props) {
  const { quantityOf, setQuantity } = useCart();
  const add = useRef<HTMLButtonElement>(null);
  const n = quantityOf(productId);
  const less = () => {
    setQuantity(productId, n - 1);
    if (n > 1) return;
    if (onEmpty) onEmpty();
    else add.current?.focus(); // The − just disappeared, so keep the keyboard here.
  };
  return (
    <div className={n ? "step has" : "step"}>
      {n > 0 && <button type="button" onClick={less} aria-label={`Remove one ${name}`}><Minus /></button>}
      {n > 0 && <i>{n}</i>}
      <button ref={add} type="button" className="add" disabled={n >= MAX_PER_ITEM} onClick={() => { setQuantity(productId, n + 1); onAdd?.(); }} aria-label={`Add ${name}`}><Plus /></button>
      <span className="sr" role="status">{n > 0 && `${n} ${name} in Goodies`}</span>
    </div>
  );
}
