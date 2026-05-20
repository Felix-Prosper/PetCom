// app/api/chat/stream/route.ts
export const runtime = "nodejs";
import { NextRequest } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { createSupabaseServerClient } from "@/lib/supabase-server";

function petToContext(pet: any) {
  if (!pet) return "ยังไม่ทราบข้อมูลสัตว์เลี้ยงของผู้ใช้";
  const parts = [
    `ข้อมูลสัตว์เลี้ยงของผู้ใช้:`,
    `- ชื่อ: ${pet.name ?? "-"}`,
    `- ชนิด: ${pet.species ?? "-"} / สายพันธุ์: ${pet.breed ?? "-"}`,
    `- เพศ: ${pet.gender ?? "-"}`,
    `- อายุ(ปี): ${pet.age_years ?? "-"}`,
    `- น้ำหนัก(กก.): ${pet.weight_kg ?? "-"}`,
    `- ทำหมัน: ${pet.sterilized ? "ทำแล้ว" : "ยัง"}`,
    `- แพ้อาหาร: ${
      Array.isArray(pet.allergies) ? pet.allergies.join(", ") : "-"
    }`,
    `- โรค/ข้อควรระวัง: ${
      Array.isArray(pet.medical_conditions)
        ? pet.medical_conditions.join(", ")
        : "-"
    }`,
    `- แบรนด์โปรด: ${pet.preferred_food_brand ?? "-"}`,
  ];
  return parts.join("\n");
}

function calcAgeYears(birthdate?: string | null) {
  if (!birthdate) return null;
  const t = new Date(birthdate + "T00:00:00Z").getTime();
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((Date.now() - t) / 31557600000));
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const { messages = [], petId = null } = body || {};

  // โหลด pet ตาม session + petId ที่ส่งมา
  let pet: any = null;
  try {
    const supabase = await createSupabaseServerClient();
    const { data: u } = await supabase.auth.getUser();
    if (u?.user && petId) {
      const { data } = await supabase
        .from("pets")
        .select(
          "id,name,species,breed,gender,birthdate,weight_kg,sterilized,allergies,medical_conditions,preferred_food_brand"
        )
        .eq("owner_id", u.user.id)
        .eq("id", petId)
        .maybeSingle();
      pet = data ?? null;
    }
    if (pet && pet.birthdate && pet.age_years == null) {
      pet.age_years = calcAgeYears(pet.birthdate);
    }
  } catch {}

  const apiKey = process.env.GEMINI_API_KEY!;
  const modelName = process.env.GEMINI_MODEL || "gemini-1.5-flash";
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: modelName });

  // สร้างข้อความรวม: ใส่ system-guideline + บริบทสัตว์เลี้ยง + ประวัติแชต
  const petCtx = petToContext(pet);
  const systemGuide =
    "คุณเป็นผู้ช่วยแนะนำสินค้าในอีคอมเมิร์ซสัตว์เลี้ยงไทย " +
    "ตอบเป็นภาษาไทยแบบสั้น กระชับ มีเหตุผลด้านโภชนาการและความปลอดภัยต่อสัตว์เลี้ยง. " +
    "ถ้ามีข้อมูลแพ้/โรค ให้หลีกเลี่ยงและเตือนผู้ใช้. ถ้าข้อมูลน้อย ให้ถามเพิ่ม 2-3 ข้อแบบรวดเร็ว.";

  const chatHistory = messages
    .map((m: any) => `${m.role}: ${m.content}`)
    .join("\n");

  const userText = [
    `System:\n${systemGuide}`,
    petCtx ? `\n${petCtx}\n` : "",
    chatHistory,
  ].join("\n");

  const result = await model.generateContentStream({
    contents: [{ role: "user", parts: [{ text: userText }] }],
    generationConfig: { temperature: 0.2 },
  });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of result.stream) {
          const text = chunk.text();
          if (text) controller.enqueue(encoder.encode(text));
        }
      } catch (e) {
        controller.error(e);
        return;
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
      Connection: "keep-alive",
    },
  });
}
