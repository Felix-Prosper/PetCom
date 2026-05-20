// src/app/api/users/route.ts
import { NextResponse } from "next/server";
import {
  createSupabaseServerClient,
  createSupabaseAdminClient,
} from "@/lib/supabase-server";

export const runtime = "nodejs";

// -------- utils --------
function shapeUser(row: any, addr?: any) {
  const addrStr = addr
    ? [
        addr.address_line,
        addr.district && `แขวง/อำเภอ ${addr.district}`,
        addr.province && `จังหวัด ${addr.province}`,
        addr.zipcode && `${addr.zipcode}`,
      ]
        .filter(Boolean)
        .join(", ")
    : null;
  return {
    id: row.id,
    email: row.email,
    display_name: row.full_name ?? null,
    phone: row.phone_number ?? null,
    avatar_url: row.avatar_url ?? null,
    role: row.role ?? "user",
    address: addrStr,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

async function requireAdmin() {
  // อ่าน user จาก SSR cookie
  const ssr = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await ssr.auth.getUser();
  if (error || !user)
    return { ok: false, status: 401, msg: "Unauthorized" as const };

  // เช็ก role ด้วย admin client (bypass RLS)
  const admin = createSupabaseAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin")
    return { ok: false, status: 403, msg: "Forbidden" as const };

  return { ok: true as const };
}

// ================== GET: รายชื่อผู้ใช้ + default address ==================
export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (!auth.ok)
    return NextResponse.json({ error: auth.msg }, { status: auth.status });

  const url = new URL(req.url);
  const limit = Math.min(Number(url.searchParams.get("limit") ?? 100), 500);
  const offset = Math.max(Number(url.searchParams.get("offset") ?? 0), 0);

  const t0 = performance.now();

  // ใช้ admin client เพื่อไม่ติด RLS
  const admin = createSupabaseAdminClient();

  const { data: profiles, error } = await admin
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const ids = (profiles ?? []).map((p: any) => p.id);
  const addrMap: Record<string, any> = {};
  if (ids.length) {
    const { data: addrs } = await admin
      .from("addresses")
      .select(
        "user_id, address_line, district, province, zipcode, is_default, created_at"
      )
      .in("user_id", ids)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false });

    if (addrs) {
      for (const a of addrs) {
        if (!addrMap[a.user_id]) addrMap[a.user_id] = a; // ตัวแรกคือ default/ล่าสุด
      }
    }
  }

  const t1 = performance.now();

  const res = NextResponse.json({
    users: (profiles ?? []).map((p: any) => shapeUser(p, addrMap[p.id])),
  });
  res.headers.set(
    "Cache-Control",
    "public, s-maxage=60, stale-while-revalidate=300"
  );
  res.headers.set("Server-Timing", `db;dur=${(t1 - t0).toFixed(1)}`);
  return res;
}

// ================== POST: สร้าง auth user + upsert profiles ==================
export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (!auth.ok)
    return NextResponse.json({ error: auth.msg }, { status: auth.status });

  try {
    const body = await req.json();
    const {
      email,
      display_name,
      phone,
      avatar_url,
      role = "user",
    } = body || {};
    if (!email || !display_name) {
      return NextResponse.json(
        { error: "email and display_name are required" },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient();

    // 1) สร้างผู้ใช้ใน auth
    const created = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: {
        full_name: display_name,
        avatar_url,
        phone_number: phone,
      },
    });

    let userId: string | null = created.data?.user?.id ?? null;

    // ถ้าอีเมลซ้ำ จะ error; ลองหา id จาก profiles แทน (ระบบคุณผูก FK profiles.id -> auth.users(id) แล้ว)
    if (!userId && created.error) {
      const { data: existing } = await admin
        .from("profiles")
        .select("id")
        .eq("email", email)
        .maybeSingle();

      if (!existing) {
        return NextResponse.json(
          { error: created.error.message },
          { status: 400 }
        );
      }
      userId = existing.id;
    }

    if (!userId) {
      return NextResponse.json(
        { error: "Cannot resolve auth user id" },
        { status: 500 }
      );
    }

    // 2) upsert โปรไฟล์
    const now = new Date().toISOString();
    const { data, error } = await admin
      .from("profiles")
      .upsert(
        {
          id: userId,
          email,
          full_name: display_name,
          phone_number: phone ?? null,
          avatar_url: avatar_url ?? null,
          role,
          updated_at: now,
          created_at: now, // เผื่อกรณีสร้างใหม่
        },
        { onConflict: "id" }
      )
      .select("*")
      .maybeSingle();

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ user: shapeUser(data) }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON or server error" },
      { status: 500 }
    );
  }
}

// ================== PUT: อัปเดตโปรไฟล์/บทบาท ==================
export async function PUT(req: Request) {
  const auth = await requireAdmin();
  if (!auth.ok)
    return NextResponse.json({ error: auth.msg }, { status: auth.status });

  try {
    const body = await req.json();
    const { id, display_name, phone, role, avatar_url } = body || {};
    if (!id)
      return NextResponse.json({ error: "Missing user ID" }, { status: 400 });

    const admin = createSupabaseAdminClient();

    const patch: any = { updated_at: new Date().toISOString() };
    if (display_name !== undefined) patch.full_name = display_name;
    if (phone !== undefined) patch.phone_number = phone;
    if (role !== undefined) patch.role = role;
    if (avatar_url !== undefined) patch.avatar_url = avatar_url;

    const { data, error } = await admin
      .from("profiles")
      .update(patch)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 });

    // แนบ default address ปัจจุบันกลับไป
    const { data: addr } = await admin
      .from("addresses")
      .select(
        "user_id, address_line, district, province, zipcode, is_default, created_at"
      )
      .eq("user_id", id)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1);

    return NextResponse.json({ user: shapeUser(data, addr?.[0]) });
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON or server error" },
      { status: 500 }
    );
  }
}

// ================== DELETE: ลบ addresses -> profiles -> auth.users ==================
export async function DELETE(req: Request) {
  const auth = await requireAdmin();
  if (!auth.ok)
    return NextResponse.json({ error: auth.msg }, { status: auth.status });

  try {
    const { id } = await req.json();
    if (!id)
      return NextResponse.json({ error: "Missing user ID" }, { status: 400 });

    const admin = createSupabaseAdminClient();

    // ลบข้อมูลที่มี FK กันไว้
    await admin.from("addresses").delete().eq("user_id", id);

    const { error: pErr } = await admin.from("profiles").delete().eq("id", id);
    if (pErr)
      return NextResponse.json({ error: pErr.message }, { status: 500 });

    const del = await admin.auth.admin.deleteUser(id);
    if (del.error)
      return NextResponse.json({ error: del.error.message }, { status: 500 });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON or server error" },
      { status: 500 }
    );
  }
}
