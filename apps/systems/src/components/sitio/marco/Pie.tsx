import Link from "next/link";
import Image from "next/image";
import { CONTACT, LEGAL_LINKS } from "@/content/services";
import { horaTexto, momento } from "@/content/jornada";
import { Planta } from "./Planta";
import "./pie.css";

const RAPIDOS = [
  { nombre: "Servicios", href: "/servicios" },
  { nombre: "Trabajos entregados", href: "/proyectos" },
  { nombre: "Noticias", href: "/noticias" },
  { nombre: "Contacto", href: "/cotizar" },
  { nombre: "Agendar conversación", href: "/cotizar" },
];

/* Las redes no aparecen todavía: LinkedIn y X están en `SOCIAL`, pero esas
   direcciones no existen y un enlace roto resta más de lo que suma. */
export function Pie() {
  return (
    <footer className="pie" id="noche" data-momento="noche" data-luego="">
      <div className="pie__marca">
        <p className="pie__hora" aria-hidden="true">
          {horaTexto(momento("noche").minutos)}
        </p>
        <p className="pie__frase">Tecnología que le devuelve el tiempo a su equipo.</p>
        <p className="pie__texto">
          Identificamos las tareas que le están costando horas a su organización y las convertimos en
          procesos que se hacen solos.
        </p>
      </div>

      <div className="pie__datos">
        <nav aria-label="Enlaces rápidos">
          <h2>Enlaces rápidos</h2>
          <ul>
            {RAPIDOS.map((r) => (
              <li key={r.nombre}>
                <Link href={r.href}>{r.nombre}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <h2>Contacto</h2>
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
          <h2>Ubicación</h2>
          <a href={CONTACT.mapsLink} target="_blank" rel="noopener noreferrer">
            {CONTACT.address}
          </a>
          <p>Servicios en Cartagena y el resto del país.</p>
        </address>
      </div>

      <Planta />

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
