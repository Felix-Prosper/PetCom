"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  ReactNode,
  useCallback,
} from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/app/components/AuthProvider";

export interface CartItem {
  id: string; // == product_id
  name: string;
  price: number;
  originalPrice?: number;
  image_url?: string;
  brand?: string;
  category?: string;
  quantity: number;
  size?: string;
  inStock: boolean;
}

interface CartContextType {
  items: CartItem[];
  addItem: (product: any) => Promise<void>;
  removeItem: (id: string) => Promise<void>; // id = product_id
  updateQuantity: (id: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;
  fetchCartCount: () => Promise<void>;
  // computed
  totalItems: number;
  subtotal: number;
  total: number;
  // loading
  isLoading: boolean;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within a CartProvider");
  return ctx;
};

interface CartProviderProps {
  children: ReactNode;
}

function isUUID(value: string): boolean {
  const uuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuid.test(value);
}

export const CartProvider = ({ children }: CartProviderProps) => {
  const { user } = useAuth();

  const [sessionUser, setSessionUser] = useState<any>(null);
  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      const { data } = await supabase.auth.getSession();
      if (!cancelled) setSessionUser(data.session?.user ?? null);
    };
    init();
    const { data: listener } = supabase.auth.onAuthStateChange((_evt, s) => {
      setSessionUser(s?.user ?? null);
    });
    return () => {
      listener.subscription.unsubscribe();
      cancelled = true;
    };
  }, []);
  const currentUser = user ?? sessionUser;

  const [items, setItems] = useState<CartItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadFromDb = useCallback(async (uid: string) => {
    const { data, error } = await supabase
      .from("cart")
      .select(
        "id, product_id, name, price, original_price, image_url, brand, category, quantity, size"
      )
      .eq("user_id", uid)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching cart:", error);
      setItems([]);
      return;
    }

    const loaded: CartItem[] = (data || []).map((row: any) => ({
      id: String(row.product_id),
      name: row.name,
      price: Number(row.price ?? 0),
      originalPrice: row.original_price ?? undefined,
      image_url: row.image_url ?? undefined,
      brand: row.brand ?? undefined,
      category: row.category ?? undefined,
      quantity: Number(row.quantity ?? 1),
      size: row.size ?? "ไม่ระบุ",
      inStock: true,
    }));
    setItems(loaded);
  }, []);

  useEffect(() => {
    if (!currentUser) return;

    const ch = supabase
      .channel(`cart:${currentUser.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "cart",
          filter: `user_id=eq.${currentUser.id}`,
        },
        () => {
          loadFromDb(currentUser.id);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(ch);
    };
  }, [currentUser, loadFromDb]);

  // bootstrap cart (guest => localStorage, user => supabase)
  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      setIsLoading(true);
      try {
        if (currentUser) {
          const guestRaw =
            typeof window !== "undefined"
              ? localStorage.getItem("petcom-cart")
              : null;
          if (guestRaw) {
            try {
              const guestItems: CartItem[] = JSON.parse(guestRaw);
              for (const it of guestItems) {
                if (!isUUID(String(it.id))) continue;
                const { data: exists } = await supabase
                  .from("cart")
                  .select("product_id, quantity, size")
                  .match({
                    user_id: currentUser.id,
                    product_id: it.id,
                    size: it.size || "ไม่ระบุ",
                  })
                  .maybeSingle();

                const qtyToAdd = Number(it.quantity || 1);
                if (exists) {
                  await supabase
                    .from("cart")
                    .update({
                      quantity: Number(exists.quantity) + qtyToAdd,
                    })
                    .match({
                      user_id: currentUser.id,
                      product_id: it.id,
                      size: it.size || "ไม่ระบุ",
                    });
                } else {
                  await supabase.from("cart").insert([
                    {
                      user_id: currentUser.id,
                      product_id: it.id,
                      quantity: qtyToAdd,
                      size: it.size || "ไม่ระบุ",
                      name: it.name,
                      price: it.price,
                      original_price: it.originalPrice,
                      image_url: it.image_url,
                      brand: it.brand,
                      category: it.category,
                    },
                  ]);
                }
              }
              localStorage.removeItem("petcom-cart");
            } catch {
              // ignore JSON error
            }
          }
          await loadFromDb(currentUser.id);
        } else {
          const raw =
            typeof window !== "undefined"
              ? localStorage.getItem("petcom-cart")
              : null;
          setItems(raw ? JSON.parse(raw) : []);
        }
      } catch (e) {
        console.warn("[cart] bootstrap failed:", e);
        setItems([]);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [currentUser, loadFromDb]);

  // persist guest cart
  useEffect(() => {
    if (!currentUser && typeof window !== "undefined") {
      localStorage.setItem("petcom-cart", JSON.stringify(items));
    }
  }, [items, currentUser]);

  // ---------- actions ----------
  const addItem = async (product: any) => {
    const productData = product.productName || product;
    const productIdValue = String(productData.id);
    const itemSize = productData.size || "ไม่ระบุ";
    const qtyToAdd = Number(productData.quantity ?? 1);

    // guest → ใส่แค่ state/localStorage
    if (!currentUser) {
      setItems((prev) => {
        const idx = prev.findIndex(
          (i) => i.id === productIdValue && (i.size ?? "") === itemSize
        );
        if (idx >= 0) {
          const next = [...prev];
          next[idx].quantity += qtyToAdd;
          return next;
        }
        const newItem: CartItem = {
          id: productIdValue,
          name: productData.name,
          price: Number(productData.price ?? 0),
          originalPrice: productData.originalPrice,
          image_url: productData.image_url || productData.icon,
          brand: productData.brand,
          category: productData.category,
          quantity: qtyToAdd,
          size: itemSize,
          inStock: true,
        };
        return [...prev, newItem];
      });
      return;
    }

    if (!isUUID(productIdValue)) {
      throw new Error(`Invalid product_id (not UUID): ${productIdValue}`);
    }

    // ตรวจว่าสินค้ามีจริง (กัน FK error)
    const { data: prod, error: prodErr } = await supabase
      .from("products")
      .select("id")
      .eq("id", productIdValue)
      .single();
    if (prodErr || !prod) throw new Error("Product not found");

    // ถ้ามีอยู่แล้ว เพิ่มจำนวน, ไม่งั้น insert
    const existing = items.find(
      (i) => i.id === productIdValue && (i.size ?? "") === itemSize
    );
    const newQty = existing ? existing.quantity + qtyToAdd : qtyToAdd;

    if (existing) {
      const { error } = await supabase
        .from("cart")
        .update({ quantity: newQty })
        .match({
          user_id: currentUser.id,
          product_id: productIdValue,
          size: itemSize,
        })
        .select("id");
      if (error) throw error;

      setItems((prev) =>
        prev.map((i) =>
          i.id === productIdValue && (i.size ?? "") === itemSize
            ? { ...i, quantity: newQty }
            : i
        )
      );
    } else {
      const payload = {
        user_id: currentUser.id,
        product_id: productIdValue,
        quantity: qtyToAdd,
        size: itemSize,
        name: productData.name,
        price: Number(productData.price ?? 0),
        original_price: productData.originalPrice,
        image_url: productData.image_url || productData.icon,
        brand: productData.brand,
        category: productData.category,
      };
      const { error } = await supabase
        .from("cart")
        .insert([payload])
        .select("id")
        .single();
      if (error) throw error;

      setItems((prev) => [
        ...prev,
        {
          id: productIdValue,
          name: payload.name,
          price: payload.price,
          originalPrice: payload.original_price ?? undefined,
          image_url: payload.image_url ?? undefined,
          brand: payload.brand ?? undefined,
          category: payload.category ?? undefined,
          quantity: qtyToAdd,
          size: payload.size,
          inStock: true,
        },
      ]);
    }
  };

  const removeItem = async (id: string, size = "ไม่ระบุ") => {
    // optimistic
    setItems((prev) =>
      prev.filter(
        (i) => !(i.id === id && (i.size ?? "") === (size ?? "ไม่ระบุ"))
      )
    );

    if (!currentUser) return;
    const { error } = await supabase
      .from("cart")
      .delete()
      .match({ user_id: currentUser.id, product_id: id, size });
    if (error) {
      console.error("Error removing item:", error);
      await loadFromDb(currentUser.id);
    }
  };

  const updateQuantity = async (
    id: string,
    quantity: number,
    size = "ไม่ระบุ"
  ) => {
    if (quantity <= 0) return removeItem(id, size);

    // optimistic
    setItems((prev) =>
      prev.map((i) =>
        i.id === id && (i.size ?? "") === size ? { ...i, quantity } : i
      )
    );

    if (!currentUser) return;
    const { error } = await supabase
      .from("cart")
      .update({ quantity })
      .match({ user_id: currentUser.id, product_id: id, size });
    if (error) {
      console.error("Error updating quantity:", error);
      await loadFromDb(currentUser.id);
    }
  };

  const clearCart = async () => {
    // optimistic
    setItems([]);

    if (!currentUser) {
      if (typeof window !== "undefined") {
        localStorage.removeItem("petcom-cart");
      }
      return;
    }
    const { error } = await supabase
      .from("cart")
      .delete()
      .eq("user_id", currentUser.id);
    if (error) {
      console.error("Error clearing cart:", error);
      await loadFromDb(currentUser.id);
    }
  };

  const fetchCartCount = async () => {
    if (!currentUser) return;
    await loadFromDb(currentUser.id);
  };

  // computed
  const { totalItems, subtotal, total } = useMemo(() => {
    const totalItems = items.reduce((s, it) => s + (it.quantity || 1), 0);
    const subtotal = items.reduce(
      (s, it) => s + Number(it.price || 0) * Number(it.quantity || 1),
      0
    );
    const shippingFee = subtotal >= 1000 ? 0 : 50;
    const total = subtotal + shippingFee;
    return { totalItems, subtotal, total };
  }, [items]);

  const value: CartContextType = {
    items,
    addItem,
    removeItem,
    updateQuantity,
    clearCart,
    fetchCartCount,
    totalItems,
    subtotal,
    total,
    isLoading,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};
