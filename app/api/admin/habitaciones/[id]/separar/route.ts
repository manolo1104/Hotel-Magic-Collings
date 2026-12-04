import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { sesionActiva } from "@/lib/admin/auth";
import { separarHabitacion } from "@/lib/booking/habitaciones";

export const runtime = "nodejs";

/** Convierte una categoría con varios cuartos en habitaciones independientes. */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await sesionActiva()))
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { id } = await params;
  const result = await separarHabitacion(id);
  if (result.ok) {
    revalidatePath("/", "layout");
    revalidatePath("/llms.txt");
  }
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
