import { NextResponse } from "next/server";
import { createServerClient } from "@supabase/supabase-js"; // หรือใช้ auth-helpers-nextjs ก็ได้
import { cookies } from "next/headers";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { product_id, quantity = 1, size = "ไม่ระบุ", meta } = body;

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, // ถ้าจะใช้ service_role ให้เปลี่ยนเป็น SERVICE_ROLE (ห้ามเผยฝั่ง client)
      { cookies: { get: (k) => cookies().get(k)?.value } }
    );

    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!product_id) {
      return NextResponse.json(
        { error: "product_id is required" },
        { status: 400 }
      );
    }

    // ลองหาแถวเดิม
    const { data: existed, error: selErr } = await supabase
      .from("cart")
      .select("*")
      .eq("user_id", user.id)
      .eq("product_id", product_id)
      .maybeSingle();

    if (selErr) {
      return NextResponse.json({ error: selErr.message }, { status: 500 });
    }

    if (existed) {
      const { data, error } = await supabase
        .from("cart")
        .update({ quantity: existed.quantity + quantity })
        .eq("id", existed.id)
        .select("*")
        .single();

      if (error)
        return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ item: data });
    } else {
      // ดึง product meta (name/price/brand/category) จากตาราง products ถ้าต้องการ
      // ตัวอย่างสั้นๆ: เชื่อว่า client ส่ง meta มาแล้ว
      const payload = {
        user_id: user.id,
        product_id,
        quantity,
        size,
        name: meta?.name,
        price: meta?.price,
        original_price: meta?.originalPrice,
        image_url: meta?.image_url,
        brand: meta?.brand,
        category: meta?.category,
      };

      const { data, error } = await supabase
        .from("cart")
        .insert([payload])
        .select("*")
        .single();

      if (error)
        return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ item: data });
    }
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Unexpected error" },
      { status: 500 }
    );
  }
}
