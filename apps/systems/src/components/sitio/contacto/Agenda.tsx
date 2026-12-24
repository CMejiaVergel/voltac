"use client";

import * as React from "react";
import { createManualLead } from "@/app/admin/leads/actions";
import { BUDGET_RANGES, CONTACT, SERVICES } from "@/content/services";
import { PORTAFOLIO } from "@/content/portafolio";
import "./cielo.css";
import "./contacto.css";

const CAMPOS = ["fullName", "company", "email", "phone", "projectType", "budget", "requirement"] as const;
type Campo = (typeof CAMPOS)[number];
type Errores = Partial<Record<Campo, string>>;

/** Media hora de conversación: media vuelta de reloj, una raya por minuto. */
const MINUTOS = Array.from({ length: 31 }, (_, i) => i);

function revisar(form: HTMLFormElement): Errores {
  const de = (n: Campo) => form.elements.namedItem(n) as HTMLInputElement;
  const e: Errores = {};
  if (!de("fullName").value.trim()) e.fullName = "Escriba su nombre.";
  if (!de("email").value.trim()) e.email = "Escriba su correo.";
  else if (!de("email").validity.valid) e.email = "Revise el correo. Debe verse así: nombre@empresa.com";
  if (!de("budget").value) e.budget = "Elija un rango, aunque sea aproximado.";
  if (!de("requirement").value.trim()) e.requirement = "Cuéntenos el caso en una o dos frases.";
  return e;
}

export function Agenda() {
  const pagina = React.useRef<HTMLDivElement>(null);
  const form = React.useRef<HTMLFormElement>(null);
  const confirmacion = React.useRef<HTMLDivElement>(null);
  const [errores, setErrores] = React.useState<Errores>({});
  const [enviando, setEnviando] = React.useState(false);
  const [fallo, setFallo] = React.useState(false);
  const [listo, setListo] = React.useState(false);
  const [servicio, setServicio] = React.useState("");

  // Los paquetes y los servicios enlazan con ?servicio=<slug>
  React.useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get("servicio");
    if (slug && SERVICES.some((s) => s.slug === slug)) setServicio(slug);
  }, []);

  /** El cielo aclara con cada campo resuelto. Va por estilo y no por estado para no volver a pintar el formulario. */
  const avanzar = React.useCallback(() => {
    const f = form.current;
    if (!f || !pagina.current) return;
    const llenos = CAMPOS.filter((n) => {
      const c = f.elements.namedItem(n) as HTMLInputElement | null;
      return !!c && c.value.trim() !== "" && c.validity.valid;
    }).length;
    pagina.current.style.setProperty("--avance", (llenos / CAMPOS.length).toFixed(3));
  }, []);

  React.useEffect(avanzar, [avanzar, servicio, listo]);

  React.useEffect(() => {
    if (!listo) return;
    pagina.current?.style.setProperty("--avance", "1");
    confirmacion.current?.focus({ preventScroll: true });
    const centrar = () => confirmacion.current?.scrollIntoView({ block: "center", behavior: "instant" });
    centrar();
    // Al terminar una acción del servidor, Next devuelve la página arriba y en el
    // celular la confirmación quedaría cortada. Se corrige en el mismo cuadro.
    const alVolver = () => {
      if (window.scrollY > 0) return;
      quitar();
      centrar();
    };
    const quitar = () => {
      window.removeEventListener("scroll", alVolver);
      window.clearTimeout(limite);
    };
    const limite = window.setTimeout(quitar, 1500);
    window.addEventListener("scroll", alVolver, { passive: true });
    return quitar;
  }, [listo]);

  const alEscribir = (e: React.FormEvent<HTMLFormElement>) => {
    avanzar();
    const nombre = (e.target as HTMLInputElement).name as Campo;
    if (errores[nombre] && !revisar(e.currentTarget)[nombre]) {
      setErrores((previos) => ({ ...previos, [nombre]: undefined }));
    }
  };

  const enviar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = e.currentTarget;
    const faltan = revisar(f);
    setErrores(faltan);
    setFallo(false);
    const primero = CAMPOS.find((n) => faltan[n]);
    if (primero) {
      (f.elements.namedItem(primero) as HTMLElement).focus();
      return;
    }

    setEnviando(true);
    const fd = new FormData(f);
    const elegido = SERVICES.find((s) => s.slug === fd.get("projectType"));
    try {
      await createManualLead({
        fullName: fd.get("fullName"),
        company: fd.get("company"),
        email: fd.get("email"),
        phone: fd.get("phone"),
        projectType: elegido ? elegido.shortTitle : "Aún no lo sé",
        budget: fd.get("budget"),
        requirement: fd.get("requirement"),
        source: "Web",
        stage: "Nuevo Prospecto",
      });
      setListo(true);
    } catch (err) {
      console.error(err);
      setFallo(true);
    } finally {
      setEnviando(false);
    }
  };

  const con = (n: Campo) => ({
    id: n,
    name: n,
    "aria-invalid": errores[n] ? true : undefined,
    "aria-describedby": errores[n] ? `${n}-error` : undefined,
  });
  const error = (n: Campo) =>
    errores[n] && (
      <p id={`${n}-error`} className="campo__error">
        {errores[n]}
      </p>
    );

  return (
    <div ref={pagina} className="agenda" data-abre="mitad" data-listo={listo ? "si" : "no"}>
      <div className="alba">
        <div className="alba__dia" aria-hidden="true" />
        <div className="alba__texto">
          <h1>Empecemos por una conversación.</h1>
          <p>
            Cuéntenos qué tarea le está consumiendo más tiempo, qué cliente se le está escapando o
            qué requisito cumple con angustia cada mes. Le decimos con franqueza si tiene solución,
            cuál sería y en cuánto tiempo se vería el resultado. Sin costo y sin compromiso.
          </p>
        </div>
        <div className="alba__cielo" aria-hidden="true">
          <div className="alba__sol">
            <svg viewBox="-100 -100 200 100" className="alba__minutos">
              {MINUTOS.map((i) => (
                <line
                  key={i}
                  x1="0"
                  x2="0"
                  y1={i % 5 === 0 ? -98 : -95}
                  y2="-88"
                  transform={`rotate(${-90 + i * 6})`}
                  style={{ "--i": i } as React.CSSProperties}
                />
              ))}
            </svg>
            <div className="alba__disco">
              <p>
                <span>30</span> minutos
              </p>
            </div>
          </div>
        </div>
        <div className="alba__mar" aria-hidden="true">
          <span />
        </div>
      </div>

      <div className="agenda__lado">
        {listo ? (
          <div ref={confirmacion} tabIndex={-1} role="status" className="agenda__listo">
            <h2>Recibimos su mensaje.</h2>
            <p>
              Nos comunicamos con usted en las próximas horas hábiles para agendar la conversación
              de 30 minutos. Si prefiere adelantarla, escríbanos a{" "}
              <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>.
            </p>
            <button type="button" className="boton boton--linea" onClick={() => setListo(false)}>
              Enviar otra solicitud
            </button>
          </div>
        ) : (
          <form ref={form} className="formulario" onSubmit={enviar} onInput={alEscribir} noValidate>
            <h2>Cuéntenos su caso</h2>
            <p className="formulario__nota">
              Toma menos de dos minutos. No necesita tener claro el detalle técnico: para eso
              estamos nosotros.
            </p>

            <div className="campo">
              <label htmlFor="fullName">Nombre completo</label>
              <input {...con("fullName")} type="text" autoComplete="name" placeholder="Ej. Juan Pérez" required />
              {error("fullName")}
            </div>
            <div className="campo">
              <label htmlFor="company">Empresa u oficina</label>
              <input {...con("company")} type="text" autoComplete="organization" placeholder="Ej. Pérez & Asociados" />
            </div>
            <div className="campo">
              <label htmlFor="email">Correo</label>
              <input {...con("email")} type="email" autoComplete="email" placeholder="juan@suempresa.com" required />
              {error("email")}
            </div>
            <div className="campo">
              <label htmlFor="phone">Teléfono o WhatsApp</label>
              <input {...con("phone")} type="tel" autoComplete="tel" placeholder="+57 300 000 0000" />
            </div>

            <div className="campo campo--ancho">
              <label htmlFor="projectType">¿Con qué se relaciona su necesidad?</label>
              <select {...con("projectType")} value={servicio} onChange={(e) => setServicio(e.target.value)}>
                <option value="">Aún no lo sé, ayúdenme a identificarlo</option>
                {PORTAFOLIO.map(({ servicio: s }) => (
                  <option key={s.slug} value={s.slug}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="campo campo--ancho">
              <label htmlFor="budget">Inversión que tiene considerada</label>
              <select
                {...con("budget")}
                aria-describedby={errores.budget ? "budget-error budget-nota" : "budget-nota"}
                defaultValue=""
                required
              >
                <option value="" disabled>
                  Seleccione un rango aproximado
                </option>
                {BUDGET_RANGES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
              {error("budget")}
              <p id="budget-nota" className="campo__nota">
                Nos sirve para proponerle un alcance realista. No compromete nada.
              </p>
            </div>

            <div className="campo campo--ancho">
              <label htmlFor="requirement">¿Qué le está costando tiempo o dinero hoy?</label>
              <textarea
                {...con("requirement")}
                rows={5}
                placeholder="Ej. Cada mes dedicamos tres días a armar el mismo informe con datos de dos programas distintos, y aun así se nos pasan errores."
                required
              />
              {error("requirement")}
            </div>

            <div className="formulario__envio">
              {fallo && (
                <p role="alert" className="formulario__fallo">
                  Hubo un error al enviar el formulario. Por favor escríbanos directamente al correo{" "}
                  <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>.
                </p>
              )}
              <button type="submit" className="boton" disabled={enviando}>
                {enviando ? "Enviando..." : "Solicitar la conversación"}
              </button>
              <p className="campo__nota">
                Sus datos llegan directamente a nuestro equipo comercial. No los compartimos con
                terceros ni los usamos para publicidad.
              </p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
