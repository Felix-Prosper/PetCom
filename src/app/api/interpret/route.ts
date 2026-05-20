import { NextResponse } from "next/server";

const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-2.0-flash-exp";
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

function normalizeThai(s: string) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\u0E46]/g, "")
    .replace(/\s+/g, "")
    .replace(/[^\u0E00-\u0E7Fa-z0-9]/g, "");
}

function preFixCommonTypos(s: string) {
  let t = String(s || "").toLowerCase();
  t = t.replace(/\b(ครับ|ค่ะ|คะ|ด้วย|หน่อย|นะ|จ้า|จร้า|เอ่อ|เออ|แบบว่า|คือว่า)\b/g, " ");
  t = t
    .replace(/สัตเลี้ยง/g, "สัตว์เลี้ยง")
    .replace(/เเมว/g, "แมว")
    .replace(/หม่า/g, "หมา")
    .replace(/เเฮม/g, "แฮม")
    .replace(/เเฮมเตอร์|เเฮมสเตอร์|แฮมสเตอร์/g, "แฮมเตอร์")
    .replace(/ตั้ง\s*ชื่อ/g, "ตั้งชื่อ")
    .replace(/คิด\s*ชื่อ/g, "คิดชื่อ")
    .replace(/หา\s*ชื่อ/g, "หาชื่อ");
  return t;
}

const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));

async function generatePetNamesWithAI(species: string, gender: string, style: string, language: string, count: number): Promise<{ names: string[], explanations: string[] }> {
  if (!API_KEY) throw new Error("No API key");

  const prompt = `คุณเป็นผู้เชี่ยวชาญด้านการตั้งชื่อสัตว์เลี้ยง กรุณาสร้างชื่อสัตว์เลี้ยงตามข้อมูลต่อไปนี้:

- สัตว์เลี้ยง: ${species}
- เพศ: ${gender}
- สไตล์: ${style}
- ภาษา: ${language}
- จำนวน: ${count} ชื่อ

**สำคัญ**: ตอบเป็น JSON เท่านั้น ห้ามใส่ markdown หรือข้อความอื่น

รูปแบบ JSON:
{
  "names": ["ชื่อ1", "ชื่อ2", "ชื่อ3", ...],
  "explanations": ["ความหมาย1", "ความหมาย2", "ความหมาย3", ...]
}

ตัวอย่าง JSON ที่ถูกต้อง:
{"names": ["มิโกะ", "ซากุระ", "ยูกิ", "โมโมะ", "ฮานะ"], "explanations": ["แมวน้อย", "ดอกซากุระ", "หิมะขาว", "ลูกท้อ", "ดอกไม้"]}

กรุณาสร้าง ${count} ชื่อให้ครบ ตอบเป็น JSON เท่านั้น:`;

  try {
    const response = await fetch(`${API_URL}?key=${API_KEY}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: prompt
              }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.8,
          maxOutputTokens: 1000,
        }
      }),
    });

    if (!response.ok) {
      console.error("Gemini API error:", response.status, await response.text());
      throw new Error("API failed");
    }

    const data = await response.json();
    const content = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "{}";

    // Remove markdown code blocks if present
    let cleanContent = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();

    const match = cleanContent.match(/\{[\s\S]*\}/);
    const jsonStr = match ? match[0] : "{}";

    const parsed = JSON.parse(jsonStr);

    if (Array.isArray(parsed.names) && parsed.names.length > 0) {
      return {
        names: parsed.names.slice(0, count),
        explanations: Array.isArray(parsed.explanations) ? parsed.explanations.slice(0, count) : parsed.names.map(() => "น่ารัก")
      };
    }

    throw new Error("Invalid response format");
  } catch (error) {
    console.error("Error generating pet names:", error);
    throw error;
  }
}

export async function POST(req: Request) {
  try {
    const { text, context } = await req.json();

    if (!API_KEY) {
      return NextResponse.json({
        intent: "CHAT",
        slots: {},
        missing: [],
        say: "ขออภัยครับ ระบบมีปัญหาเทคนิค",
        need_confirmation: false,
        confidence: 0,
      });
    }

    if (text?.includes("GENERATE_PET_NAMES:")) {
      const params = text.replace("GENERATE_PET_NAMES:", "").trim();
      try {
        const { species, gender, style, language, count } = JSON.parse(params);
        const result = await generatePetNamesWithAI(species, gender, style, language, count);
        return NextResponse.json({
          intent: "PET_NAMES_GENERATED",
          slots: { generatedNames: result.names, explanations: result.explanations },
          say: "",
          confidence: 1.0
        });
      } catch (e) {
        return NextResponse.json({
          intent: "ERROR",
          say: "ไม่สามารถสร้างชื่อได้ครับ",
          confidence: 0
        });
      }
    }

    const systemPrompt = `คุณคือผู้ช่วยเสมือนจริงชื่อ "พี่บอท" สำหรับเว็บไซต์ขายอาหารสัตว์เลี้ยง Pet.com 

คุณต้องตอบเป็น JSON เท่านั้น:
{
  "intent": "CHAT|GO_HOME|OPEN_CART|GO_TO_CATEGORY|SEARCH_PRODUCTS|PET_NAME|NEXT_NAME|MORE_NAMES|ACCEPT_NAME|EXIT_PET_NAME|HELP",
  "slots": {...},
  "missing": [...],
  "say": "ข้อความตอบกลับ",
  "need_confirmation": true/false,
  "confidence": 0.0-1.0
}

หลักการ:
- ถ้าเป็นคำถามทั่วไป/คุยเล่น → "CHAT", say: "คำตอบที่เป็นมิตรและช่วยเหลือ"
- ถ้าขอไปหน้าแรก → "GO_HOME"
- ถ้าขอดูตะกร้า → "OPEN_CART"
- ถ้าหาอาหารสัตว์แบบทั่วไปแยกตามสัตว์ → "GO_TO_CATEGORY", slots: {"species": "หมา|แมว|นก|ปลา|แฮมเตอร์"}
- ถ้าค้นหาหรือระบุสิ่งของเฉพาะเจาะจง (เช่น "ทรายแมว", "กรงนก", "แชมพูสุนัข", "ของเล่น", "ขนมขบเคี้ยว") → "SEARCH_PRODUCTS", slots: {"query": "ชื่อสิ่งของภาษาไทย เช่น ทรายแมว", "species": "หมา|แมว|นก|ปลา|แฮมเตอร์ (ถ้ามี)"}, say: "กำลังค้นหา [query] ให้ครับ สักครู่นะครับ"
- ถ้าตั้งชื่อสัตว์ → "PET_NAME", slots: {"species", "gender", "style", "language", "count"}
  - species: ต้องระบุเป็น "หมา", "แมว", "นก", "ปลา", "แฮมเตอร์", "สุนัข" (สุนัข→หมา)
  - gender: "ผู้", "เมีย", "ตัวผู้", "ตัวเมีย" หรือ default "เมีย"
  - style: "น่ารัก", "เท่", "ญี่ปุ่น", "เกาหลี", "ไทย" หรืออื่นๆ ที่ผู้ใช้บอก, default "น่ารัก"
  - language: "ไทย", "ญี่ปุ่น", "เกาหลี", "อังกฤษ" หรือ default "ไทย"
  - count: จำนวนชื่อที่ต้องการ (1-10), default 3
  - **สำคัญ**: พยายามดึงข้อมูลจากประโยคให้ครบที่สุด แม้ผู้ใช้จะบอกไม่ชัดเจน ให้ใช้ default values

ตัวอย่าง:
ผู้ใช้: "สวัสดี"
→ {"intent":"CHAT","say":"สวัสดีครับ! ผมพี่บอท ยินดีช่วยเหลือครับ มีอะไรให้ช่วยมั้ย?","confidence":0.9}

ผู้ใช้: "ค้นหาทรายแมวให้หน่อย"
→ {"intent":"SEARCH_PRODUCTS","slots":{"query":"ทรายแมว","species":"แมว"},"say":"กำลังค้นหา ทรายแมว ให้ครับ สักครู่นะครับ","confidence":0.95}

ผู้ใช้: "มีแชมพูสุนัขขายไหม"
→ {"intent":"SEARCH_PRODUCTS","slots":{"query":"แชมพูสุนัข","species":"หมา"},"say":"กำลังค้นหา แชมพูสุนัข ให้ครับ สักครู่นะครับ","confidence":0.95}

ผู้ใช้: "ตั้งชื่อแมวตัวเมียขอน่ารักๆแนวญี่ปุ่น 5 ชื่อ"
→ {"intent":"PET_NAME","slots":{"species":"แมว","gender":"เมีย","style":"น่ารัก","language":"ญี่ปุ่น","count":5},"say":"กำลังคิดชื่อแมวเพศเมียสไตล์น่ารักแนวญี่ปุ่นให้ครับ","confidence":0.95}

ผู้ใช้: "ตั้งชื่อสัตว์เลี้ยงให้หน่อยเลี้ยงแมวตัวสีดำอยู่ไม่รู้จะเอาชื่ออะไรดี"
→ {"intent":"PET_NAME","slots":{"species":"แมว","gender":"เมีย","style":"น่ารัก","language":"ไทย","count":3},"say":"เข้าใจแล้วครับ ผมจะคิดชื่อแมวน่ารักๆให้นะครับ","confidence":0.9}

ผู้ใช้: "ช่วยตั้งชื่อหมาให้หน่อย"
→ {"intent":"PET_NAME","slots":{"species":"หมา","gender":"เมีย","style":"น่ารัก","language":"ไทย","count":3},"say":"ได้เลยครับ ผมจะหาชื่อหมาน่ารักๆให้","confidence":0.9}

ผู้ใช้: "หาอาหารหมา"
→ {"intent":"GO_TO_CATEGORY","slots":{"species":"หมา"},"confidence":0.9}

ผู้ใช้: "เอาชื่อนี้"
→ {"intent":"ACCEPT_NAME","confidence":0.9}

สำคัญ: ตอบเป็น JSON เท่านั้น ห้ามใส่ข้อความอื่น`;

    const cleanedUserText = preFixCommonTypos(text);
    const userPrompt = `ผู้ใช้พูดว่า: "${cleanedUserText}"
context: ${JSON.stringify(context || {})}`;

    const response = await fetch(`${API_URL}?key=${API_KEY}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `${systemPrompt}\n\n${userPrompt}`
              }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 400,
        }
      }),
    });

    if (!response.ok) {
      return NextResponse.json({
        intent: "CHAT",
        slots: {},
        missing: [],
        say: "ขออภัยครับ เกิดปัญหาเทคนิคนิดหน่อย ลองพูดใหม่อีกครั้งได้มั้ยครับ?",
        need_confirmation: false,
        confidence: 0.3,
      });
    }

    const data = await response.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "{}";

    const match = raw.match(/\{[\s\S]*\}/m);
    const jsonStr = match ? match[0] : "{}";

    let parsed: any = {};
    try {
      parsed = JSON.parse(jsonStr);
    } catch {
      parsed = {
        intent: "CHAT",
        say: "ไม่เข้าใจครับ ช่วยพูดอีกครั้งได้มั้ย?",
        confidence: 0.3
      };
    }

    if (parsed && parsed.slots && typeof parsed.slots.count === "number") {
      parsed.slots.count = clamp(Math.round(parsed.slots.count), 1, 10);
    }

    if (typeof parsed.confidence !== "number") parsed.confidence = 0.7;

    if (!parsed.say && parsed.intent === "CHAT") {
      parsed.say = "ผมไม่แน่ใจจะตอบยังไง ลองถามอย่างอื่นดูมั้ยครับ?";
    }

    return NextResponse.json({
      intent: parsed.intent || "CHAT",
      slots: parsed.slots || {},
      missing: Array.isArray(parsed.missing) ? parsed.missing : [],
      say: typeof parsed.say === "string" ? parsed.say : "",
      need_confirmation: !!parsed.need_confirmation,
      confidence: typeof parsed.confidence === "number" ? parsed.confidence : 0.5,
    });

  } catch (e: any) {
    return NextResponse.json({
      intent: "CHAT",
      slots: {},
      missing: [],
      say: "ขออภัยครับ เกิดข้อผิดพลาดระบบ ลองใหม่อีกครั้งนะครับ",
      need_confirmation: false,
      confidence: 0,
    });
  }
}