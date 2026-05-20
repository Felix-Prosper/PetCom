// src/app/api/products/category/[category]/route.ts
import { NextRequest, NextResponse } from "next/server";
export const runtime = "nodejs";

const SLUGS = {
  dogs: "dogs",
  cats: "cats",
  fish: "fish",
  birds: "birds",
  hamsters: "hamsters",
} as const;

export async function GET(
  req: NextRequest,
  { params }: { params: { category: string } }
) {
  const slug = SLUGS[params.category as keyof typeof SLUGS] ?? params.category;

  const url = new URL(req.url);
  url.pathname = "/api/products/search";
  url.search = "";
  url.searchParams.set("slug", slug);

  const r = await fetch(url.toString(), {
    headers: { accept: "application/json" },
  });
  const body = await r.text();

  return new NextResponse(body, {
    status: r.status,
    headers: {
      "Content-Type": r.headers.get("Content-Type") || "application/json",
      "Cache-Control":
        r.headers.get("Cache-Control") ||
        "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
