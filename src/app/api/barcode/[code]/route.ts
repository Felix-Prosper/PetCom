import { NextResponse } from "next/server";

export const runtime = "nodejs";

function normalize(
  code: string,
  data: any,
  source: "openfoodfacts" | "openpetfoodfacts"
) {
  const p = data?.product ?? {};
  return {
    gtin: code,
    name: p.product_name || p.brands || "Unknown",
    brand: p.brands || null,
    categories: p.categories || null,
    image_url: p.image_front_url || p.image_url || null,
    ingredients_text: p.ingredients_text || null,
    nutrition: {
      energy_kcal: p.nutriments?.["energy-kcal_100g"] ?? null,
      protein_g: p.nutriments?.protein_100g ?? null,
      fat_g: p.nutriments?.fat_100g ?? null,
      carbs_g: p.nutriments?.carbohydrates_100g ?? null,
      fiber_g: p.nutriments?.fiber_100g ?? null,
      sodium_g: p.nutriments?.sodium_100g ?? null,
    },
    raw: data,
    source,
  };
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ code: string }> }
) {
  // ✅ Next.js 15: ต้อง await params
  const { code: rawCode } = await ctx.params;

  // ✅ เอาเฉพาะตัวเลข (กันเคส "5000...(EAN-13)" จากตัวถอดรหัส)
  const code = String(rawCode || "").replace(/\D/g, "");
  if (!code || code.length < 8) {
    return NextResponse.json(
      { found: false, reason: "invalid barcode", raw: rawCode },
      { status: 400 }
    );
  }

  // ลอง 2 แหล่งตามลำดับ: OFF → OPFF
  const endpoints = [
    {
      url: `https://world.openfoodfacts.org/api/v0/product/${code}.json`,
      src: "openfoodfacts" as const,
    },
    {
      url: `https://world.openpetfoodfacts.org/api/v0/product/${code}.json`,
      src: "openpetfoodfacts" as const,
    },
  ];

  for (const ep of endpoints) {
    try {
      const json = await fetch(ep.url, { cache: "no-store" }).then((r) =>
        r.json()
      );
      if (json?.status === 1) {
        return NextResponse.json({
          found: true,
          product: normalize(code, json, ep.src),
        });
      }
    } catch (e) {
      // เงียบไว้แล้วลองตัวถัดไป
    }
  }

  // ถ้าไม่เจอทั้งสองฐาน
  return NextResponse.json(
    { found: false, code, tried: endpoints.map((e) => e.src) },
    { status: 404 }
  );
}
