import { NextResponse, type NextRequest } from "next/server";
import { sesionActiva } from "@/lib/admin/auth";
import { programarLimpieza } from "@/lib/operacion/limpieza";

export const runtime = "nodejs";

/** Agenda una limpieza para un cuarto. */
export async function POST(req: NextRequest) {
  if (!(await sesionActiva()))
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body)
    return NextResponse.json({ ok: false, error: "Solicitud inválida." }, { status: 400 });
  const result = await programarLimpieza({
    roomId: body.roomId,
    fecha: body.fecha,
    notas: body.notas,
  });
  return NextResponse.json(result, { status: result.ok ? 201 : 400 });
}
