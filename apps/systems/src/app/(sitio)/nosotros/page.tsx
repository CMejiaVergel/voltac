import Link from "next/link";
import { Retrato } from "@/components/sitio/Retrato";
import { FOTOS } from "@/content/imagenes";
import { MAIN_ACTION, PROCESS_STEPS } from "@/content/services";
import "@/components/sitio/lectura/lectura.css";
import "@/components/sitio/lectura/nosotros.css";

export const metadata = {
  alternates: { canonical: "/nosotros" },
  title: "Nosotros",
  description: "Quiénes hacen Quantycs y los programas a la medida de Voltac Systems, qué hacemos y cómo trabajamos con cada empresa.",
};

const HACEMOS = [
  { que: "Quantycs", texto: "Nuestro software. Controla herramientas, mantenimiento, planta y proyectos desde una sola pantalla.", href: "/servicios", enlace: "Ver los módulos" },
  { que: "Programas a la medida", texto: "Cuando el proceso de su empresa no cabe en un programa hecho, lo construimos para ella.", href: "/servicios", enlace: "Ver qué construimos" },
  { que: "Blog", texto: "Explicamos equipos, planos y normas para que la gente de planta, obra y bodega los pueda consultar.", href: "/blog", enlace: "Leer el blog" },
];

/** El retrato es provisional: ahí va la foto del equipo completo (`Guides/Imagenes_del_sitio.md`). */
export default function NosotrosPage() {
  return (
    <>
      <section className="apertura apertura--trabajos">
        <Retrato foto={FOTOS.aerea} prioridad sizes="(max-aspect-ratio: 11/10) 190vw, 100vw" className="apertura__foto" />
        <div className="apertura__texto">
          <h1>Conocemos el campo y escribimos el software.</h1>
          <p>Somos profesionales forjados en distintas áreas de la industria y la tecnología. Hacemos Quantycs y programas a la medida para empresas de todo el país.</p>
        </div>
      </section>

      <section className="gente">
        <picture>
          <source type="image/avif" srcSet="/sitio/equipo/carlos-480.avif" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/sitio/equipo/carlos-480.webp" width={480} height={480} alt="Carlos Mejía con gafas oscuras y camisa azul, frente a una planta" loading="lazy" decoding="async" />
        </picture>
        <div>
          <h2>Primero entendemos cómo trabaja su gente.</h2>
          <p>Quien va a usar el programa es quien está en el taller, en la bodega o en la obra. Por eso empezamos por ver cómo lo hace hoy, y lo ajustamos con esas personas mientras lo usan.</p>
          <p>Este año el control de herramientas ganó un reto empresarial.</p>
          <p className="gente__firma">
            <strong>Carlos Mejía</strong>, Voltac Systems
          </p>
        </div>
      </section>

      <section className="hacemos">
        <h2>Qué hacemos</h2>
        <ul>
          {HACEMOS.map((h) => (
            <li key={h.que}>
              <h3>{h.que}</h3>
              <p>{h.texto}</p>
              <Link href={h.href} className="enlace">
                {h.enlace}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="trato">
        <h2>Cómo trabajamos con usted</h2>
        <ol>
          {PROCESS_STEPS.map((p) => (
            <li key={p.time}>
              <strong>{p.time}</strong>
              <span>{p.description}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="llamado llamado--sol">
        <h2>¿Hablamos?</h2>
        <div>
          <p>Cuéntenos cómo trabajan hoy. En 30 minutos vemos qué les sirve y cuánto cuesta.</p>
          <Link href="/cotizar" className="boton">
            {MAIN_ACTION}
          </Link>
        </div>
      </section>
    </>
  );
}
