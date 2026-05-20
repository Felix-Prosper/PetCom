// src/app/search/page.tsx
"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import ProductCard from "@/app/components/ProductCard";

interface Product {
  id: string;
  name?: string;
  price?: number;
  originalPrice?: number;
  image?: string;
  image_url?: string;
  icon?: string;
  brand?: string;
  brand_name?: string;
  brands?: { name: string };
  category?: string;
  category_name?: string;
  categories?: { name: string };
  rating?: number;
  reviews?: number;
  badge?: string;
  description?: string;
  created_at?: string;
  size?: string;
}

const SORT_OPTIONS = [
  { value: "relevance", label: "เรียงตามความเกี่ยวข้อง" },
  { value: "price-low", label: "ราคา: ต่ำ → สูง" },
  { value: "price-high", label: "ราคา: สูง → ต่ำ" },
];

export default function SearchResultsPage() {
  const searchParams = useSearchParams();

  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [rawResults, setRawResults] = useState<Product[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [priceRange, setPriceRange] = useState<[number, number]>([0, 100000]);
  const [sortBy, setSortBy] = useState("relevance");

  const fetchTimer = useRef<NodeJS.Timeout | null>(null);
  const abortSearch = useRef<AbortController | null>(null);

  useEffect(() => {
    setQ(searchParams.get("q") || "");
  }, [searchParams]);

  useEffect(() => {
    if (fetchTimer.current) clearTimeout(fetchTimer.current as NodeJS.Timeout);
    if (abortSearch.current) abortSearch.current.abort();

    fetchTimer.current = setTimeout(async () => {
      if (!q.trim()) {
        setRawResults([]);
        return;
      }
      try {
        setLoading(true);
        setError(null);
        abortSearch.current = new AbortController();
        const res = await fetch("/api/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ q, k: 60 }),
          signal: abortSearch.current.signal,
        });
        const json = await res.json();
        if (json.error) throw new Error(json.error);
        setRawResults(Array.isArray(json.results) ? json.results : []);
      } catch (e: any) {
        if (e.name !== "AbortError") {
          setError(e?.message || "ค้นหาล้มเหลว");
          setRawResults([]);
        }
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => {
      if (fetchTimer.current) clearTimeout(fetchTimer.current as NodeJS.Timeout);
    };
  }, [q]);

  const filtered = useMemo(() => {
    let list = rawResults.map((p) => ({
      ...p,
      price: typeof p.price === "string" ? Number(p.price) : p.price,
    }));
    list = list.filter((p) =>
      typeof p.price !== "number" || Number.isNaN(p.price)
        ? true
        : p.price >= priceRange[0] && p.price <= priceRange[1]
    );
    switch (sortBy) {
      case "price-low":
        list.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
        break;
      case "price-high":
        list.sort((a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity));
        break;
      default:
        break;
    }
    return list;
  }, [rawResults, priceRange, sortBy]);

  const clearAllFilters = () => {
    setPriceRange([0, 100000]);
    setSortBy("relevance");
  };

  return (
    <div className="w-full mx-auto">
      <main className="mx-auto max-w-[1600px] px-4 lg:px-6 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold">
            {q ? `ผลการค้นหา "${q}"` : "ค้นหาสินค้า"}
          </h1>
          <p className="text-sm text-neutral-600 mt-1">
            {loading ? "กำลังค้นหา…" : `พบ ${filtered.length} รายการ`}
          </p>
          {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
        </div>

        <div className="grid lg:grid-cols-5 gap-6">
          <aside className="lg:col-span-1">
            <div className="rounded-2xl border border-neutral-200 bg-white p-5 sticky top-24">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold">กรองสินค้า</h2>
                <button
                  onClick={clearAllFilters}
                  className="text-sm underline underline-offset-4"
                >
                  ล้าง
                </button>
              </div>
              <div className="space-y-3">
                <div className="text-sm font-medium">ช่วงราคา</div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={priceRange[0]}
                    onChange={(e) =>
                      setPriceRange([
                        parseInt(e.target.value) || 0,
                        priceRange[1],
                      ])
                    }
                    className="w-full h-10 rounded-lg border border-neutral-300 px-3"
                    placeholder="ต่ำสุด"
                  />
                  <span className="text-neutral-500">—</span>
                  <input
                    type="number"
                    value={priceRange[1]}
                    onChange={(e) =>
                      setPriceRange([
                        priceRange[0],
                        parseInt(e.target.value) || 100000,
                      ])
                    }
                    className="w-full h-10 rounded-lg border border-neutral-300 px-3"
                    placeholder="สูงสุด"
                  />
                </div>
                <div className="text-sm text-neutral-600">
                  ฿{priceRange[0].toLocaleString()} – ฿
                  {priceRange[1].toLocaleString()}
                </div>
              </div>
            </div>
          </aside>

          <section className="lg:col-span-4">
            <div className="mb-5 flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4">
              <div className="text-sm text-neutral-700">
                {loading ? "กำลังค้นหา…" : `แสดง ${filtered.length} รายการ`}
              </div>
              <div className="flex items-center gap-3">
                <label className="text-sm text-neutral-600">เรียงตาม</label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="h-10 rounded-lg border border-neutral-300 px-3"
                >
                  {SORT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filtered.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {filtered.map((p) => (
                  <ProductCard key={p.id} product={p} accent="blue" />
                ))}
              </div>
            ) : !loading ? (
              <div className="rounded-2xl border border-neutral-200 bg-white p-16 text-center">
                <div className="text-6xl mb-4">🔍</div>
                <div className="text-lg font-semibold mb-2">
                  ไม่พบสินค้าที่ตรงกับการค้นหา
                </div>
                <div className="text-sm text-neutral-600 mb-6">
                  ลองเปลี่ยนคำค้นหา หรือปรับช่วงราคา
                </div>
                <div className="flex gap-3 justify-center">
                  <button
                    onClick={clearAllFilters}
                    className="rounded-xl bg-black text-white px-5 py-2.5"
                  >
                    ล้างการกรอง
                  </button>
                  <Link
                    href="/"
                    className="rounded-xl border border-neutral-300 px-5 py-2.5"
                  >
                    กลับหน้าแรก
                  </Link>
                </div>
              </div>
            ) : null}
          </section>
        </div>
      </main>
    </div>
  );
}
