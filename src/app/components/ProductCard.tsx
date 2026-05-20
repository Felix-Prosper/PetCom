// components/ProductCard.tsx
"use client";

import Link from "next/link";
import Icon from "./Icon";
import { useCart } from "@/app/contexts/CartContext";
import { useWishlist } from "@/app/contexts/WishlistContext";

type Product = {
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
};

type AccentKey = "amber" | "cyan" | "orange" | "blue";

type ProductCardProps = {
  product: Product;
  onAddToCart?: (item: any) => void;
  accent?: AccentKey;
};

const accents: Record<AccentKey, { chip: string; price: string; btn: string }> =
  {
    amber: {
      chip: "bg-amber-100 text-amber-800",
      price: "text-amber-700",
      btn: "bg-amber-600 hover:bg-amber-700",
    },
    cyan: {
      chip: "bg-cyan-100 text-cyan-800",
      price: "text-cyan-600",
      btn: "bg-cyan-600 hover:bg-cyan-700",
    },
    orange: {
      chip: "bg-orange-100 text-orange-800",
      price: "text-orange-600",
      btn: "bg-orange-600 hover:bg-orange-700",
    },
    blue: {
      chip: "bg-blue-100 text-blue-800",
      price: "text-blue-600",
      btn: "bg-blue-600 hover:bg-blue-700",
    },
  };

const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onAddToCart,
  accent = "amber",
}) => {
  const { addItem } = useCart();
  const add = onAddToCart ?? addItem;
  const { ids, toggle } = useWishlist();

  // normalize
  const id = String(product.id);
  const liked = ids.has(id);
  const productName = product.name ?? "ไม่มีชื่อสินค้า";
  const productPrice = Number(product.price ?? 0);
  const productImage =
    product.image ?? product.image_url ?? product.icon ?? "📦";
  const brandName =
    product.brand ??
    product.brand_name ??
    product.brands?.name ??
    "ไม่ระบุแบรนด์";
  const categoryName =
    product.category ??
    product.category_name ??
    product.categories?.name ??
    "ไม่ระบุหมวดหมู่";
  const rating = product.rating ?? 4;
  const reviews = typeof product.reviews === "number" ? product.reviews : 0;
  const hasOriginal =
    typeof product.originalPrice === "number" &&
    isFinite(product.originalPrice) &&
    product.originalPrice! > 0;

  const badge =
    product.badge ||
    (product.created_at &&
    new Date(product.created_at) >
      new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      ? "ใหม่"
      : "แนะนำ");

  const badgeColors: Record<string, string> = {
    "ขายดี #1": "bg-gradient-to-r from-red-500 to-red-600 text-white shadow-lg",
    แนะนำ: "bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg",
    ลดราคา: "bg-gradient-to-r from-green-500 to-green-600 text-white shadow-lg",
    ใหม่: "bg-gradient-to-r from-purple-500 to-purple-600 text-white shadow-lg",
  };

  const a = accents[accent] ?? accents.amber;

  return (
    <Link href={`/products/${id}`} className="group block h-full">
      <div className="h-full flex flex-col bg-white rounded-2xl border border-zinc-200 shadow-sm hover:shadow-md transition-all">
        <div className="relative aspect-[4/3] bg-gradient-to-br from-gray-50 via-gray-100 to-gray-200 overflow-hidden">
          {typeof productImage === "string" &&
          productImage.startsWith("http") ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={productImage}
              alt={productName}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.style.display = "none";
              }}
            />
          ) : (
            <span className="absolute inset-0 grid place-items-center text-6xl opacity-80">
              🛍️
            </span>
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

          <div className="absolute top-3 left-3 z-10">
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold backdrop-blur-sm ${
                badgeColors[badge] || badgeColors["แนะนำ"]
              }`}
            >
              {badge}
            </span>
          </div>

          {hasOriginal && (
            <div className="absolute top-3 right-12 z-10">
              <div className="bg-gradient-to-r from-red-500 to-red-600 text-white px-2.5 py-1 rounded-full text-[11px] font-bold shadow-lg backdrop-blur-sm">
                -
                {Math.round(
                  (1 - productPrice / (product.originalPrice as number)) * 100
                )}
                %
              </div>
            </div>
          )}

          {/* ปุ่มหัวใจ */}
          <button
            aria-label="toggle wishlist"
            aria-pressed={liked}
            title={liked ? "เอาออกจากรายการโปรด" : "เพิ่มในรายการโปรด"}
            className="absolute top-2 right-2 z-10 rounded-full bg-white/90 backdrop-blur px-2.5 py-2 shadow-sm hover:shadow transition"
            onClick={async (e) => {
              e.preventDefault();
              e.stopPropagation();
              await toggle(id, {
                id,
                name: productName,
                price: productPrice,
                image: productImage,
              });
            }}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-5 h-5"
              fill={liked ? "currentColor" : "none"}
              stroke="currentColor"
              style={{ color: liked ? "#ec4899" : "#9ca3af" }}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4.318 6.318a4.5 4.5 0 016.364 0L12 7.636l1.318-1.318a4.5 4.5 0 116.364 6.364L12 21l-7.682-7.682a4.5 4.5 0 010-6.364z"
              />
            </svg>
          </button>
        </div>

        <div className="p-5 flex-1 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span
              className={`text-xs font-medium ${a.chip} px-2 py-1 rounded-full`}
            >
              {brandName}
            </span>
            <span className="text-xs text-gray-500 bg-gray-50 px-2 py-1 rounded-full">
              {categoryName}
            </span>
          </div>

          <h4 className="text-[16px] font-semibold text-zinc-900 leading-snug line-clamp-2 min-h-[3.2rem]">
            {productName}
          </h4>

          <div className="flex items-center gap-2">
            <div className="flex">
              {[...Array(5)].map((_, i) => (
                <span key={i}>
                  <Icon
                    name="star"
                    className={`w-4 h-4 ${
                      i < rating ? "text-yellow-400" : "text-gray-200"
                    }`}
                  />
                </span>
              ))}
            </div>
            <span className="text-sm text-gray-500">({reviews} รีวิว)</span>
          </div>

          <div className="flex items-center justify-between mt-auto pt-1">
            <span className={`text-xl font-bold ${a.price}`}>
              ฿{productPrice.toLocaleString()}
            </span>

            <button
              className={`px-3 py-2 rounded-xl text-white text-sm font-bold transition-all shadow-sm ${a.btn}`}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                add({
                  id,
                  name: productName,
                  price: productPrice,
                  original_price: product.originalPrice,
                  image_url: productImage,
                  brand: brandName,
                  category: categoryName,
                  quantity: 1,
                  size: product.size || "ไม่ระบุ",
                  inStock: true,
                });
              }}
            >
              <Icon name="cart" className="w-4 h-4 inline-block mr-2" />
              เพิ่มลงตะกร้า
            </button>
          </div>
        </div>
      </div>
    </Link>
  );
};

export default ProductCard;
