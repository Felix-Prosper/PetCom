// File: app/api/pets/route.ts
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const owner_id = searchParams.get("owner_id");
  const id = searchParams.get("id");

  if (id) {
    const { data, error } = await supabase
      .from("pets")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error || !data)
      return NextResponse.json({ error: "Pet not found" }, { status: 404 });
    return NextResponse.json({ pet: data });
  }

  if (!owner_id) {
    return NextResponse.json(
      { error: "owner_id is required" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("pets")
    .select("*")
    .eq("owner_id", owner_id);
  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ pets: data });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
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
    } = body;

    if (!owner_id || !name || !species) {
      return NextResponse.json(
        { error: "owner_id, name, and species are required" },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("pets")
      .insert([
        {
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
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ])
      .select();

    if (error) {
      console.error("Insert error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ pet: data[0] }, { status: 201 });
  } catch (err) {
    console.error("Unexpected error:", err);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const {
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
    } = body;

    if (!id || !owner_id || !name || !species) {
      return NextResponse.json(
        { error: "id, owner_id, name, and species are required" },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("pets")
      .update({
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
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("owner_id", owner_id)
      .select();

    if (error || !data) {
      return NextResponse.json({ error: "Update failed" }, { status: 500 });
    }

    return NextResponse.json({ pet: data[0] }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { id } = await request.json();
    if (!id)
      return NextResponse.json({ error: "id is required" }, { status: 400 });

    const { error } = await supabase.from("pets").delete().eq("id", id);
    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
