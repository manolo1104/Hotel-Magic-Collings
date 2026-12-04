import { Hero } from "@/components/home/Hero";
import { BarraValor } from "@/components/home/BarraValor";
import { Amenidades } from "@/components/home/Amenidades";
import { VistazoHabitaciones } from "@/components/home/VistazoHabitaciones";
import { Estancia } from "@/components/home/Estancia";
import { Huasteca } from "@/components/home/Huasteca";
import { Galeria } from "@/components/home/Galeria";
import { Resenas } from "@/components/home/Resenas";
import { Faq } from "@/components/home/Faq";
import { CtaFinal } from "@/components/home/CtaFinal";
import { Ubicacion } from "@/components/home/Ubicacion";
import { JsonLd } from "@/components/JsonLd";
import { homeGraphJsonLd } from "@/lib/seo";
import { faqsConPrecios } from "@/lib/site";
import { getRoomTypes } from "@/lib/booking/engine";
import { getFotosSitio } from "@/lib/sitio/fotos";

// ISR: se prerenderiza y revalida cada 10 min. Las tarifas/tipos de habitación
// cambian rara vez, así que no hace falta render por request (mejor TTFB/LCP).
export const revalidate = 600;

export default async function Home() {
  // La pregunta «¿Cuánto cuesta…?» se contesta con los precios que Gersay
  // guarda en el panel; el texto visible y el FAQPage usan la misma lista.
  const preguntas = faqsConPrecios(await getRoomTypes());
  // Las fotos del hotel para Google: la portada y las primeras del mosaico.
  const fotos = await getFotosSitio();
  const imagenes = [...new Set([...fotos.portada, ...fotos.mosaico.slice(0, 3)])];
  return (
    <>
      <JsonLd data={homeGraphJsonLd(preguntas, imagenes)} />
      {/* Orden CRO: deseo (habitaciones) → argumento (directo vs OTA) →
          prueba social (reseñas) → contexto → objeciones → cierre */}
      <Hero />
      <BarraValor />
      <VistazoHabitaciones />
      <Estancia />
      <Ubicacion />
      <Resenas />
      <Amenidades />
      <Huasteca />
      <Galeria />
      <Faq preguntas={preguntas} />
      <CtaFinal />
    </>
  );
}
