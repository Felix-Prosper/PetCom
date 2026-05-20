// src/app/api/products/search/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  { auth: { persistSession: false } }
);

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const slug = (
      searchParams.get("slug") ||
      searchParams.get("category") ||
      ""
    ).trim(); // 'birds'|'dogs'|...
    const brand = (searchParams.get("brand") || "").trim();
    const q = (searchParams.get("q") || "").trim();
    const minPrice = Number(searchParams.get("minPrice") ?? 0);
    const maxPrice = Number(searchParams.get("maxPrice") ?? 1_000_000);
    const page = Math.max(Number(searchParams.get("page") ?? 1), 1);
    const limit = Math.min(Number(searchParams.get("limit") ?? 24), 48);
    const sort = (searchParams.get("sort") || "recent") as
      | "recent"
      | "price_asc"
      | "price_desc";

    const from = (page - 1) * limit;
    const to = from + limit - 1;

    // 🔑 แปลง slug -> category_id ก่อน แล้วกรองด้วย category_id โดยตรง
    let categoryId: string | null = null;
    if (slug) {
      const { data: cat, error: catErr } = await supabase
        .from("categories")
        .select("id")
        .eq("slug", slug)
        .single();
      if (!catErr) categoryId = cat?.id ?? null;
    }

    let qsb = supabase
      .from("products")
      .select(
        `
  id, name, price, image_url, stock, created_at, brand_id, category_id, subcategory,
  brand:brand_id ( name ),
  category:category_id ( name, slug )
  `,
        { count: "exact" }
      )
      .gte("price", minPrice)
      .lte("price", maxPrice)
      .range(from, to);

    if (categoryId) qsb = qsb.eq("category_id", categoryId);
    if (brand) qsb = qsb.ilike("brand.name", `%${brand}%`);
    if (q) qsb = qsb.or(`name.ilike.%${q}%,description.ilike.%${q}%`);

    if (sort === "price_asc") qsb = qsb.order("price", { ascending: true });
    else if (sort === "price_desc")
      qsb = qsb.order("price", { ascending: false });
    else qsb = qsb.order("created_at", { ascending: false });

    const { data, error, count } = await qsb;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const items = (data || []).map((p: any) => ({
      id: p.id,
      name: p.name,
      price: p.price,
      image_url: p.image_url,
      stock: p.stock,
      created_at: p.created_at,
      brand_name: p.brand?.name ?? null,
      category_name: p.category?.name ?? null,
      category_slug: p.category?.slug ?? null,
      subcategory: p.subcategory ?? null, // ← เพิ่มบรรทัดนี้
    }));

    return NextResponse.json(
      { items, total: count ?? 0, page, pageSize: limit },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message ?? "Server error" },
      { status: 500 }
    );
  }
}
