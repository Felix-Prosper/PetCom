import { notFound } from "next/navigation";
import { headers } from "next/headers";
import ProductDetailPage from "../../components/ProductDetailPage";

type Raw = any;

function mapRawToProduct(raw: Raw) {
  const images = [raw?.image_url].filter(Boolean) as string[];
  const stock = Number(raw?.stock ?? raw?.stockCount ?? 0);
  return {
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
  };
}

async function getBaseURL() {
  // 1) ใช้ ENV เป็นหลัก (โปรดตั้งใน .env)
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;

  // 2) fallback: อ่านจาก request headers (ต้อง await)
  const h = await headers();
  const proto =
    h.get("x-forwarded-proto") ??
    (process.env.NODE_ENV === "development" ? "http" : "https");
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) throw new Error("Cannot resolve host for absolute URL");
  return `${proto}://${host}`;
}

export default async function Page({ params }: { params: { id: string } }) {
  const { id } = await params;

  const base = await getBaseURL();
  const res = await fetch(`${base}/api/products/${id}`, { cache: "no-store" });
  const json = await res.json().catch(() => ({} as any));
  if (!res.ok) notFound();

  const raw = json?.data ?? json;
  if (!raw || !raw.id) notFound();

  const initialProduct = mapRawToProduct(raw);
  return <ProductDetailPage productId={id} initialProduct={initialProduct} />;
}
