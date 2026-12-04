import type { Metadata } from "next";
import { listRooms, todayISO } from "@/lib/booking/engine";
import { bitacoraLimpiezas, limpiezasPendientes } from "@/lib/operacion/limpieza";
import { LimpiezaClient } from "@/components/admin/LimpiezaClient";

export const metadata: Metadata = { title: "Limpieza", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function LimpiezaPage() {
  const [cuartos, pendientes, bitacora] = await Promise.all([
    listRooms(),
    limpiezasPendientes(),
    bitacoraLimpiezas(),
  ]);
  return (
    <div className="w-full max-w-[1000px]">
      <header className="mb-7">
        <p className="k-eyebrow">Panel</p>
        <h1 className="k-title">Limpieza</h1>
        <p className="k-subtitle">
          Lo que falta por limpiar, las limpiezas que agendes y la bitácora de lo que se hizo
          en cada habitación
        </p>
      </header>
      <LimpiezaClient hoy={todayISO()} cuartos={cuartos} pendientes={pendientes} bitacora={bitacora} />
    </div>
  );
}
