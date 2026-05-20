import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

import { z } from "zod";

export const runtime = "nodejs";

/** helper: ทำ URL ให้ผ่านได้ */
const UrlOptional = z.preprocess((v) => {
  if (v == null) return null;
  if (typeof v !== "string") return v;
  const s = v.trim();
  if (s === "") return null;
  if (!/^https?:\/\//i.test(s)) return "https://" + s;
  return s;
}, z.string().url().nullable());

const PostSchema = z.object({
  name: z.string().min(1),
  logo_url: UrlOptional.optional(),
  website: UrlOptional.optional(),
  active: z.boolean().optional().default(true),
});

const PutSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  logo_url: UrlOptional.optional(),
  website: UrlOptional.optional(),
  active: z.boolean().optional(),
});

/** ตรวจสิทธิ์ admin จาก session + profiles.role */
async function requireAdmin() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr) {
    return { ok: false, status: 401, msg: "Auth error" } as const;
  }
  if (!user) {
    return { ok: false, status: 401, msg: "Unauthorized" } as const;
  }
  const { data: profile, error: pErr } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (pErr) {
    return { ok: false, status: 500, msg: pErr.message } as const;
  }
  if (profile?.role !== "admin") {
    return { ok: false, status: 403, msg: "Forbidden" } as const;
  }
  return { ok: true, userId: user.id } as const;
}

// ========== GET (list) ==========
export async function GET() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("brands")
    .select("*")
    .order("name", { ascending: true });

  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ brands: data });
}

// ========== POST (create) ==========
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok)
    return NextResponse.json({ error: auth.msg }, { status: auth.status });

  try {
    const body = PostSchema.parse(await request.json());
    const supabase = await createSupabaseServerClient();

    const { data, error } = await supabase
      .from("brands")
      .insert({
        name: body.name,
        logo_url: body.logo_url ?? null,
        website: body.website ?? null,
        active: body.active,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select("*")
      .single();

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ brand: data }, { status: 201 });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Bad Request" },
      { status: 400 }
    );
  }
}

// ========== PUT (update) ==========
export async function PUT(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok)
    return NextResponse.json({ error: auth.msg }, { status: auth.status });

  try {
    const supabase = await createSupabaseServerClient();

    const body = PutSchema.parse(await request.json());

    const payload: Record<string, any> = {
      name: body.name,
      logo_url: body.logo_url ?? null,
      website: body.website ?? null,
      updated_at: new Date().toISOString(),
    };
    if (typeof body.active === "boolean") payload.active = body.active;

    const { data, error } = await supabase
      .from("brands")
      .update(payload)
      .eq("id", body.id)
      .select("*")
      .single();

    if (error) {
      const code = (error as any).code;
      const status = code === "PGRST116" ? 404 : 500;
      return NextResponse.json({ error: error.message, code }, { status });
    }
    return NextResponse.json({ brand: data }, { status: 200 });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Bad Request" },
      { status: 400 }
    );
  }
}

// ========== DELETE (delete) ==========
export async function DELETE(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok)
    return NextResponse.json({ error: auth.msg }, { status: auth.status });

  try {
    const { id } = (await request.json()) as { id?: string };
    if (!id)
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    const supabase = await createSupabaseServerClient();

    const { data, error } = await supabase
      .from("brands")
      .delete()
      .eq("id", id)
      .select("id")
      .single();

    if (error) {
      const code = (error as any).code;
      const status = code === "PGRST116" ? 404 : 500;
      return NextResponse.json({ error: error.message, code }, { status });
    }
    return NextResponse.json({ success: true, id: data.id }, { status: 200 });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
