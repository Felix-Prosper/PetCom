// app/api/search/products/route.ts
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase"; // <- ปรับ path ตามโปรเจกต์คุณ

type SearchBody = {
  q?: string;
  limit?: number;
};

function toKeywords(q: string): string[] {
  return (q || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6);
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as SearchBody;
    const q = (body.q || "").trim();
    const limit = Math.min(Math.max(body.limit ?? 8, 1), 24);

    if (!q) {
      return NextResponse.json({ products: [] });
    }

    // แตกเป็น keywords
    const kws = toKeywords(q);

    // map คำไทยยอดฮิต -> category/subcategory hint
    const hints = new Set<string>();
    for (const k of kws) {
      if (["หมา", "สุนัข", "dog", "dogs"].includes(k)) hints.add("สุนัข");
      if (["แมว", "cat", "cats"].includes(k)) hints.add("แมว");
      if (["นก", "bird", "birds"].includes(k)) hints.add("นก");
      if (["ปลา", "fish"].includes(k)) hints.add("ปลา");
      if (["แฮมเตอร์", "แฮมส์เตอร์", "hamster", "hamsters"].includes(k))
        hints.add("แฮมเตอร์");
      if (["อาหาร", "ฟีด", "feed", "food"].includes(k)) hints.add("อาหาร");
      if (["ขนม", "snack", "treats"].includes(k)) hints.add("ขนม");
      if (["ทราย", "ทรายแมว", "litter"].includes(k)) hints.add("ทราย");
    }

    // เตรียม ilike หลายคีย์เวิร์ด
    const ors: string[] = [];
    for (const kw of new Set([...kws, ...hints])) {
      const like = `%${kw}%`;
      ors.push(`name.ilike.${like}`);
      ors.push(`description.ilike.${like}`);
      ors.push(`categories.name.ilike.${like}`);
      ors.push(`brands.name.ilike.${like}`);
      ors.push(`subcategory.ilike.${like}`);
    }

    // ดึงสินค้า + แบรนด์/หมวด เพื่อให้ ProductCard ใช้ได้เลย
    const query = supabase
      .from("products")
      .select(
        `
        id,
        name,
        description,
        price,
        image_url,
        original_price,
        created_at,
        subcategory,
        brands:brand_id(name),
        categories:category_id(name)
      `
      )
      .limit(limit);

    if (ors.length > 0) {
      query.or(ors.join(","));
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // ปรับรูปร่าง fields ให้ตรง ProductCard (optional)
    const products =
      (data || []).map((p: any) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        price: Number(p.price ?? 0),
        originalPrice: p.original_price ?? null,
        image_url: p.image_url,
        created_at: p.created_at,
        subcategory: p.subcategory,
        brands: p.brands,
        categories: p.categories,
        reviews: 0,
        rating: 4,
      })) ?? [];

    return NextResponse.json({ products });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "search error" },
      { status: 500 }
    );
  }
}
