// app/api/compare/seed/route.ts
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

type Product = {
  id: string;
  name: string;
  price?: number | null;
  image_url?: string | null;
};

type Pet = {
  id: string;
  name: string;
  species?: string | null;
  breed?: string | null;
  gender?: string | null;
  age_years?: number | null;
  weight_kg?: number | null;
  sterilized?: boolean | null;
  allergies?: string[] | null;
  medical_conditions?: string[] | null;
  preferred_food_brand?: string | null;
};

export async function POST(req: Request) {
  try {
    const { products = [], pet = null } = (await req.json()) as {
      products: Product[];
      pet: Pet | null;
    };

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Missing GEMINI_API_KEY" },
        { status: 500 }
      );
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: process.env.NEXT_PUBLIC_GEMINI_MODEL || "gemini-2.5-flash",
    });

    /* -------------------- context -------------------- */
    const petContext = pet
      ? [
          `ข้อมูลสัตว์เลี้ยง`,
          `ชื่อ: ${pet.name}`,
          `ชนิด: ${pet.species || "-"}`,
          `สายพันธุ์: ${pet.breed || "-"}`,
          `อายุ(ปี): ${pet.age_years ?? "-"}`,
          `น้ำหนัก(กก.): ${pet.weight_kg ?? "-"}`,
          `ทำหมัน: ${pet.sterilized ? "ทำแล้ว" : "ยัง"}`,
          `แพ้อาหาร: ${pet.allergies?.join(", ") || "-"}`,
          `โรคประจำตัว: ${pet.medical_conditions?.join(", ") || "-"}`,
          `แบรนด์โปรด: ${pet.preferred_food_brand || "-"}`,
        ].join("\n")
      : `ยังไม่ทราบข้อมูลสัตว์เลี้ยง`;

    const productLines =
      products.length > 0
        ? products.map((p, i) => `${i + 1}. ${p.name}`).join("\n")
        : "-";

    /* -------------------- 🔥 STRICT PROMPT -------------------- */
    const prompt = `
คุณคือผู้ช่วยเลือกสินค้าสำหรับสัตว์เลี้ยง

❗ กฎบังคับ (สำคัญมาก):
- ต้องตอบเป็น Markdown table แบบ pipe (|)
- ต้องมี header row และ separator row
- ห้ามใช้ ASCII table, เส้นขีด, หรือ bullet
- ห้ามอธิบายก่อนตาราง
- ห้ามใส่ข้อความใด ๆ แทรกกลางตาราง

✅ รูปแบบที่อนุญาตเท่านั้น:

| ชื่อสินค้า | แบรนด์ | หมวด | ราคา(บาท) | สัดส่วนสำคัญ | ความเหมาะสม(0-100) | เหตุผลสั้นๆ |
|-----------|--------|------|-----------|---------------|---------------------|-------------|
| ... | ... | ... | ... | ... | ... | ... |

หลังตาราง:
- สรุปคำแนะนำไม่เกิน 5 บรรทัด
- สรุปโดยอ้างอิงชื่อสินค้าในตารางเท่านั้น
- ต้องเอ่ยชื่อสินค้าอย่างน้อย 1–2 รายการ
- แนะนำว่าสินค้าใดเหมาะที่สุด และเพราะอะไร
- ถ้าข้อมูลสัตว์เลี้ยงไม่พอ ให้เสนอคำถามเพิ่ม 3–5 ข้อ

--------------------
${petContext}

สินค้าที่ต้องเปรียบเทียบ:
${productLines}
`;

    const out = await model.generateContent({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 2048,
      },
    });

    const text = out.response.text();

    /* -------------------- guard กัน AI หลุด -------------------- */
    if (!/\|.*\|\s*\n\|[-:\s|]+\|/m.test(text)) {
      return NextResponse.json({
        text: "ไม่สามารถสร้างตารางเปรียบเทียบได้ กรุณากดอัปเดตอีกครั้ง",
      });
    }

    return NextResponse.json({ text });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "server error" },
      { status: 500 }
    );
  }
}
