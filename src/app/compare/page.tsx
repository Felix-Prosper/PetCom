"use client";
import { useSearchParams, useRouter } from "next/navigation";
import useSWR from "swr";
import Link from "next/link";
import { useState } from "react";

// ฟังก์ชัน fetch ข้อมูล
const fetcher = (u: string) =>
  fetch(u).then((r) => {
    if (!r.ok) {
      throw new Error(`HTTP ${r.status}: ${r.statusText}`);
    }
    return r.json();
  });

export default function ProductComparisonPage() {
  const router = useRouter();
  const sp = useSearchParams();
  const idsParam = sp.get("ids") || ""; // ?ids=id1,id2,id3 (UUID จาก products.id)

  // ใช้ conditional fetching เพื่อหลีกเลี่ยง error เมื่อไม่มี ids
  const {
    data: compareData,
    error: compareError,
    isLoading: compareLoading,
  } = useSWR(
    idsParam ? `/api/compare?ids=${encodeURIComponent(idsParam)}` : null,
    fetcher,
    {
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    }
  );

  const { data: quick, error: quickError } = useSWR(
    `/api/compare/quicklist`,
    fetcher,
    {
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    }
  );

  // TODO: ใช้ authentication system จริงแทน hardcode
  // import { useUser } from '@/hooks/useUser';
  // const { user } = useUser();
  // const userId = user?.id;
  const userId = null; // ปิดการใช้งาน pets API ชั่วคราวจนกว่าจะมี user จริง

  const { data: pets, error: petsError } = useSWR(
    userId ? `/api/pets?user_id=${userId}` : null,
    fetcher,
    {
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    }
  );

  const [highlightDifferences, setHighlightDifferences] = useState(true);
  const [showAllSpecs, setShowAllSpecs] = useState(false);
  const [showPlatformPrices, setShowPlatformPrices] = useState(false);

  // ฟิลเตอร์สินค้าที่เหมาะสมกับสัตว์เลี้ยง (ปิดใช้งานชั่วคราว)
  const { data: recommendedProducts } = useSWR(
    pets && pets.length > 0 && pets[0]?.species
      ? `/api/recommendations?pet_type=${pets[0].species}&pet_breed=${pets[0].breed}`
      : null,
    fetcher,
    {
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    }
  );

  // ใช้ข้อมูลจาก compare API แทน
  const items = compareData?.products ?? compareData?.items ?? [];
  const compareProducts = items.map((item: any) => {
    const product = item.product || item;
    return {
      id: product.id,
      name: product.name,
      brand: product.brand,
      price: product.price,
      currency: product.currency || "THB",
      image: product.image_url || product.image,
      inStock: product.in_stock ?? true,
      stockCount: product.stock || 0,
      rating: product.rating ?? 0,
      reviewCount: product.review_count ?? product.reviewCount ?? 0,
      specifications: product.specifications || product.spec || {},
      external: item.external || product.external_prices || [],
    };
  });

  const setIds = (ids: string[]) => {
    if (ids.length === 0) {
      router.replace("/compare");
    } else {
      router.replace(`/compare?ids=${ids.join(",")}`);
    }
  };

  const addId = (id: string) => {
    const ids = idsParam ? idsParam.split(",").filter(Boolean) : [];
    if (ids.includes(id)) return;
    if (ids.length >= 3) {
      alert("เปรียบเทียบได้สูงสุด 3 รายการ");
      return;
    }
    setIds([...ids, id]);
  };

  const removeId = (id: string) => {
    const ids = (idsParam ? idsParam.split(",").filter(Boolean) : []).filter(
      (x) => x !== id
    );
    setIds(ids);
  };

  const getComparisonValue = (spec: string, values: any[]) => {
    if (!values || values.length < 2) return null;
    const isNum = ["โปรตีน", "ไขมัน", "เส้นใย", "ความชื้น", "แคลอรี"].some(
      (s) => spec.includes(s)
    );
    if (!isNum) return values.map(() => 0);
    const nums = values.map(
      (v) => parseFloat(String(v ?? "").replace(/[^\d.]/g, "")) || 0
    );
    const max = Math.max(...nums),
      min = Math.min(...nums);
    return nums.map((n) =>
      n === max && max !== min ? 1 : n === min && max !== min ? -1 : 0
    );
  };

  const mainSpecs = [
    { key: "น้ำหนักบรรจุ", label: "น้ำหนัก", icon: "⚖️" },
    { key: "เหมาะสำหรับ", label: "เหมาะสำหรับ", icon: "🎯" },
    { key: "รสชาติ", label: "รสชาติ", icon: "🍖" },
    { key: "โปรตีน", label: "โปรตีน", icon: "💪" },
    { key: "ไขมัน", label: "ไขมัน", icon: "🥑" },
    { key: "แคลอรี", label: "แคลอรี่", icon: "🔥" },
  ];
  const allSpecs = [
    ...mainSpecs,
    { key: "ความชื้น", label: "ความชื้น", icon: "💧" },
    { key: "เส้นใย", label: "เส้นใย", icon: "🌾" },
    { key: "ประเทศผลิต", label: "ประเทศผลิต", icon: "🌍" },
    { key: "วันหมดอายุ", label: "วันหมดอายุ", icon: "📅" },
  ];
  const specsToShow = showAllSpecs ? allSpecs : mainSpecs;

  // Error States
  if (compareError) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-red-50">
        <div className="flex items-center justify-center min-h-screen">
          <div className="bg-white rounded-2xl shadow-xl p-8 text-center max-w-md mx-auto">
            <div className="text-6xl mb-4">⚠️</div>
            <h2 className="text-2xl font-bold text-red-600 mb-4">
              เกิดข้อผิดพลาด
            </h2>
            <p className="text-gray-600 mb-6">
              ไม่สามารถโหลดข้อมูลเปรียบเทียบได้
              <br />
              <small className="text-sm text-gray-500">
                {compareError.message || "กรุณาลองใหม่อีกครั้ง"}
              </small>
            </p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => window.location.reload()}
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-medium"
              >
                ลองใหม่
              </button>
              <Link
                href="/compare"
                className="bg-gray-600 hover:bg-gray-700 text-white px-6 py-2 rounded-lg font-medium"
              >
                เริ่มใหม่
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Loading State
  if (compareLoading && idsParam) {
    return (
           <div className="fixed inset-0 bg-white/80 backdrop-blur-sm z-50 flex items-center justify-center">
      <div className="text-center">
        <div className="relative w-16 h-16 mx-auto mb-4">
          <div className="absolute inset-0 border-4 border-blue-100 rounded-full"></div>
          <div className="absolute inset-0 border-4 border-transparent border-t-blue-600 rounded-full animate-spin"></div>
          <div className="absolute inset-2 bg-blue-100 rounded-full animate-pulse"></div>
        </div>

        <p className="text-gray-700 font-medium text-lg">กำลังโหลดหน้า</p>

        <div className="flex items-center justify-center gap-1 mt-2">
          <span className="w-2 h-2 bg-blue-600 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
          <span className="w-2 h-2 bg-blue-600 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
          <span className="w-2 h-2 bg-blue-600 rounded-full animate-bounce"></span>
        </div>
      </div>
    </div>
    );
  }

  // หน้าว่าง + Quick Add (จาก DB จริง)
  if (!idsParam) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50">
        <header className="bg-white shadow-lg border-b">
          <div className="max-w-7xl mx-auto px-6 py-6">
            <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              เปรียบเทียบสินค้า
            </h1>
            <p className="text-gray-600">เลือกสินค้าสูงสุด 3 รายการ</p>
          </div>
        </header>

        <div className="max-w-7xl mx-auto px-6 py-10">
          {quickError ? (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center">
              <div className="text-4xl mb-4">⚠️</div>
              <h3 className="text-lg font-semibold text-red-800 mb-2">
                ไม่สามารถโหลดรายการสินค้าได้
              </h3>
              <p className="text-red-600 mb-4">กรุณาลองใหม่อีกครั้ง</p>
              <button
                onClick={() => window.location.reload()}
                className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700"
              >
                ลองใหม่
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow border p-6">
              <h3 className="text-xl font-bold mb-4">
                เลือกสินค้าเพื่อเปรียบเทียบ
              </h3>
              {!quick ? (
                <div className="text-center py-8">
                  <div className="animate-pulse">
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                      {[...Array(6)].map((_, i) => (
                        <div key={i} className="p-4 border rounded-xl">
                          <div className="w-16 h-16 bg-gray-200 rounded mx-auto mb-2"></div>
                          <div className="h-4 bg-gray-200 rounded mb-1"></div>
                          <div className="h-3 bg-gray-200 rounded mb-1"></div>
                          <div className="h-4 bg-gray-200 rounded"></div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                  {(quick?.items ?? quick ?? []).map((p: any) => (
                    <button
                      key={p.id}
                      onClick={() => addId(p.id)}
                      className="p-4 border-2 border-dashed rounded-xl hover:border-blue-400 hover:bg-blue-50 transition-colors"
                    >
                      <div className="text-center">
                        {p.image || p.image_url ? (
                          <img
                            src={p.image || p.image_url}
                            alt={p.name}
                            className="w-16 h-16 object-cover mx-auto mb-2 rounded"
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display =
                                "none";
                              (
                                e.target as HTMLImageElement
                              ).nextElementSibling!.classList.remove("hidden");
                            }}
                          />
                        ) : null}
                        <div className="text-4xl mb-2 hidden">📦</div>
                        <div className="text-sm font-medium">
                          {p.brand ?? "-"}
                        </div>
                        <div className="text-xs text-gray-600 mb-1 truncate">
                          {p.name}
                        </div>
                        <div className="text-sm font-bold text-blue-600">
                          ฿{Number(p.price ?? 0).toLocaleString()}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
}
