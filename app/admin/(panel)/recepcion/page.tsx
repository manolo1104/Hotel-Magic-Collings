import type { Metadata } from "next";
import { getRecepcion } from "@/lib/operacion/recepcion";
import { RecepcionClient } from "@/components/admin/RecepcionClient";

export const metadata: Metadata = { title: "Recepción", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function RecepcionPage() {
  const data = await getRecepcion();
  return (
    <div className="w-full max-w-[1000px]">
      <header className="mb-7">
        <p className="k-eyebrow">Panel</p>
        <h1 className="k-title">Recepción</h1>
        <p className="k-subtitle">
          Marca la entrada y la salida de cada huésped. Al hacer check-out, la habitación
          queda pendiente de limpieza
        </p>
      </header>
      <RecepcionClient data={data} />
    </div>
  );
}
