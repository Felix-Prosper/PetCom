// app/api/pets/chose/route.ts
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

type PetRow = {
  id: string;
  owner_id: string;
  name: string;
  species: string;
  breed: string | null;
  gender: "male" | "female" | "unknown";
  birthdate: string | null; // Supabase คืนเป็น 'YYYY-MM-DD'
  weight_kg: number | null;
  sterilized: boolean | null;
  allergies: string[] | null;
  behavior_tags: string[] | null;
  medical_conditions: string[] | null;
  notes: string | null;
  photo_url: string | null;
  color: string | null;
  is_active: boolean | null;
  preferred_food_brand: string | null;
  microchip_id: string | null;
  blood_type: string | null;
  vaccination_tags: string[] | null;
  updated_at: string;
};

const PET_SELECT = `
  id,
  owner_id,
  name,
  species,
  breed,
  gender,
  birthdate,
  weight_kg,
  sterilized,
  allergies,
  behavior_tags,
  medical_conditions,
  notes,
  photo_url,
  color,
  is_active,
  preferred_food_brand,
  microchip_id,
  blood_type,
  vaccination_tags,
  updated_at
`;

function calcAgeYears(birthdate: string | null): number | null {
  if (!birthdate) return null;
  const bdMs = new Date(birthdate + "T00:00:00Z").getTime();
  if (Number.isNaN(bdMs)) return null;
  const years = (Date.now() - bdMs) / 31557600000; // 365.25 วัน
  return Math.max(0, Math.floor(years));
}

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser();

    if (userErr || !user) {
      return NextResponse.json(
        { error: userErr?.message || "unauthenticated" },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    const { data, error } = await supabase
      .from("pets")
      .select(PET_SELECT)
      .eq("owner_id", user.id)
      .order("updated_at", { ascending: false });

    if (error) {
      const anyErr = error as any;
      const code = anyErr?.code || "";
      return NextResponse.json(
        {
          error: anyErr?.message || "query failed",
          code,
          details: anyErr?.details,
          hint:
            code === "42501"
              ? "RLS blocked: ตรวจ policy ตาราง public.pets ให้ owner_id = auth.uid()"
              : anyErr?.hint,
        },
        {
          status: code === "42501" ? 403 : 500,
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    const rows = (data ?? []) as PetRow[];
    const pets = rows.map((p) => ({
      ...p,
      age_years: calcAgeYears(p.birthdate),
    }));

    return NextResponse.json(
      { pets, count: pets.length },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "server error" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
