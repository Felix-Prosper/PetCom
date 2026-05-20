// app/api/compare/context/route.ts
export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import {
  createSupabaseServerClient,
  createSupabaseAdminClient,
} from "@/lib/supabase-server";

// ดึงคอลัมน์ที่ "มีจริง" ในตาราง pets และเพียงพอให้ AI ใช้
const PET_FIELDS = `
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
  preferred_food_brand,
  microchip_id,
  blood_type,
  vaccination_tags,
  updated_at
`;

const PRODUCT_SELECT = `
  id,name,description,price,image_url,stock,
  brands:brands!products_brand_id_fkey ( name ),
  categories:categories!products_category_id_fkey ( name )
`;

// คำนวณอายุ (ปี) จาก birthdate
function calcAgeYears(birthdate: string | null): number | null {
  if (!birthdate) return null;
  const bdMs = new Date(birthdate + "T00:00:00Z").getTime();
  if (Number.isNaN(bdMs)) return null;
  return Math.max(0, Math.floor((Date.now() - bdMs) / 31557600000)); // 365.25 วัน
}

export async function POST(req: NextRequest) {
  try {
    const { ids = [], petId } = await req.json().catch(() => ({ ids: [] }));
    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: "ids required" }, { status: 400 });
    }

    // 1) user จาก session
    const supaUser = await createSupabaseServerClient();
    const { data: u } = await supaUser.auth.getUser();

    // 2) pet (ภายใต้ RLS)
    let pet: any = null;
    if (u?.user) {
      if (petId) {
        const { data: singlePet } = await supaUser
          .from("pets")
          .select(PET_FIELDS)
          .eq("owner_id", u.user.id)
          .eq("id", petId)
          .maybeSingle();
        pet = singlePet ?? null;
      } else {
        const { data: pets } = await supaUser
          .from("pets")
          .select(PET_FIELDS)
          .eq("owner_id", u.user.id)
          .order("updated_at", { ascending: false })
          .limit(1);
        pet = pets?.[0] ?? null;
      }
    }

    // เติม age_years ให้ pet เสมอ (อย่าอาศัยคอลัมน์ที่ไม่มี)
    if (pet) {
      pet.age_years = calcAgeYears(pet.birthdate ?? null);
    }

    // 3) products (admin client เพื่อ join brand/category ได้)
    const admin = createSupabaseAdminClient();
    const { data: products, error: pErr } = await admin
      .from("products")
      .select(PRODUCT_SELECT)
      .in("id", ids);

    if (pErr) {
      return NextResponse.json(
        { error: pErr.message, details: pErr },
        { status: 500 }
      );
    }

    return NextResponse.json({ products: products ?? [], pet });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "server error" },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: u, error: uErr } = await supabase.auth.getUser();
    if (uErr)
      return NextResponse.json({ error: uErr.message }, { status: 401 });

    let pet: any = null;
    if (u?.user) {
      const { data: pets } = await supabase
        .from("pets")
        .select(PET_FIELDS)
        .eq("owner_id", u.user.id)
        .order("updated_at", { ascending: false })
        .limit(1);
      pet = pets?.[0] ?? null;
      if (pet) pet.age_years = calcAgeYears(pet.birthdate ?? null);
    }

    return NextResponse.json({ pet });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "server error" },
      { status: 500 }
    );
  }
}
