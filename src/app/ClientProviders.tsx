"use client";
import { AuthProvider } from "./components/AuthProvider";
import { CartProvider } from "./contexts/CartContext";
import { CompareProvider } from "./contexts/CompareContext";
import { WishlistProvider } from "./contexts/WishlistContext";

export default function ClientProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthProvider>
      <WishlistProvider>
        <CartProvider>
          <CompareProvider>{children}</CompareProvider>
        </CartProvider>
      </WishlistProvider>
    </AuthProvider>
  );
}
