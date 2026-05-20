import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  // Validate that an ID was provided
  if (!id) {
    return NextResponse.json({ error: "Missing user ID" }, { status: 400 });
  }

  // Create a server‑side Supabase client. The helper must be awaited to avoid
  // returning a promise instead of a usable client. See:
  // https://supabase.com/docs/guides/auth/server-side/nextjs
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  // Return the profile data as JSON. You may want to shape/omit certain fields
  // (e.g. removing sensitive info) depending on your API contract.
  return NextResponse.json({ user: data });
}
