import { NextResponse } from "next/server";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await sql`select 1`;
    return NextResponse.json({ status: "ok", service: "web", database: true });
  } catch {
    return NextResponse.json(
      { status: "degraded", service: "web", database: false },
      { status: 503 },
    );
  }
}
