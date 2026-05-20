// src/app/api/search/route.ts
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { expandQuery } from "@/lib/synonyms";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({} as any));

    const q = String(body?.q ?? "").trim();
    const rawK = Number(body?.k ?? 60);
    const k = Number.isFinite(rawK) ? Math.max(1, Math.min(100, rawK)) : 60;

    // ฟิลเตอร์เพิ่มเติม
    const slug = String(body?.slug ?? body?.category ?? "").trim(); // 'dogs'|'cats'|'fish'|'birds'|'hamsters'
    const minPrice = Number.isFinite(Number(body?.minPrice))
      ? Number(body?.minPrice)
      : 0;
    const maxPrice = Number.isFinite(Number(body?.maxPrice))
      ? Number(body?.maxPrice)
      : 1_000_000;
    const page = Math.max(Number(body?.page ?? 1), 1);
    const limit = Math.min(Number(body?.limit ?? 24), 48);
    const sort: "recent" | "price_asc" | "price_desc" =
      (body?.sort as any) || "recent";

    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const supabase = await createSupabaseServerClient();

    // 1) ถ้ามี q และ RPC ค้นเวกเตอร์มีอยู่ ให้ลองก่อน
    if (q) {
      const rpc = await supabase.rpc("search_products", { q, k });
      if (!rpc.error && Array.isArray(rpc.data)) {
        return NextResponse.json({
          results: rpc.data,
          total: rpc.data.length,
          page: 1,
          pageSize: rpc.data.length,
          source: "rpc",
        });
      }
    }

    // 2) เตรียมคำค้น fallback แบบ ILIKE
    const terms = q ? expandQuery(q) : [];
    const orParts: string[] = [];
    for (const t0 of terms) {
      const t = String(t0 || "").replace(/%/g, "");
      if (!t) continue;
      orParts.push(`name.ilike.%${t}%`);
      orParts.push(`description.ilike.%${t}%`);
    }

    // 3) หา category_id จาก slug ก่อน (กัน embed งง/ความสัมพันธ์ซ้ำ)
    let categoryId: string | null = null;
    if (slug) {
      const { data: cat } = await supabase
        .from("categories")
        .select("id")
        .eq("slug", slug)
        .single();
      categoryId = cat?.id ?? null;
    }

    // 4) ดึง products โดยกรองด้วย category_id ตรง ๆ
    //    แล้วค่อยดึงชื่อแบรนด์/หมวดแบบ subselect (ไม่ใช้ !inner)
    let query = supabase
      .from("products")
      .select(
        `
        id, name, description, price, image_url, stock, created_at, brand_id, category_id,
        brand_name:brand_id ( name ),
        category_info:category_id ( name, slug )
      `,
        { count: "exact" }
      )
      .gte("price", minPrice)
      .lte("price", maxPrice)
      .range(from, to);

    if (categoryId) query = query.eq("category_id", categoryId);
    if (orParts.length > 0) query = query.or(orParts.join(","));

    if (sort === "price_asc") query = query.order("price", { ascending: true });
    else if (sort === "price_desc")
      query = query.order("price", { ascending: false });
    else query = query.order("created_at", { ascending: false });

    const { data, error, count } = await query;
    if (error) {
      return NextResponse.json(
        { error: "supabase_error", message: error.message },
        { status: 500 }
      );
    }

    const items =
      (data || []).map((p: any) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        price: p.price,
        image_url: p.image_url,
        stock: p.stock,
        created_at: p.created_at,
        brand_name: p.brand_name?.name ?? null,
        category_name: p.category_info?.name ?? null,
        category_slug: p.category_info?.slug ?? null,
      })) ?? [];

    return NextResponse.json({
      results: items,
      total: count ?? 0,
      page,
      pageSize: limit,
      source: "fallback",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "search_failed", message: err?.message ?? "unknown" },
      { status: 500 }
    );
  }
}
