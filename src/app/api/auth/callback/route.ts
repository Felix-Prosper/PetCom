// app/auth/callback/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServerClient();

  // ดึง code จาก URL parameters
  const code = request.nextUrl.searchParams.get("code");

  if (code) {
    // แลก authorization code เป็น session
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      const url = new URL("/login", request.url);
      url.searchParams.set("error", error.message);
      return NextResponse.redirect(url);
    }
  }

  // อ่านปลายทางที่ส่งมา (เช่น "/") แล้วเด้งไป
  const next = request.nextUrl.searchParams.get("next") || "/";
  const url = new URL(next, request.url);
  return NextResponse.redirect(url);
}
