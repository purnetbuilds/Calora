import React, { useState } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import { CartProvider } from "./context/CartContext";
import Navbar from "./components/Navbar";
import DonutLanding from "./components/DonutLanding";
import DonutSections from "./components/DonutSections";
import CheckoutPage from "./checkout/page";
import ShopPage from "./shop/page";
import AboutPage from "./about/page";
import OrdersPage from "./orders/page";
import OrderDetailPage from "./orders/detail";
import SubscriptionModal from "./components/SubscriptionModal"; // Import here
import { useEffect } from "react";

function Home({ onOpenModal }: { onOpenModal: () => void }) {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      // Use requestAnimationFrame for smoother and more reliable execution after render
      requestAnimationFrame(() => {
        const element = document.getElementById(location.hash.substring(1));
        if (element) {
          element.scrollIntoView({ behavior: "smooth" });
        }
      });
    } else {
        window.scrollTo(0,0);
    }
  }, [location]);

  return (
    <div className="flex flex-col">
      <DonutLanding onOpenModal={onOpenModal} />
      <DonutSections onOpenModal={onOpenModal} />
    </div>
  );
}

function ScrollToTop() {
    const { pathname } = useLocation();
    
    useEffect(() => {
        if (!window.location.hash) {
            window.scrollTo(0, 0);
        }
    }, [pathname]);
    
    return null;
}

export default function App() {
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <CartProvider>
      <BrowserRouter>
        <ScrollToTop />
        <div className="min-h-screen w-full bg-[--color-cream] flex flex-col text-[--color-ink]">
          <Navbar />
          <div className="h-16 shrink-0" aria-hidden="true" />
          <Routes>
            <Route path="/" element={<Home onOpenModal={() => setIsModalOpen(true)} />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/orders/:id" element={<OrderDetailPage />} />
          </Routes>
          <SubscriptionModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
          <Toaster position="bottom-right" theme="light" closeButton richColors />
        </div>
      </BrowserRouter>
    </CartProvider>
  );
}
