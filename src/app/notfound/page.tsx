import { Link } from "react-router-dom";
import { useTitle } from "../lib/useTitle";
import { OpenTin } from "../ui/Tin";

export default function NotFoundPage() {
  useTitle("Not found");
  return (
    <main className="lone">
      <OpenTin />
      <h1>Someone got here first</h1>
      <p>This page is empty. The other tins are full.</p>
      <Link className="pill" to="/shop">Pick a tin</Link>
    </main>
  );
}
