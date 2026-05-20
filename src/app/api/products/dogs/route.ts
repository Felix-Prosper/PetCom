// src/app/api/products/search/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs"; // ให้แน่ใจว่าไม่ใช่ edge

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! // ใช้ anon: ปลอดภัยผ่าน RLS
);

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const category = searchParams.get("category") || ""; // เช่น "อาหารสุนัข" / "อาหารปลา"
    const brand = searchParams.get("brand") || ""; // "Royal Canin"
    const q = searchParams.get("q") || ""; // คำค้นชื่อสินค้า/แบรนด์
    const minPrice = parseInt(searchParams.get("minPrice") || "0", 10);
    const maxPrice = parseInt(searchParams.get("maxPrice") || "100000000", 10);
    const page = Math.max(parseInt(searchParams.get("page") || "1", 10), 1);
    const limit = Math.min(parseInt(searchParams.get("limit") || "24", 10), 48);
    const sort = searchParams.get("sort") || "recent"; // "recent" | "price_asc" | "price_desc"

    const from = (page - 1) * limit;
    const to = from + limit - 1;

    // เลือกฟิลด์เท่าที่ต้องใช้เพื่อลด payload
    let qsb = supabase
      .from("products_with_categories")
      .select("id,name,price,image_url,brand_name,category_name,created_at", {
        count: "exact",
      })
      .gte("price", minPrice)
      .lte("price", maxPrice)
      .range(from, to);

    if (category) qsb = qsb.eq("category_name", category);
    if (brand) qsb = qsb.ilike("brand_name", `%${brand}%`);
    if (q) qsb = qsb.or(`name.ilike.%${q}%,brand_name.ilike.%${q}%`);

    // sort
    if (sort === "price_asc") qsb = qsb.order("price", { ascending: true });
    if (sort === "price_desc") qsb = qsb.order("price", { ascending: false });
    if (sort === "recent") qsb = qsb.order("created_at", { ascending: false });

    const { data, error, count } = await qsb;
    if (error) throw error;

    const items = (data ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      brand: p.brand_name,
      category: p.category_name,
      price: p.price,
      image: p.image_url,
    }));

    return NextResponse.json(
      { items, total: count ?? items.length, page, pageSize: limit },
      {
        headers: {
          // CDN cache + SWR: ตอบไวและสดพอ
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (e: any) {
    console.error("[/api/products/search] ERROR:", e?.message, e);
    return NextResponse.json(
      { error: e?.message ?? "Server error" },
      { status: 500 }
    );
  }
}
