import { NextResponse, type NextRequest } from "next/server";
import { sesionActiva } from "@/lib/admin/auth";
import { cancelarLimpieza, registrarLimpieza } from "@/lib/operacion/limpieza";

export const runtime = "nodejs";

/** Registra una limpieza pendiente como hecha (qué se hizo, quién, notas). */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await sesionActiva()))
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body)
    return NextResponse.json({ ok: false, error: "Solicitud inválida." }, { status: 400 });
  const result = await registrarLimpieza(id, {
    tareas: body.tareas,
    personal: body.personal,
    notas: body.notas,
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}

/** Cancela una limpieza pendiente. */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await sesionActiva()))
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { id } = await params;
  const result = await cancelarLimpieza(id);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
