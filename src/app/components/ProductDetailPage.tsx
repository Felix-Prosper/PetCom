"use client";

import { useEffect, useMemo, useState } from "react";
import { useCart } from "@/app/contexts/CartContext";
import { useCompare } from "@/app/contexts/CompareContext";

interface Product {
  id: string;
  name: string;
  description: string | null;
  price: number;
  originalPrice?: number | null;
  image_url: string | null;
  images: string[];
  inStock: boolean;
  stockCount: number;
  rating: number;
  reviewCount: number;
  brand: string;
  subcategory: string;
  category: string;
  features: string[];
  longDescription: string;
  specifications: Record<string, string>;
}

interface ProductDetailPageProps {
  productId: string;
  initialProduct?: Product | null;
}

// ---- Minimal theme tokens (เฉพาะไฟล์นี้)
const BG = "bg-zinc-50";
const PANEL = "bg-white border border-zinc-200";
const TEXT_MAIN = "text-zinc-900";
const TEXT_MUTED = "text-zinc-500";
const CARD = `rounded-xl ${PANEL} shadow-sm`;
const BTN_BASE =
  "inline-flex items-center justify-center rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
const BTN_GHOST = `${BTN_BASE} border border-zinc-300 text-zinc-700 hover:bg-zinc-100`;
const BTN_PRIMARY = `${BTN_BASE} text-white bg-amber-600 hover:bg-amber-700`;
const CHIP = "px-3 py-1.5 rounded-full border border-zinc-300 text-zinc-600";
const DOT_AMBER = "inline-block h-1.5 w-1.5 rounded-full bg-amber-500";
// ADD: helper จำกัดค่าให้อยู่ในช่วง [min, max]
const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));

export default function ProductDetailPage({
  productId,
  initialProduct,
}: ProductDetailPageProps) {
  const { addItem } = useCart();
  const {
    add: addToCompare,
    ids: compareIds,
    remove: removeFromCompare,
  } = useCompare();

  // ใช้ข้อมูลจากเซิร์ฟเวอร์ก่อน ถ้ามีก็ไม่ต้องโหลดซ้ำ
  const [product, setProduct] = useState<Product | null>(
    initialProduct ?? null
  );
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [cartMessage, setCartMessage] = useState("");
  const [loading, setLoading] = useState(!initialProduct);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialProduct) return; // server-first: มีของแล้ว ข้ามการ fetch
    const ac = new AbortController();
    (async () => {
      try {
        setLoading(true);
        setErrMsg(null);

        const res = await fetch(`/api/products/${productId}`, {
          cache: "no-store",
          signal: ac.signal,
        });
        const json = await res.json().catch(() => ({} as any));
        if (!res.ok) throw new Error(json?.error || "Product not found");

        const raw = json?.data ?? json;
        if (!raw || !raw.id) throw new Error("ไม่พบสินค้า");

        const images = [raw.image_url].filter(Boolean) as string[];
        const stock = Number(raw.stock ?? raw.stockCount ?? 0);

        setProduct({
          id: String(raw.id),
          name: raw.name ?? "",
          description: raw.description ?? "",
          price: Number(raw.price ?? 0),
          originalPrice: raw.original_price ?? raw.originalPrice ?? null,
          image_url: raw.image_url ?? null,
          images: images.length ? images : ["/placeholder.jpg"],
          inStock: raw.inStock ?? stock > 0,
          stockCount: stock > 0 ? stock : 1,
          rating: Number(raw.rating ?? 0),
          reviewCount: Number(raw.reviewCount ?? 0),
          brand: raw.brands?.name ?? raw.brand ?? "",
          subcategory: raw.subcategory ?? "",
          category: raw.categories?.name ?? raw.category ?? "",
          features: Array.isArray(raw.features) ? raw.features : [],
          longDescription: raw.longDescription ?? "",
          specifications:
            typeof raw.specifications === "object" && raw.specifications
              ? raw.specifications
              : {},
        });
        setSelectedImage(0);
      } catch (e: any) {
        if (e?.name !== "AbortError") {
          console.error("🚨 Failed to load product:", e);
          setErrMsg(e?.message || "ไม่พบสินค้า");
          setProduct(null);
        }
      } finally {
        setLoading(false);
      }
    })();
    return () => ac.abort();
  }, [productId, initialProduct]);

  const safeImages = useMemo(
    () => (product?.images || []).filter(Boolean),
    [product?.images]
  );

  const discountPercentage = product?.originalPrice
    ? Math.max(0, Math.round((1 - product.price / product.originalPrice) * 100))
    : 0;
  // ADD: จำกัดจำนวนสูงสุดต่อครั้ง = min(10, stockCount) อย่างน้อย 1
  const maxQty = useMemo(
    () => Math.max(1, Math.min(10, product?.stockCount ?? 1)),
    [product?.stockCount]
  );

  const handleAddToCart = async () => {
    if (!product) return;
    try {
      // เรียก addItem ครั้งเดียว ส่ง quantity ที่เลือกไปด้วย
      await addItem({
        id: product.id,
        name: product.name,
        price: product.price,
        originalPrice: product.originalPrice ?? undefined,
        image_url: product.image_url ?? undefined,
        brand: product.brand,
        category: product.category,
        quantity: quantity,
        size: "ไม่ระบุ",
        inStock: product.inStock,
      });
      setCartMessage(`เพิ่ม ${product.name} x${quantity} ลงตะกร้าแล้ว`);
    } catch (e) {
      console.error("เพิ่มลงตะกร้าไม่สำเร็จ:", e);
      setCartMessage("เพิ่มลงตะกร้าไม่สำเร็จ");
    } finally {
      setTimeout(() => setCartMessage(""), 3000);
    }
  };

  function toggleCompare() {
    if (!product) return;
    if (compareIds.includes(product.id)) removeFromCompare(product.id);
    else addToCompare(product.id);
  }

  if (loading) {
    return (
      <div className={`min-h-screen ${BG} flex items-center justify-center`}>
        <div className="bg-white px-6 py-4 rounded-lg border border-zinc-200 shadow-sm flex items-center gap-3">
          <div className="animate-spin rounded-full h-6 w-6 border-2 border-zinc-300 border-t-amber-500"></div>
          <span className="text-zinc-700">กำลังโหลดสินค้า...</span>
        </div>
      </div>
    );
  }

  if (errMsg || !product) {
    return (
      <div className={`min-h-screen ${BG} flex items-center justify-center`}>
        <div className="text-center">
          <div className="text-5xl mb-3">⚠️</div>
          <h2 className="text-2xl font-semibold mb-1">ไม่พบสินค้า</h2>
          <p className={`${TEXT_MUTED}`}>
            {errMsg || "สินค้าที่คุณค้นหาไม่มีในระบบ"}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${BG}`}>
      {/* Header เรียบ */}
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur border-b border-zinc-200">
        <div className="container mx-auto px-4 h-14 flex items-center justify-between">
          <nav className="text-sm text-zinc-600">
            <span>หน้าหลัก</span>
            <span className="mx-2">›</span>
            <span>{product.category || "สินค้า"}</span>
            <span className="mx-2">›</span>
            <span className="text-zinc-900">{product.name}</span>
          </nav>
          <a
            href="/cart"
            className={`${BTN_GHOST} px-3 py-1.5`}
            aria-label="ตะกร้า"
          >
            ตะกร้า
          </a>
        </div>
      </header>

      <main className="w-full max-w-4xl mx-auto p-4 pt-16 md:pt-20">
        <div className="grid lg:grid-cols-12 gap-8 max-w-7xl mx-auto">
          {/* รูปสินค้า */}
          <section className="lg:col-span-5 space-y-4">
            <div className={`${CARD} overflow-hidden`}>
              <div className="aspect-square relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={safeImages[selectedImage] || "/placeholder.jpg"}
                  alt={product.name}
                  className="w-full h-full object-contain"
                />
                {product.originalPrice && (
                  <div className="absolute top-3 right-3 px-2 py-1 rounded-full text-xs text-amber-700 bg-amber-50 border border-amber-600/20">
                    -{discountPercentage}%
                  </div>
                )}
              </div>
            </div>

            {safeImages.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {safeImages.map((img, index) => (
                  <button
                    key={index}
                    onClick={() => setSelectedImage(index)}
                    className={`flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border transition-all ${
                      selectedImage === index
                        ? "border-amber-600"
                        : "border-zinc-200 hover:border-zinc-300"
                    }`}
                    aria-label={`ภาพที่ ${index + 1}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img}
                      alt={`${product.name} ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* รายละเอียด + ซื้อ */}
          <section className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                {product.brand && (
                  <span className={`${CHIP}`}>{product.brand}</span>
                )}
                {product.category && (
                  <span className={`${CHIP}`}>{product.category}</span>
                )}
              </div>

              <h1 className={`text-2xl font-semibold ${TEXT_MAIN}`}>
                {product.name}
              </h1>

              <p className={`text-base ${TEXT_MUTED}`}>
                {product.description || "—"}
              </p>
            </div>

            {/* ราคา/สต็อก + ซื้อ */}
            <div className={`${CARD} p-5 space-y-4`}>
              <div className="flex items-baseline gap-3">
                <span className={`text-3xl font-semibold ${TEXT_MAIN}`}>
                  ฿{product.price.toLocaleString()}
                </span>
                {!!product.originalPrice && (
                  <span className="text-lg line-through text-zinc-400">
                    ฿{Number(product.originalPrice).toLocaleString()}
                  </span>
                )}
                {!!product.originalPrice && (
                  <span className="text-xs text-amber-700 bg-amber-50 border border-amber-600/20 px-2 py-0.5 rounded-full">
                    ประหยัด ฿
                    {(
                      Number(product.originalPrice) - Number(product.price)
                    ).toLocaleString()}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                <span className={`${DOT_AMBER}`} />
                {product.inStock ? (
                  <span className="text-green-700">
                    มีสินค้า {product.stockCount} ชิ้น
                  </span>
                ) : (
                  <span className="text-red-600">สินค้าหมด</span>
                )}
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-4">
                  <label className="text-sm font-medium text-zinc-800">
                    จำนวน
                  </label>

                  {/* Stepper มินิมอล */}
                  <div className="inline-flex items-center gap-2 border border-zinc-300 rounded-lg px-2 py-1">
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((q) => clamp(q - 1, 1, maxQty))
                      }
                      className="px-2 py-1 text-zinc-700 hover:bg-zinc-100 rounded-md"
                      aria-label="ลดจำนวน"
                    >
                      −
                    </button>

                    <input
                      type="number"
                      min={1}
                      max={maxQty}
                      value={quantity}
                      onChange={(e) => {
                        const v = parseInt(e.target.value || "1", 10);
                        setQuantity(clamp(isNaN(v) ? 1 : v, 1, maxQty));
                      }}
                      className="w-14 text-center bg-transparent outline-none"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((q) => clamp(q + 1, 1, maxQty))
                      }
                      className="px-2 py-1 text-zinc-700 hover:bg-zinc-100 rounded-md"
                      aria-label="เพิ่มจำนวน"
                    >
                      +
                    </button>
                  </div>

                  <span className="text-sm text-zinc-500">
                    สูงสุด {maxQty} ชิ้น / มีจริง {product.stockCount} ชิ้น
                  </span>
                </div>

                {/* Quick chips: แตะครั้งเดียว */}
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 5]
                    .filter((n) => n <= maxQty)
                    .map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setQuantity(n)}
                        className={`px-3 py-1.5 rounded-full border transition-colors ${
                          quantity === n
                            ? "border-zinc-300 bg-zinc-100 text-zinc-900"
                            : "border-zinc-300 text-zinc-600 hover:border-zinc-400"
                        }`}
                        aria-label={`เลือก ${n} ชิ้น`}
                      >
                        {n}
                      </button>
                    ))}
                </div>

                {/* ปุ่มเดิม: ไม่ต้องแก้อะไร ย้ายมาต่อท้ายกลุ่มจำนวน */}
                <button
                  onClick={handleAddToCart}
                  disabled={!product.inStock}
                  className={`${BTN_PRIMARY} px-5 py-2`}
                >
                  เพิ่มลงตะกร้า
                </button>
              </div>

              {cartMessage && (
                <div className="px-4 py-3 rounded-lg border border-green-200 bg-green-50 text-green-700">
                  {cartMessage}
                </div>
              )}

              <button
                onClick={toggleCompare}
                className={`px-4 py-2 rounded-lg font-medium border transition-colors ${
                  compareIds.includes(product.id)
                    ? "bg-zinc-900 text-white border-zinc-900"
                    : "bg-white text-zinc-800 border-zinc-300 hover:bg-zinc-100"
                }`}
                title="เพิ่ม/ลบจากรายการเปรียบเทียบ"
              >
                {compareIds.includes(product.id)
                  ? "✓ เปรียบเทียบแล้ว"
                  : "เปรียบเทียบ"}
              </button>
            </div>

            {/* คุณสมบัติเด่น */}
            {product.features.length > 0 && (
              <div className={`${CARD} p-5`}>
                <h3 className="text-lg font-semibold text-zinc-900 mb-3">
                  คุณสมบัติเด่น
                </h3>
                <ul className="space-y-2">
                  {product.features.map((feature, i) => (
                    <li key={i} className="flex items-start gap-3">
                      <span className={`${DOT_AMBER} mt-2`} />
                      <span className={`${TEXT_MAIN}`}>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>

        {/* รายละเอียด + โภชนาการ */}
        <div className="mt-12 space-y-8 max-w-7xl mx-auto">
          {product.longDescription && (
            <section className={`${CARD} p-6`}>
              <h2 className="text-lg font-semibold text-zinc-900 mb-3">
                รายละเอียดสินค้า
              </h2>
              <div
                className={`${TEXT_MUTED} leading-relaxed whitespace-pre-line`}
              >
                {product.longDescription}
              </div>
            </section>
          )}

          {Object.keys(product.specifications).length > 0 && (
            <section className={`${CARD} p-6`}>
              <h2 className="text-lg font-semibold text-zinc-900 mb-4">
                ข้อมูลโภชนาการ
              </h2>
              <div className="grid md:grid-cols-2 gap-3">
                {Object.entries(product.specifications).map(([key, val]) => (
                  <div
                    key={key}
                    className="flex justify-between items-center p-3 bg-zinc-50 rounded-lg border border-zinc-200"
                  >
                    <span className="font-medium text-zinc-800">{key}</span>
                    <span className={`${TEXT_MUTED}`}>{val}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      {/* แถบเปรียบเทียบ (fixed) */}
      {compareIds.length > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[95%] md:w-[720px] bg-white border border-zinc-200 shadow-sm rounded-xl px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="text-sm text-zinc-700">
              เลือกไว้เพื่อเปรียบเทียบ: <b>{compareIds.length}</b> รายการ
            </div>
            <a
              href={`/support-chat?compare=${encodeURIComponent(
                compareIds.join(",")
              )}`}
              className={`${BTN_GHOST} px-3 py-1.5`}
            >
              เปิดแชทเพื่อสร้างตาราง AI
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
