import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { tinByProduct, tinPicture } from "../data/tins";
import { fetchOrders, formatDate, rupees, STATUS_LABEL, type Order } from "../lib/orders";
import { useTitle } from "../lib/useTitle";
import "./orders.css";

export default function OrdersPage() {
  useTitle("My orders");
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    let here = true;
    fetchOrders().then((o) => here && setOrders(o), (e: Error) => here && setProblem(e.message));
    return () => { here = false; };
  }, []);

  return (
    <main className="past">
      <h1>My orders</h1>
      {problem ? <p role="alert">{problem}</p> : !orders ? <p role="status">Looking for your tins</p> : !orders.length ? (
        <>
          <p>No tins yet. Your orders show up here once you place one.</p>
          <Link className="pill" to="/shop">Pick a tin</Link>
        </>
      ) : (
        <ul>
          {orders.map((o) => (
            <li key={o.id}>
              <Link to={`/orders/${o.id}`}>
                <span className="stack">{o.items.slice(0, 5).map((i) => { const t = tinByProduct(i.id); return <img key={i.id} src={t ? tinPicture(`packed-${t.id}`) : i.image} alt="" />; })}</span>
                <span><strong>{o.monthly ? "Monthly tin" : o.items.map((i) => i.name).join(", ")}</strong>{formatDate(o.createdAt)}, {STATUS_LABEL[o.status].toLowerCase()}</span>
                <span className="amount">{rupees(o.total)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
