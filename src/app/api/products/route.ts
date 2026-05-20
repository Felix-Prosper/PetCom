// app/api/products/route.ts
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import {
  createSupabaseServerClient,
  createSupabaseAdminClient,
} from "@/lib/supabase-server";

/* ---------------- helpers ---------------- */

function normalizeCreate(body: any) {
  const name = String(body?.name ?? "").trim();
  const description =
    body?.description && String(body.description).trim() !== ""
      ? String(body.description)
      : null;
  const price =
    body?.price === "" || body?.price == null ? 0 : Number(body.price);
  const image_url =
    body?.image_url && String(body.image_url).trim() !== ""
      ? String(body.image_url)
      : null;
  const brand_id = body?.brand_id || null;
  const category_id = body?.category_id || null;
  const stock =
    body?.stock === "" || body?.stock == null ? 0 : Number(body.stock);

  return { name, description, price, image_url, brand_id, category_id, stock };
}

function normalizeUpdate(body: any) {
  const patch: Record<string, any> = {};
  if (body?.name !== undefined) patch.name = String(body.name ?? "").trim();
  if (body?.description !== undefined)
    patch.description =
      body.description && String(body.description).trim() !== ""
        ? String(body.description)
        : null;
  if (body?.price !== undefined)
    patch.price =
      body.price === "" || body.price == null ? 0 : Number(body.price);
  if (body?.image_url !== undefined)
    patch.image_url =
      body.image_url && String(body.image_url).trim() !== ""
        ? String(body.image_url)
        : null;
  if (body?.brand_id !== undefined) patch.brand_id = body.brand_id || null;
  if (body?.category_id !== undefined)
    patch.category_id = body.category_id || null;
  if (body?.stock !== undefined)
    patch.stock =
      body.stock === "" || body.stock == null ? 0 : Number(body.stock);

  patch.updated_at = new Date().toISOString();
  return patch;
}

async function requireAdmin() {
  // ใช้ SSR cookie เพื่อรู้ว่าใครเรียก
  const ssr = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await ssr.auth.getUser();
  if (error || !user) return { ok: false, status: 401 as const };

  // เช็ก role ผ่าน service-role (bypass RLS)
  const admin = createSupabaseAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") return { ok: false, status: 403 as const };
  return { ok: true as const };
}

/* ---------------- GET (public/read) ---------------- */
// GET /api/products?limit=&offset=
// GET /api/products?id=<uuid>
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    const limit = Math.min(Number(url.searchParams.get("limit") ?? 200), 500);
    const offset = Math.max(Number(url.searchParams.get("offset") ?? 0), 0);

    const supabase = await createSupabaseServerClient();

    if (id) {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error)
        return NextResponse.json({ error: error.message }, { status: 500 });
      if (!data)
        return NextResponse.json(
          { error: "Product not found" },
          { status: 404 }
        );
      return NextResponse.json({ product: data });
    }

    const { data, error } = await supabase
      .from("products")
      .select("*")
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ products: data ?? [] });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message ?? "Unexpected error" },
      { status: 500 }
    );
  }
}

/* ---------------- POST (admin/create) ---------------- */
export async function POST(req: Request) {
  // ตรวจ admin เหมือนเดิม
  const auth = await requireAdmin();
  if (!auth.ok)
    return NextResponse.json({ error: "Forbidden" }, { status: auth.status });

  try {
    const body = await req.json();

    // normalize + validate ขั้นต้น
    const name = String(body?.name ?? "").trim();
    if (!name)
      return NextResponse.json({ error: "name is required" }, { status: 400 });

    const priceNum = Number(body?.price);
    if (!Number.isFinite(priceNum))
      return NextResponse.json(
        { error: "price must be a number" },
        { status: 400 }
      );

    const payload = {
      name,
      description:
        body?.description && String(body.description).trim() !== ""
          ? String(body.description)
          : null,
      price: priceNum,
      image_url:
        body?.image_url && String(body.image_url).trim() !== ""
          ? String(body.image_url)
          : null,
      brand_id: body?.brand_id || null,
      category_id: body?.category_id || null,
      stock: body?.stock === "" || body?.stock == null ? 0 : Number(body.stock),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("products")
      .insert(payload)
      .select("*")
      .maybeSingle();

    if (error) {
      // лог ให้เห็นใน server log
      console.error("[POST /api/products] insert error:", error);
      // ส่งรายละเอียดออกไปเพื่อดีบักที่หน้า UI
      const msg =
        error.message || error.details || error.hint || "insert failed";
      return NextResponse.json(
        {
          error: msg,
          details: error.details,
          code: error.code,
          hint: error.hint,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({ product: data }, { status: 201 });
  } catch (err: any) {
    console.error("[POST /api/products] exception:", err);
    return NextResponse.json(
      { error: err?.message || "Unexpected error" },
      { status: 500 }
    );
  }
}

/* ---------------- PUT (admin/update) ---------------- */
export async function PUT(req: Request) {
  const auth = await requireAdmin();
  if (!auth.ok)
    return NextResponse.json({ error: "Forbidden" }, { status: auth.status });

  try {
    const body = await req.json();
    const id = body?.id;
    if (!id)
      return NextResponse.json({ error: "id is required" }, { status: 400 });

    const patch = normalizeUpdate(body);
    if (Object.keys(patch).length === 0) {
      return NextResponse.json(
        { error: "no fields to update" },
        { status: 400 }
      );
    }

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("products")
      .update(patch)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data)
      return NextResponse.json({ error: "Product not found" }, { status: 404 });

    return NextResponse.json({ product: data });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message ?? "Unexpected error" },
      { status: 500 }
    );
  }
}

/* ---------------- DELETE (admin/delete) ---------------- */
export async function DELETE(req: Request) {
  const auth = await requireAdmin();
  if (!auth.ok)
    return NextResponse.json({ error: "Forbidden" }, { status: auth.status });

  try {
    const { id } = await req.json();
    if (!id)
      return NextResponse.json({ error: "id is required" }, { status: 400 });

    const admin = createSupabaseAdminClient();
    const { error } = await admin.from("products").delete().eq("id", id);

    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message ?? "Unexpected error" },
      { status: 500 }
    );
  }
}
