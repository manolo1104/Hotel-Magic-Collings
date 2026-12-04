import type { Metadata } from "next";
import Link from "next/link";
import { getFotosSitio } from "@/lib/sitio/fotos";
import { SitioFotosClient } from "@/components/admin/SitioFotosClient";

export const metadata: Metadata = { title: "Fotos del sitio", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SitioPage() {
  const fotos = await getFotosSitio();
  return (
    <div className="w-full max-w-[1200px]">
      <header className="mb-7">
        <p className="k-eyebrow">Panel</p>
        <h1 className="k-title">Fotos del sitio</h1>
        <p className="k-subtitle">
          Cambia las fotos del hotel que salen en el inicio, en Nosotros y en la Galería.
          Las fotos de cada habitación se cambian en{" "}
          <Link href="/admin/habitaciones" className="underline underline-offset-4">
            Habitaciones
          </Link>
        </p>
      </header>
      <SitioFotosClient fotos={fotos} />
    </div>
  );
}
