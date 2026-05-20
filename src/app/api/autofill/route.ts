// app/api/autofill/route.ts
import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

/** helper: หา id จากชื่อแบบ exact → substring */
function findIdByNameLike(
  items: Array<{ id: string; name: string }>,
  name?: string
) {
  if (!name) return "";
  const n = String(name).trim().toLowerCase();
  let hit = items.find((x) => String(x.name).trim().toLowerCase() === n);
  if (hit) return hit.id;
  hit =
    items.find((x) => n.includes(String(x.name).trim().toLowerCase())) ||
    items.find((x) => String(x.name).trim().toLowerCase().includes(n));
  return hit?.id || "";
}

/** fallback heuristic */
function heuristic(product: any, fields: any, currentForm: any) {
  const updates: Record<string, any> = {};
  if (fields?.name) updates.name = product?.name || currentForm?.name;
  if (fields?.description)
    updates.description =
      product?.ingredients_text ||
      product?.categories ||
      currentForm?.description;
  if (fields?.image_url)
    updates.image_url = product?.image_url || currentForm?.image_url;
  if (fields?.price && !currentForm?.price) updates.price = "0";
  if (fields?.stock && (currentForm?.stock ?? "") === "") updates.stock = "0";
  return updates;
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const {
    product,
    fields,
    brands = [],
    categories = [],
    currentForm = {},
  } = body || {};

  const API_KEY = process.env.GEMINI_API_KEY;
  const MODEL = process.env.GEMINI_MODEL || "gemini-1.5-flash";

  // ถ้าไม่มีคีย์ → กลับ heuristic ทันที
  if (!API_KEY) {
    const updates = heuristic(product, fields, currentForm);
    return NextResponse.json({ updates, source: "server-heuristic" });
  }

  try {
    const genAI = new GoogleGenerativeAI(API_KEY);
    const model = genAI.getGenerativeModel({ model: MODEL });

    // เรียกแบบ structured output (Gemini 1.5 รองรับ)
    const response = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [
            {
              text:
                "คุณเป็นผู้ช่วยกรอกฟอร์มสินค้าไทย " +
                'คืนค่าเป็น JSON วัตถุเดียวเท่านั้นรูปแบบ {"updates":{...}} ' +
                "อนุญาตให้แก้เฉพาะคีย์ที่ fields ระบุ true. " +
                "อย่าเดาข้อมูล ถ้าไม่แน่ใจให้เว้นว่าง.\n\n" +
                "อินพุต:\n" +
                JSON.stringify(
                  {
                    product,
                    fields,
                    brands: brands.map((b: any) => ({
                      id: b.id,
                      name: b.name,
                    })),
                    categories: categories.map((c: any) => ({
                      id: c.id,
                      name: c.name,
                    })),
                    currentForm,
                    want: {
                      name: "string",
                      description: "string",
                      image_url: "string",
                      brand_name: "string",
                      category_name: "string",
                      price: "string/number",
                      stock: "string/number",
                    },
                  },
                  null,
                  2
                ),
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
        // SDK รุ่นใหม่รองรับ responseSchema; ถ้าเวอร์ชันคุณยังไม่รองรับ schema ก็จะถูกเมินไปเอง
        responseSchema: {
          type: "object",
          properties: {
            updates: {
              type: "object",
              properties: {
                name: { type: "string" },
                description: { type: "string" },
                image_url: { type: "string" },
                brand_name: { type: "string" },
                category_name: { type: "string" },
                price: { type: "string" },
                stock: { type: "string" },
              },
            },
          },
          required: ["updates"],
        } as any,
      },
    });

    let parsed: any = {};
    try {
      parsed = JSON.parse(response.response.text() || "{}");
    } catch {
      parsed = {};
    }

    const updatesFromAI = parsed?.updates || {};

    // map เป็น id ตามสิทธิ์ field
    if (fields?.brand_id) {
      const candidate = updatesFromAI.brand_name ?? product?.brand;
      updatesFromAI.brand_id = findIdByNameLike(brands, candidate);
      delete updatesFromAI.brand_name;
    }
    if (fields?.category_id) {
      const candidate = updatesFromAI.category_name ?? product?.categories;
      updatesFromAI.category_id = findIdByNameLike(categories, candidate);
      delete updatesFromAI.category_name;
    }

    // เก็บเฉพาะคีย์ที่ fields อนุญาตและมีค่า
    const allowed = Object.keys(fields || {}).filter((k) => fields[k]);
    const sanitized: Record<string, any> = {};
    for (const k of allowed) {
      if (
        updatesFromAI[k] !== undefined &&
        updatesFromAI[k] !== null &&
        updatesFromAI[k] !== ""
      ) {
        sanitized[k] = String(updatesFromAI[k]);
      }
    }
    ["brand_id", "category_id"].forEach((k) => {
      if (allowed.includes(k) && updatesFromAI[k])
        sanitized[k] = updatesFromAI[k];
    });

    if (Object.keys(sanitized).length === 0) {
      const h = heuristic(product, fields, currentForm);
      return NextResponse.json({ updates: h, source: "ai-empty-fallback" });
    }

    return NextResponse.json({ updates: sanitized, source: "gemini" });
  } catch (e: any) {
    const updates = heuristic(product, fields, currentForm);
    return NextResponse.json({
      updates,
      source: "gemini-error:" + (e?.message || "unknown"),
    });
  }
}
