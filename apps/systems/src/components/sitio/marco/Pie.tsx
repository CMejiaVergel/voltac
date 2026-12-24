import Link from "next/link";
import Image from "next/image";
import { CONTACT, LEGAL_LINKS, MAIN_ACTION } from "@/content/services";
import { horaTexto, momento } from "@/content/jornada";
import { PlantaDeNoche } from "./PlantaDeNoche";
import "./pie.css";

const RAPIDOS = [
  { nombre: "Servicios", href: "/servicios" },
  { nombre: "Trabajos entregados", href: "/proyectos" },
  { nombre: "Noticias", href: "/noticias" },
  { nombre: "Contacto", href: "/cotizar" },
];

/* Las redes van aquí cuando existan: un enlace roto resta más de lo que suma. */
export function Pie() {
  return (
    <footer className="pie" id="noche" data-tintas="clara" data-luego="">
      <div className="pie__todo">
        <div className="pie__marca">
          <p className="pie__hora" aria-hidden="true">
            {horaTexto(momento("noche").minutos)}
          </p>
          <h2 className="pie__frase">Software para plantas, obras y bodegas.</h2>
          <p className="pie__texto">Si una pregunta se repite todos los días en su empresa, cuéntenosla.</p>
          <p className="pie__accion">
            <Link href="/cotizar" className="boton">
              {MAIN_ACTION}
            </Link>
            <a href="#portada" className="enlace pie__arriba">
              Volver al comienzo
            </a>
          </p>
        </div>

        <div className="pie__datos">
          <nav aria-label="Enlaces rápidos">
            <h3>Enlaces rápidos</h3>
            <ul>
              {RAPIDOS.map((r) => (
                <li key={r.nombre}>
                  <Link href={r.href}>{r.nombre}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <h3>Contacto</h3>
            <ul>
              <li>
                <a href={`tel:${CONTACT.phoneHref}`}>{CONTACT.phone}</a>
              </li>
              <li>
                <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer">
                  Escribir por WhatsApp
                </a>
              </li>
              <li>
                <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
              </li>
              <li>
                <a href={`mailto:${CONTACT.devEmail}`}>{CONTACT.devEmail}</a>
              </li>
            </ul>
          </div>
          <address>
            <h3>Ubicación</h3>
            <a href={CONTACT.mapsLink} target="_blank" rel="noopener noreferrer">
              {CONTACT.address}
            </a>
            <p>Servicios en Cartagena y el resto del país.</p>
          </address>
        </div>
      </div>

      <PlantaDeNoche />

      <div className="pie__legal">
        <Link href="/" className="pie__logo">
          <Image src="/Logo_fondo_oscuro.png" alt="Voltac Systems, inicio" width={77} height={46} />
        </Link>
        <p>
          © {new Date().getFullYear()} {CONTACT.legalName}, NIT {CONTACT.nit}. Todos los derechos reservados.
        </p>
        <ul>
          {LEGAL_LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href}>{l.label}</Link>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
