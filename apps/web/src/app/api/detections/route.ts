import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { sql } from "@/lib/db";
import { evaluateDetection } from "@/lib/evaluate";

export const dynamic = "force-dynamic";

const pointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

const bodySchema = z.object({
  footprint: z.array(pointSchema).min(3).max(200),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  }
  if (session.user.role !== "bplo_staff") {
    return NextResponse.json(
      { error: "Only BPLO staff can pin a detection." },
      { status: 403 },
    );
  }

  let parsed: z.infer<typeof bodySchema>;
  try {
    parsed = bodySchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid detection payload." }, { status: 400 });
  }

  const ring = parsed.footprint.map((point) => [point.lng, point.lat]);
  ring.push(ring[0]!);
  const footprintGeoJson = JSON.stringify({ type: "Polygon", coordinates: [ring] });

  let detection: { id: number; footprint_sqm: string } | undefined;
  try {
    const rows = await sql<{ id: number; footprint_sqm: string }[]>`
      WITH shape AS (
        SELECT ST_SetSRID(ST_GeomFromGeoJSON(${footprintGeoJson}), 4326) AS geom
      )
      INSERT INTO detections (geom, footprint_geom, footprint_sqm, source, created_by)
      SELECT ST_Centroid(geom), geom, ST_Area(geom::geography), 'manual', ${Number(session.user.id)}
      FROM shape
      RETURNING id, footprint_sqm
    `;
    detection = rows[0];
  } catch (error) {
    console.error("detection insert failed", error);
    return NextResponse.json(
      { error: "The footprint could not be stored. Draw a simple, non-crossing polygon." },
      { status: 400 },
    );
  }

  if (!detection) {
    return NextResponse.json({ error: "The detection was not created." }, { status: 500 });
  }

  const area = Number(detection.footprint_sqm);
  if (!Number.isFinite(area) || area < 10 || area > 200_000) {
    await sql`DELETE FROM detections WHERE id = ${detection.id}`;
    return NextResponse.json(
      { error: "Draw a footprint between 10 and 200,000 square metres." },
      { status: 400 },
    );
  }

  try {
    const result = await evaluateDetection(detection.id);
    return NextResponse.json({
      detectionId: detection.id,
      footprintSqm: detection.footprint_sqm,
      ...result,
    });
  } catch (error) {
    console.error("evaluation failed", error);
    return NextResponse.json(
      {
        error:
          "The detection was saved but the pipeline could not run. Check the geo service and try again.",
        detectionId: detection.id,
      },
      { status: 502 },
    );
  }
}
