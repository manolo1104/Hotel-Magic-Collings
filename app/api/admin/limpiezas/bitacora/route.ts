import { NextResponse, type NextRequest } from "next/server";
import { sesionActiva } from "@/lib/admin/auth";
import { bitacoraLimpiezas } from "@/lib/operacion/limpieza";
import { nombreTarea } from "@/lib/operacion/limpieza-def";
import { todayISO } from "@/lib/booking/engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ZONA = "America/Mexico_City";

/**
 * Una celda de CSV. Lo que escribió una persona (nombre, notas) no debe poder
 * ejecutarse como fórmula al abrir el archivo en Excel: si empieza con = + - @
 * se le antepone un apóstrofo.
 */
function celda(valor: string): string {
  const seguro = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
  return `"${seguro.replace(/"/g, '""')}"`;
}

/** Descarga la bitácora de limpiezas como archivo que abre Excel (.csv). */
export async function GET(req: NextRequest) {
  if (!(await sesionActiva()))
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const roomId = req.nextUrl.searchParams.get("habitacion") ?? undefined;
  const filas = await bitacoraLimpiezas(5000, roomId);

  const lineas = [
    ["Fecha", "Hora", "Habitación", "Cuarto", "Motivo", "Qué se hizo", "Quién la hizo", "Notas"],
    ...filas.map((l) => {
      const cuando = l.hechaEn ? new Date(l.hechaEn) : null;
      return [
        // AAAA-MM-DD: Excel lo reconoce como fecha y se puede ordenar y filtrar.
        cuando ? cuando.toLocaleDateString("en-CA", { timeZone: ZONA }) : "",
        cuando
          ? cuando.toLocaleTimeString("es-MX", {
              timeZone: ZONA,
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            })
          : "",
        l.habitacion,
        l.cuarto,
        l.motivo === "salida" ? "Salida de huésped" : "Programada",
        l.tareas.map(nombreTarea).join("; "),
        l.personal,
        l.notas,
      ];
    }),
  ];
  // BOM para que Excel lea bien los acentos; saltos CRLF.
  const csv = "﻿" + lineas.map((f) => f.map(celda).join(",")).join("\r\n") + "\r\n";

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="bitacora-limpieza-${todayISO()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
