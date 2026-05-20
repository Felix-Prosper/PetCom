"use client";
import { useEffect, useState } from "react";

type Pet = { id: string; name: string; species?: string | null };

export default function PetChooser({
  className = "",
  onChanged,
}: {
  className?: string;
  onChanged?: (petId: string | null) => void;
}) {
  const [pets, setPets] = useState<Pet[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  // โหลดครั้งแรก: ดึง active จาก localStorage แล้วโหลดรายชื่อสัตว์เลี้ยง
  useEffect(() => {
    const saved =
      typeof window !== "undefined"
        ? localStorage.getItem("active_pet_id")
        : null;
    if (saved) setActive(saved);

    (async () => {
      try {
        setErr(null);
        const r = await fetch("/api/pets/chose", {
          method: "GET",
          credentials: "include", // ✅ สำคัญ: ให้คุกกี้ auth ติดไป
          headers: { "Cache-Control": "no-store" },
        });
        const j = await r.json().catch(() => ({}));
        console.log("PetChooser API response:", { status: r.status, data: j });
        if (!r.ok) {
          const errorMsg = j?.error || `โหลดสัตว์เลี้ยงไม่สำเร็จ (${r.status})`;
          console.error("Failed to load pets:", errorMsg, j);
          setErr(errorMsg);
          setPets([]);
        } else {
          const petsArray = Array.isArray(j?.pets) ? j.pets : [];
          console.log("Loaded pets:", petsArray);
          setPets(petsArray);
          if (petsArray.length === 0) {
            setErr("ไม่มีสัตว์เลี้ยงในระบบ กรุณาเพิ่มสัตว์เลี้ยงก่อน");
          }
        }
      } catch (e) {
        console.error("Error loading pets:", e);
        setErr(String(e));
        setPets([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // แจ้ง parent รอบแรกเมื่อรู้ active (ให้ state ข้างบน sync)
  useEffect(() => {
    if (active !== null) onChanged?.(active);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  function change(petId: string) {
    const next = petId || null;
    setActive(next);
    if (typeof window !== "undefined") {
      if (next) localStorage.setItem("active_pet_id", next);
      else localStorage.removeItem("active_pet_id");
    }
    onChanged?.(next);
  }

  if (loading) {
    return (
      <div className={className}>
        <span className="text-sm text-gray-500">กำลังโหลดสัตว์เลี้ยง…</span>
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <div className="flex items-center gap-2">
        <span className="text-sm">สัตว์เลี้ยง:</span>

        <select
          className="px-2 py-1 border rounded text-sm min-w-44 bg-white"
          value={active ?? ""}
          onChange={(e) => change(e.target.value)}
          disabled={pets.length === 0}
        >
          <option value="">— เลือก —</option>
          {pets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} {p.species ? `(${p.species})` : ""}
            </option>
          ))}
        </select>

        {active && (
          <button
            onClick={() => change("")}
            className="text-xs text-red-600 underline"
          >
            เคลียร์
          </button>
        )}
      </div>

      {err && (
        <div className="text-xs text-red-600 bg-red-50 px-2 py-1 rounded border border-red-200">
          ⚠️ {err}
        </div>
      )}
    </div>
  );
}
