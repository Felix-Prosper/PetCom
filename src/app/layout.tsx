import "./globals.css";
import ConditionalHeader from "./components/ConditionalHeader";
import ClientProviders from "./ClientProviders";
import { CartProvider } from "./contexts/CartContext";
import { LoadingProvider } from "@/contexts/LoadingContext";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <ClientProviders>
          <LoadingProvider>
            <CartProvider>
              <ConditionalHeader />
              {children}
            </CartProvider>
          </LoadingProvider>
        </ClientProviders>
      </body>
    </html>
  );
}
