import Image from "next/image";
import Link from "next/link";
import { getDB } from "@/lib/db";
import { Retrato } from "@/components/sitio/Retrato";
import { FOTOS } from "@/content/imagenes";
import { MAIN_ACTION } from "@/content/services";
import "@/components/sitio/lectura/lectura.css";

export const dynamic = "force-dynamic";

export const metadata = {
  alternates: { canonical: "/proyectos" },
  title: "Trabajos entregados",
  description: "Casos reales de organizaciones que hoy dedican menos horas al mismo trabajo: qué les estaba costando tiempo, qué hicimos y qué cambió después.",
};

interface Proyecto {
  id: number;
  title: string;
  techType: string | null;
  challenge: string | null;
  solution: string | null;
  metrics: string | null;
  imageUrl: string | null;
}

/** Las cifras se escriben a mano en el panel: si el texto no es válido, el caso sale sin ellas. */
function cifras(texto: string | null): { label: string; value: string }[] {
  try {
    const v = JSON.parse(texto || "[]");
    return Array.isArray(v) ? v.filter((m) => m && m.value) : [];
  } catch {
    return [];
  }
}

export default async function ProyectosPage() {
  const db = await getDB();
  const proyectos: Proyecto[] = await db.all("SELECT * FROM projects WHERE isPublished = 1 ORDER BY id DESC");

  return (
    <>
      <section className="apertura apertura--trabajos">
        <Retrato foto={FOTOS.valvula} prioridad sizes="(max-aspect-ratio: 11/10) 190vw, 100vw" className="apertura__foto" />
        <div className="apertura__texto">
          <h1>Trabajos que ya entregamos.</h1>
          <p>
            Organizaciones reales que hoy dedican menos horas a lo mismo. En cada caso encontrará
            qué les estaba costando tiempo, qué hicimos y qué cambió después.
          </p>
        </div>
      </section>

      <div className="casos">
        {proyectos.length === 0 && (
          <p className="vacio">Aún no hay proyectos públicos cargados en el portafolio.</p>
        )}
        {proyectos.map((p, i) => (
          <article key={p.id} className={`caso caso--${i % 4}`}>
            <div className="caso__cabeza">
              <h2>{p.title}</h2>
              {p.techType && <p>{p.techType}</p>}
            </div>
            {p.imageUrl && (
              <div className="caso__foto">
                <Image src={p.imageUrl} alt="" fill sizes="100vw" />
              </div>
            )}
            <div className="caso__cuerpo">
              {p.challenge && (
                <div>
                  <h3>Qué estaba costando tiempo</h3>
                  <p>{p.challenge}</p>
                </div>
              )}
              {p.solution && (
                <div>
                  <h3>Qué hicimos</h3>
                  <p>{p.solution}</p>
                </div>
              )}
              {cifras(p.metrics).length > 0 && (
                <dl>
                  {cifras(p.metrics).map((m) => (
                    <div key={m.label}>
                      <dt>{m.label}</dt>
                      <dd>{m.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </article>
        ))}
      </div>

      <section className="llamado llamado--sol">
        <h2>¿Y en su empresa?</h2>
        <div>
          <p>En 30 minutos ve algo parecido funcionando y sale con un precio y una fecha. Sin costo y sin compromiso.</p>
          <Link href="/cotizar" className="boton">
            {MAIN_ACTION}
          </Link>
        </div>
      </section>
    </>
  );
}
