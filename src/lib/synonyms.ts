// src/lib/synonyms.ts
// ชุดคำพ้องสำหรับอาหารสัตว์ทั่วไป (ไทย <-> อังกฤษ)
export const SYNONYMS: Record<string, string[]> = {
    // รูปแบบสินค้า
    "อาหารกระป๋อง": ["กระป๋อง", "อาหารเปียก", "wet", "canned", "can"],
    "อาหารเปียก": ["อาหารกระป๋อง", "เปียก", "wet", "canned", "can"],
    "อาหารถุง": ["อาหารเม็ด", "แห้ง", "dry", "kibble", "ถุง"],
    "อาหารเม็ด": ["อาหารถุง", "เม็ด", "แห้ง", "dry", "kibble"],

    // โปรตีนยอดฮิต
    "ไก่": ["chicken", "chick"],
    "ทูน่า": ["tuna"],
    "ปลาแซลมอน": ["salmon"],
    "เนื้อวัว": ["beef", "เนื้อ"],
    "เป็ด": ["duck"],

    // สัตว์/วัย
    "แมว": ["cat"],
    "สุนัข": ["dog", "หมา", "น้องหมา"],
    "ลูกแมว": ["kitten"],
    "ลูกสุนัข": ["puppy", "ลูกหมา"],
};

const EXTRA_SPLITS = /[,\.\-_/|()]+/g;

// ตัดคำแบบหยาบ ๆ: แยกตามช่องว่าง/สัญลักษณ์ แล้วกรองคำสั้นมาก
function tokenize(input: string): string[] {
    return input
        .toLowerCase()
        .replace(EXTRA_SPLITS, " ")
        .split(/\s+/)
        .map(s => s.trim())
        .filter(s => s.length >= 2);
}

// ขยายคำค้น: แตกเป็นคำ + เติมคำพ้อง + ทำเวอร์ชันที่ตัดคำว่า "อาหาร" ออก เพื่อให้จับ "กระป๋อง/เม็ด" ได้
export function expandQuery(q: string): string[] {
    const out = new Set<string>();
    const rawTokens = tokenize(q);

    const add = (s: string) => { if (s) out.add(s.toLowerCase()); };

    // เพิ่มทั้งวลีเดิม และวลีที่ตัด "อาหาร" นำหน้า
    add(q);
    if (q.startsWith("อาหาร")) add(q.replace(/^อาหาร/, "").trim());

    // เติมคำพ้องจากพจนานุกรม
    for (const tok of rawTokens) {
        add(tok);
        if (SYNONYMS[tok]) SYNONYMS[tok].forEach(add);

        // เคสยอดฮิตแบบกติกา
        if (tok === "กระป๋อง") ["อาหารกระป๋อง", "อาหารเปียก", "wet", "canned", "can"].forEach(add);
        if (tok === "ถุง" || tok === "เม็ด") ["อาหารถุง", "อาหารเม็ด", "dry", "kibble"].forEach(add);
        if (tok === "เปียก") ["อาหารเปียก", "อาหารกระป๋อง", "wet", "canned"].forEach(add);
        if (tok === "แห้ง") ["อาหารเม็ด", "อาหารถุง", "dry", "kibble"].forEach(add);
    }

    return Array.from(out);
}
