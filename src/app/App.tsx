import { Suspense, useEffect, useLayoutEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import { CartProvider } from "./context/CartContext";
import Home from "./home/Home";
import { keepPlaceOnReload } from "./lib/keepPlace";
import { fetchPagesSoon, page } from "./lib/pages";
import { GoodiesProvider } from "./ui/Goodies";
import Header from "./ui/Header";

// Home is the front door, so the other pages download after it.
const ShopPage = page(() => import("./shop/page"));
const PlansPage = page(() => import("./plans/page"));
const AboutPage = page(() => import("./about/page"));
const CheckoutPage = page(() => import("./checkout/page"));
const OrdersPage = page(() => import("./orders/page"));
const OrderDetailPage = page(() => import("./orders/detail"));
const NotFoundPage = page(() => import("./notfound/page"));

function ScrollToTop() {
  const { pathname } = useLocation();
  const navigation = useNavigationType();
  useLayoutEffect(keepPlaceOnReload, []);
  useEffect(fetchPagesSoon, []);
  useEffect(() => {
    if (!window.location.hash && navigation !== "POP") window.scrollTo(0, 0);
  }, [pathname, navigation]);
  return null;
}

const Bar = () => (useLocation().pathname === "/" ? null : <Header />);

export default function App() {
  return (
    <CartProvider>
      <BrowserRouter>
        <GoodiesProvider>
          <ScrollToTop />
          <Bar />
          <Suspense fallback={<main />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/shop" element={<ShopPage />} />
              <Route path="/plans" element={<PlansPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/orders" element={<OrdersPage />} />
              <Route path="/orders/:id" element={<OrderDetailPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </GoodiesProvider>
      </BrowserRouter>
    </CartProvider>
  );
}
