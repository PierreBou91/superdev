import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { attachment } from "@/db/schema";
import { getSession } from "@/lib/session";
import { storage } from "@/lib/storage";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const { id } = await params;
  const att = await db.query.attachment.findFirst({
    where: eq(attachment.id, id),
  });
  if (!att) {
    return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  }

  try {
    const data = await storage.get(att.storageKey);
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": att.mimeType,
        "Content-Disposition": `inline; filename="${encodeURIComponent(att.filename)}"`,
        "Content-Length": String(att.sizeBytes),
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "Fichier manquant" }, { status: 404 });
  }
}
