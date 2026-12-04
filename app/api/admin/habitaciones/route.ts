import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { sesionActiva } from "@/lib/admin/auth";
import { crearHabitacion } from "@/lib/booking/habitaciones";

export const runtime = "nodejs";

/** Agrega una habitación nueva (con un cuarto) lista para venderse. */
export async function POST(req: NextRequest) {
  if (!(await sesionActiva()))
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body)
    return NextResponse.json({ ok: false, error: "Solicitud inválida." }, { status: 400 });

  const result = await crearHabitacion({
    nombre: body.nombre,
    precios: body.precios,
    fotos: body.fotos,
    camas: body.camas,
    descripcion: body.descripcion,
    amenidades: body.amenidades,
  });
  if (result.ok) {
    revalidatePath("/", "layout");
    revalidatePath("/llms.txt");
  }
  return NextResponse.json(result, { status: result.ok ? 201 : 400 });
}
