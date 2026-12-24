"use client";

import * as React from "react";
import { createManualLead } from "@/app/admin/leads/actions";
import { BUDGET_RANGES, CONTACT, OPENING_QUESTION, PROCESS_STEPS, SERVICES, serviceBySlug } from "@/content/services";
import { guardarPregunta, leerPregunta } from "./pregunta";
import "./cielo.css";
import "./contacto.css";

/* En el orden en que se leen: así el primer error es el de más arriba. */
const CAMPOS = ["requirement", "projectType", "fullName", "company", "email", "phone", "budget"] as const;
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
  if (!de("requirement").value.trim()) e.requirement = "Escriba la pregunta, aunque sea en una frase.";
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

  const elegida = serviceBySlug(servicio);
  const pasos = elegida?.steps ?? PROCESS_STEPS;

  // Se llega con ?servicio=<slug> y con lo que se haya escrito al final del inicio.
  React.useEffect(() => {
    const s = serviceBySlug(new URLSearchParams(window.location.search).get("servicio"));
    if (s) setServicio(s.slug);
    const campo = form.current?.elements.namedItem("requirement") as HTMLTextAreaElement | null;
    if (campo && !campo.value) campo.value = leerPregunta() || s?.question || "";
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
    try {
      await createManualLead({
        fullName: fd.get("fullName"),
        company: fd.get("company"),
        email: fd.get("email"),
        phone: fd.get("phone"),
        projectType: elegida?.title ?? "Aún no lo sé",
        budget: fd.get("budget"),
        requirement: fd.get("requirement"),
        source: "Web",
        stage: "Nuevo Prospecto",
      });
      guardarPregunta("");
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
    <>
      <div ref={pagina} className="agenda" data-abre="mitad" data-listo={listo ? "si" : "no"}>
        <div className="alba">
          <div className="alba__dia" aria-hidden="true" />
          <div className="alba__texto">
            <h1>{OPENING_QUESTION}</h1>
            <p>
              {elegida?.steps
                ? `Son 30 minutos. ${pasos[0].description}`
                : "En 30 minutos ve algo parecido funcionando y sale con un precio y una fecha."}{" "}
              Sin costo y sin compromiso.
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
              <h2>Cuéntenoslo</h2>
              <p className="formulario__nota">
                Toma menos de dos minutos. No tiene que saber de tecnología: para eso estamos nosotros.
              </p>

              <div className="campo campo--ancho">
                <label htmlFor="requirement">La pregunta que más le toca hacer</label>
                <textarea
                  {...con("requirement")}
                  rows={3}
                  placeholder="Ej. ¿Ya está el informe del mes? Lo armamos entre tres personas y nos toma dos días."
                  required
                />
                {error("requirement")}
              </div>
              <div className="campo campo--ancho">
                <label htmlFor="projectType">¿Se parece a alguna de estas?</label>
                <select {...con("projectType")} value={servicio} onChange={(e) => setServicio(e.target.value)}>
                  <option value="">Todavía no lo sé</option>
                  {SERVICES.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {s.shortQuestion} ({s.title})
                    </option>
                  ))}
                </select>
              </div>

              <div className="campo">
                <label htmlFor="fullName">Nombre completo</label>
                <input {...con("fullName")} type="text" autoComplete="name" placeholder="Ej. Juan Pérez" required />
                {error("fullName")}
              </div>
              <div className="campo">
                <label htmlFor="company">Empresa</label>
                <input {...con("company")} type="text" autoComplete="organization" placeholder="Ej. Montajes Pérez" />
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
                  Nos sirve para proponerle algo realista. No lo compromete a nada.
                </p>
              </div>

              <div className="formulario__envio">
                {fallo && (
                  <p role="alert" className="formulario__fallo">
                    Hubo un error al enviar el formulario. Por favor escríbanos directamente al correo{" "}
                    <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>.
                  </p>
                )}
                <button type="submit" className="boton" disabled={enviando}>
                  {enviando ? "Enviando..." : "Agendar los 30 minutos"}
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

      <section className="despues" data-luego="">
        <h2>Así se empieza</h2>
        <ol aria-live="polite">
          {pasos.map((p) => (
            <li key={p.time}>
              <h3>{p.time}</h3>
              <p>{p.description}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
