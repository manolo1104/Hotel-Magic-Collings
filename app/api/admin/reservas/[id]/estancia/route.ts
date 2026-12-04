import { NextResponse, type NextRequest } from "next/server";
import { sesionActiva } from "@/lib/admin/auth";
import { deshacerEstancia, hacerCheckin, hacerCheckout } from "@/lib/operacion/recepcion";

export const runtime = "nodejs";

/** Recepción: `{ accion: "checkin" | "checkout" | "deshacer" }` sobre una reserva. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await sesionActiva()))
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as { accion?: string } | null;
  const accion = body?.accion;
  const result =
    accion === "checkin"
      ? await hacerCheckin(id)
      : accion === "checkout"
        ? await hacerCheckout(id)
        : accion === "deshacer"
          ? await deshacerEstancia(id)
          : ({ ok: false, error: "Solicitud inválida." } as const);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
