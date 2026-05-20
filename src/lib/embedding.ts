// src/lib/embedding.ts
import synonyms from "../app/data/synonyms.json"; // ใช้ JSON เดิม

const OPENAI_API_KEY = process.env.OPENAI_API_KEY!;
const MODEL = "text-embedding-3-small";

// ฟังก์ชันเรียก REST API ของ OpenAI
export async function generateEmbedding(text: string): Promise<number[]> {
    if (!OPENAI_API_KEY) {
        throw new Error("Missing OPENAI_API_KEY in .env.local");
    }

    const res = await fetch("https://api.openai.com/v1/embeddings", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${OPENAI_API_KEY}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            model: MODEL,
            input: text,
        }),
    });

    if (!res.ok) {
        const err = await res.text();
        throw new Error(`OpenAI embeddings failed: ${res.status} ${err}`);
    }

    const json = await res.json();
    return json.data[0].embedding as number[];
}

// ฟังก์ชันขยาย query ด้วย synonyms
export function expandQuery(query: string): string[] {
    const terms = query.trim().split(/\s+/);
    const expanded: string[] = [];

    for (const term of terms) {
        expanded.push(term);
        if ((synonyms as any)[term]) {
            expanded.push(...(synonyms as any)[term]);
        }
    }

    return Array.from(new Set(expanded));
}
