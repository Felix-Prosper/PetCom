"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/app/components/AuthProvider";

type WishlistRow = {
  id: string;
  product_id: string;
  products?: { name?: string; price?: number; image_url?: string | null };
};

type PublicItem = { id: string; name: string; price: number; image: string };

type ItemMeta = {
  id: string;
  name?: string;
  price?: number;
  image?: string | null;
};

type Ctx = {
  ready: boolean;
  ids: Set<string>;
  items: PublicItem[];
  refresh: () => Promise<void>;
  like: (productId: string, meta?: ItemMeta) => Promise<void>;
  unlike: (productId: string) => Promise<void>;
  toggle: (productId: string, meta?: ItemMeta) => Promise<void>;
};

const WishlistContext = createContext<Ctx | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [ready, setReady] = useState(false);
  const [ids, setIds] = useState<Set<string>>(new Set());
  const [items, setItems] = useState<PublicItem[]>([]);

  const refresh = useCallback(async () => {
    if (!user?.id) {
      setIds(new Set());
      setItems([]);
      setReady(true);
      return;
    }
    const { data, error } = await supabase
      .from("wishlists")
      .select(
        `
        id,
        product_id,
        products ( name, price, image_url )
      `
      )
      .eq("user_id", user.id);

    if (error) {
      console.log("wishlist refresh error:", error);
      setReady(true);
      return;
    }

    const newIds = new Set<string>(
      (data || []).map((r) => String(r.product_id))
    );
    setIds(newIds);

    const formatted =
      (data as WishlistRow[] | null)?.map((w) => ({
        id: String(w.product_id),
        name: w.products?.name || "ไม่ระบุชื่อสินค้า",
        price: Number(w.products?.price || 0),
        image: w.products?.image_url || "",
      })) ?? [];
    setItems(formatted);
    setReady(true);
  }, [user?.id]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const like = useCallback(
    async (productId: string, meta?: ItemMeta) => {
      if (!user?.id) return;

      setIds((prev) => new Set(prev).add(productId));

      if (meta?.id) {
        setItems((prev) => {
          if (prev.some((x) => x.id === meta.id)) return prev;
          return [
            {
              id: meta.id,
              name: meta.name || "ไม่ระบุชื่อสินค้า",
              price: Number(meta.price || 0),
              image: meta.image || "",
            },
            ...prev,
          ];
        });
      }

      const { error } = await supabase.from("wishlists").insert({
        user_id: user.id,
        product_id: productId,
      });

      if (error) {
        setIds((prev) => {
          const s = new Set(prev);
          s.delete(productId);
          return s;
        });
        setItems((prev) => prev.filter((x) => x.id !== productId));
        console.log("wishlist like error:", error);
      }
    },
    [user?.id]
  );

  const unlike = useCallback(
    async (productId: string) => {
      if (!user?.id) return;

      setIds((prev) => {
        const s = new Set(prev);
        s.delete(productId);
        return s;
      });
      setItems((prev) => prev.filter((x) => x.id !== productId));

      const { error } = await supabase
        .from("wishlists")
        .delete()
        .eq("user_id", user.id)
        .eq("product_id", productId);

      if (error) {
        setIds((prev) => new Set(prev).add(productId));
        await refresh();
        console.log("wishlist unlike error:", error);
      }
    },
    [user?.id, refresh]
  );

  const toggle = useCallback(
    async (productId: string, meta?: ItemMeta) => {
      if (!user?.id) return;
      if (ids.has(productId)) await unlike(productId);
      else await like(productId, meta);
    },
    [ids, like, unlike, user?.id]
  );

  const value: Ctx = useMemo(
    () => ({ ready, ids, items, refresh, like, unlike, toggle }),
    [ready, ids, items, refresh, like, unlike, toggle]
  );

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx)
    throw new Error("useWishlist must be used within <WishlistProvider>");
  return ctx;
}
