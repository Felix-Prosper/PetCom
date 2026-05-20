// src/app/support-chat/page.tsx หรือ page.jsx
"use client"; // ทำให้ไฟล์นี้เป็น Client Component ทั้งหมด

import { useEffect, useRef, useState, memo, useCallback } from "react";
import dynamic from "next/dynamic";
import { useChatStream } from "@/app/hook/useChatStream";
import { useCompare } from "@/app/contexts/CompareContext";

// โหลดคอมโพเนนต์ที่ใช้ browser API ด้วย dynamic import
const PetChooser = dynamic(() => import("@/app/components/PetChooser"), {
  ssr: false,
});

// ประกาศประเภทข้อมูล
type Msg = { role: "user" | "assistant" | "system"; content: string };
type Product = { id: string; name: string; image_url?: string | null };

// ส่วนช่วยแปลง markdown เป็นตาราง (เหมือนเดิม)
function extractFirstMarkdownTable(text: string) {
  try {
    const j = JSON.parse(text);
    if (j && typeof j.text === "string") text = j.text;
  } catch {}
  const re = /(^\|.*\|\s*\r?\n\|[-:\s|]+\|\s*\r?\n(?:\|.*\|\s*\r?\n?)+)/m;
  const m = text.match(re);
  if (!m) return { table: null as string | null, rest: text.trim() };
  const table = m[1].trim();
  const rest = text.replace(table, "").trim();
  return { table, rest };
}
function parsePipeTable(md: string): string[][] {
  if (!md) return [];
  const lines = md
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const body = [lines[0], ...lines.slice(2)];
  return body.map((line) => {
    const t = line.replace(/^\|/, "").replace(/\|$/, "");
    return t.split("|").map((c) => c.trim());
  });
}

// Bubbles แสดงข้อความสนทนา
const ChatBubble = memo(function ChatBubble({
  role,
  children,
}: {
  role: "user" | "assistant" | "system";
  children: React.ReactNode;
}) {
  const isUser = role === "user";
  return (
    <div className={`mb-2 flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={
          "max-w-[85%] rounded-2xl px-3 py-2 text-sm " +
          (isUser ? "bg-black text-white" : "bg-gray-50 text-gray-900")
        }
      >
        {children}
      </div>
    </div>
  );
});

// chip แสดงสินค้าในรายการเปรียบเทียบ
const ProductChip = memo(function ProductChip({
  p,
  onRemove,
}: {
  p: Product;
  onRemove?: (id: string) => void;
}) {
  return (
    <div className="flex items-center gap-2 pr-2 pl-1 py-1 bg-white border rounded-xl">
      <img
        src={p.image_url || "/placeholder.jpg"}
        alt={p.name}
        className="w-8 h-8 rounded-lg object-cover"
      />
      <div className="text-xs max-w-[200px] truncate">{p.name}</div>
      <button
        className="ml-1 text-xs text-gray-500 hover:text-red-600"
        onClick={() => onRemove?.(p.id)}
        title="ลบออก"
      >
        ลบ
      </button>
    </div>
  );
});

export default function SupportChatPage() {
  // state เพื่อรอให้หน้าติดตั้งฝั่ง client ก่อน:contentReference[oaicite:3]{index=3}
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const { messages, loading, sendMessage, setMessages } = useChatStream();
  const listRef = useRef<HTMLDivElement | null>(null);
  const compare = useCompare();

  const [compareItems, setCompareItems] = useState<Product[]>([]);
  const [activePetId, setActivePetId] = useState<string | null>(null);
  const [tableRows, setTableRows] = useState<string[][]>([]);
  const [tableGeneratedAt, setTableGeneratedAt] = useState<string | null>(null);
  const [isUpdatingTable, setIsUpdatingTable] = useState(false);

  // อ่าน query parameters ของ compare
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const qs = sp.get("compare");
    if (qs) {
      const ids = qs
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      compare.setMany(ids);
    }
  }, []);

  // โหลดสัตว์เลี้ยงที่เลือกจาก localStorage
  useEffect(() => {
    const saved =
      typeof window !== "undefined"
        ? localStorage.getItem("active_pet_id")
        : null;
    setActivePetId(saved || null);
  }, []);

  // โหลดข้อมูลสินค้าเปรียบเทียบเมื่อ compare.ids เปลี่ยน
  useEffect(() => {
    (async () => {
      if (compare.ids.length === 0) {
        setCompareItems([]);
        return;
      }
      try {
        const ctx = await loadContext(compare.ids, activePetId);
        setCompareItems((ctx.products || []) as Product[]);
      } catch (e) {
        console.error("Failed to load compare items:", e);
        setCompareItems([]);
      }
    })();
  }, [compare.ids.join(","), activePetId]);

  // ฟังก์ชันเรียก API context
  async function loadContext(ids: string[], petId?: string | null) {
    if (!ids.length) {
      return { products: [] as Product[], pet: null as any };
    }
    const ctxRes = await fetch("/api/compare/context", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids, petId: petId || undefined }),
    });
    const ctx = await ctxRes.json().catch(() => ({}));
    if (!ctxRes.ok) {
      throw new Error(ctx?.error || "context error");
    }
    return ctx as { products: Product[]; pet: any };
  }

  // สร้างตารางเปรียบเทียบ
  const generateComparisonTable = useCallback(
    async (ids: string[], petId?: string | null) => {
      setIsUpdatingTable(true);
      try {
        const ctx = await loadContext(ids, petId);
        if (!ctx.products?.length) {
          setTableRows([]);
          setMessages([
            { role: "assistant", content: "ยังไม่มีสินค้าที่จะเปรียบเทียบ" },
          ]);
          return;
        }
        const res = await fetch("/api/compare/seed", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(ctx),
        });
        if (!res.ok) {
          const errTxt = await res.text().catch(() => "seed error");
          setMessages([
            { role: "assistant", content: `สร้างตารางไม่สำเร็จ: ${errTxt}` },
          ]);
          return;
        }
        const aiText = await readAIText(res);
        const { table, rest } = extractFirstMarkdownTable(aiText);
        if (table) {
          setTableRows(parsePipeTable(table));
          setTableGeneratedAt(new Date().toISOString());
        } else {
          setTableRows([]);
          setTableGeneratedAt(null);
        }
        const summary = rest?.trim() || "—";
        setMessages([{ role: "assistant", content: summary }]);
      } finally {
        setIsUpdatingTable(false);
      }
    },
    [setMessages]
  );

  // เลื่อน scroll ไปด้านล่างเมื่อ messages หรือ loading เปลี่ยน
  useEffect(() => {
    listRef.current?.scrollTo({
      top: listRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading]);

  const disabledUpdate = compare.ids.length === 0 || !activePetId;

  // ถ้ายังไม่ mounted ให้คืนค่า UI ว่างเพื่อไม่ให้ SSR ต่าง:contentReference[oaicite:4]{index=4}
  if (!mounted) {
    return <main className="min-h-screen bg-gray-50"></main>;
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="py-8">
        <div className="w-full max-w-4xl mx-auto p-4 pt-16 md:pt-20">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold">
              Support Chat • เปรียบเทียบตามสัตว์เลี้ยง
            </h2>
            <div className="ml-auto flex items-center gap-2">
              <span className="text-xs text-gray-500">
                {activePetId ? "เลือกแล้ว" : "ยังไม่เลือก"}
              </span>
              <PetChooser
                className="min-w-56"
                onChanged={(pid) => setActivePetId(pid)}
              />
            </div>
          </div>

          <div className="mb-3 rounded-xl border bg-white p-3">
            <div className="flex items-center gap-2 mb-2">
              <span className="font-semibold text-sm">รายการเปรียบเทียบ</span>
              <span className="text-xs text-gray-500">
                ({compareItems.length} รายการ)
              </span>
              <div className="ml-auto flex gap-2">
                <a
                  href={"/categories/cats"}
                  className="px-3 py-1.5 rounded-lg border text-sm hover:bg-gray-50"
                >
                  เพิ่มสินค้า…
                </a>
                <button
                  onClick={() =>
                    generateComparisonTable(compare.ids, activePetId).catch(
                      (e) =>
                        setMessages([
                          {
                            role: "assistant",
                            content: `สร้างตารางไม่สำเร็จ: ${String(e)}`,
                          },
                        ])
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-black text-white text-sm disabled:opacity-50 flex items-center gap-2"
                  disabled={disabledUpdate || isUpdatingTable}
                  title={
                    disabledUpdate
                      ? "เลือกสัตว์เลี้ยงและสินค้าอย่างน้อย 1 รายการ"
                      : isUpdatingTable
                      ? "กำลังอัปเดตตาราง..."
                      : ""
                  }
                >
                  {isUpdatingTable && (
                    <svg
                      className="animate-spin h-4 w-4"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                  )}
                  {isUpdatingTable ? "กำลังอัปเดต..." : "อัปเดตตาราง AI"}
                </button>
                <button
                  onClick={() => {
                    compare.clear();
                    setCompareItems([]);
                    setTableRows([]);
                    setTableGeneratedAt(null);
                    if (typeof window !== "undefined") {
                      const url = new URL(window.location.href);
                      url.searchParams.delete("compare");
                      window.history.replaceState({}, "", url.toString());
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg border text-sm hover:bg-gray-50"
                >
                  ล้างรายการ
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {compareItems.length === 0 && (
                <span className="text-gray-500 text-sm">
                  ยังไม่มีสินค้าในรายการ
                </span>
              )}
              {compareItems.map((p) => (
                <ProductChip
                  key={p.id}
                  p={p}
                  onRemove={(id) => {
                    compare.remove(id);
                    setCompareItems((prev) => prev.filter((x) => x.id !== id));
                  }}
                />
              ))}
            </div>
          </div>

          {tableRows.length > 0 && (
            <div className="mb-4 bg-white border rounded-xl p-3 overflow-x-auto">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold text-sm">ตารางเปรียบเทียบ</h3>
                {tableGeneratedAt && (
                  <span className="text-[11px] text-gray-500">
                    อัปเดต: {new Date(tableGeneratedAt).toLocaleString()}
                  </span>
                )}
              </div>
              <table className="min-w-full text-sm border-separate border-spacing-0">
                <tbody>
                  {tableRows.map((row, rIdx) => (
                    <tr key={rIdx} className={rIdx === 0 ? "font-medium" : ""}>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`px-3 py-2 align-top ${
                            rIdx === 0 ? "bg-gray-50 sticky left-0" : "bg-white"
                          } border-b`}
                        >
                          {cell || "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* กล่องข้อความสนทนา */}
          <div
            ref={listRef}
            className="h-[480px] overflow-y-auto rounded-xl border p-3 bg-white"
            suppressHydrationWarning // ป้องกัน warning จากความต่างระหว่าง SSR/CSR:contentReference[oaicite:5]{index=5}
          >
            {messages.length === 0 && (
              <div className="text-gray-500 text-sm space-y-2">
                <p className="font-medium">วิธีใช้งาน:</p>
                <ol className="list-decimal list-inside space-y-1 text-xs">
                  <li>
                    เลือกสัตว์เลี้ยงของคุณจากด้านบน{" "}
                    {!activePetId && (
                      <span className="text-red-500"> ยังไม่ได้เลือก</span>
                    )}
                  </li>
                  <li>
                    กด "เพิ่มสินค้า" เพื่อเพิ่มสินค้าที่ต้องการเปรียบเทียบ{" "}
                    {compareItems.length === 0 && (
                      <span className="text-red-500"> ยังไม่มีสินค้า</span>
                    )}
                  </li>
                  <li>กด "อัปเดตตาราง AI" เพื่อให้ AI วิเคราะห์</li>
                </ol>
              </div>
            )}
            {messages.map((m: Msg, i: number) => (
              <ChatBubble key={i} role={m.role}>
                {m.content}
              </ChatBubble>
            ))}
            {loading && (
              <div className="text-xs text-gray-400">กำลังพิมพ์…</div>
            )}
          </div>

          {/* กล่องส่งข้อความ */}
          <ChatComposer onSend={(t) => sendMessage(t)} loading={loading} />
        </div>
      </div>
    </main>
  );
}

// composer สำหรับพิมพ์ข้อความ
function ChatComposer({
  onSend,
  loading,
}: {
  onSend: (t: string) => void | Promise<void>;
  loading: boolean;
}) {
  const [text, setText] = useState("");
  const submit = useCallback(async () => {
    const t = text.trim();
    if (!t) return;
    setText("");
    await onSend(t);
  }, [text, onSend]);
  return (
    <div className="mt-3 flex gap-2">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        className="flex-1 rounded-lg border px-3 py-2 outline-none focus:ring-1 focus:ring-gray-300"
        placeholder="ถาม AI… (เช่น สินค้าไหนเหมาะกับน้องหมาแพ้ง่าย)"
      />
      <button
        onClick={submit}
        disabled={!text.trim() || loading}
        className="px-4 py-2 rounded-lg bg-black text-white disabled:opacity-50"
      >
        ส่ง
      </button>
    </div>
  );
}

// อ่านข้อความจาก API stream
async function readAIText(res: Response): Promise<string> {
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    const j = await res.json().catch(() => ({} as any));
    return typeof j?.text === "string" ? j.text : JSON.stringify(j ?? {});
  }
  if (!res.body) return await res.text();
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let full = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    full += decoder.decode(value, { stream: true });
  }
  return full;
}
