import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { sesionActiva } from "@/lib/admin/auth";
import { guardarFotosSitio } from "@/lib/sitio/fotos";

export const runtime = "nodejs";

/** Guarda las fotos de un lugar del sitio (portada, mosaico, galería…). */
export async function PUT(req: NextRequest) {
  if (!(await sesionActiva()))
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body)
    return NextResponse.json({ ok: false, error: "Solicitud inválida." }, { status: 400 });

  const result = await guardarFotosSitio(body.lugar, body.fotos);
  if (result.ok) revalidatePath("/", "layout");
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
