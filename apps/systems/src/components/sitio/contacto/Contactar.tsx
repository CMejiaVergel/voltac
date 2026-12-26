"use client";

import * as React from "react";
import Link from "next/link";
import { createManualLead } from "@/app/admin/leads/actions";
import { PORTAFOLIO } from "@/content/portafolio";
import { CONTACT } from "@/content/services";
import { useGuia } from "../motor/guia";
import "./contactar.css";

const NOMBRES: Record<string, string> = {
  herramientas: "Herramientas",
  mantenimiento: "Mantenimiento",
  planta: "Planta",
  obras: "Proyectos",
  medida: "Otra cosa",
};

type Campo = "fullName" | "phone" | "email" | "acepta";
type Errores = Partial<Record<Campo, string>>;

function revisar(f: HTMLFormElement): Errores {
  const de = (n: string) => f.elements.namedItem(n) as HTMLInputElement;
  const e: Errores = {};
  if (!de("fullName").value.trim()) e.fullName = "Escriba su nombre.";
  if (!de("phone").value.trim() && !de("email").value.trim()) e.phone = "Déjenos un teléfono o un correo.";
  if (!de("email").validity.valid) e.email = "Revise el correo.";
  if (!de("acepta").checked) e.acepta = "Nos falta su autorización.";
  return e;
}

/**
 * El formulario del final del inicio: lo justo para devolver la llamada.
 *
 * Está en la misma página para que nadie tenga que salir de ella. Si la persona
 * siguió un módulo, ese ya viene marcado.
 */
export function Contactar() {
  const tema = useGuia((g) => g.tema);
  const [marcados, setMarcados] = React.useState<string[] | null>(null);
  const [errores, setErrores] = React.useState<Errores>({});
  const [estado, setEstado] = React.useState<"" | "enviando" | "fallo" | "listo">("");
  const gracias = React.useRef<HTMLDivElement>(null);
  const cuales = marcados ?? (tema ? [tema] : []);

  React.useEffect(() => {
    if (estado === "listo") gracias.current?.focus({ preventScroll: true });
  }, [estado]);

  const enviar = async (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const f = ev.currentTarget;
    const faltan = revisar(f);
    setErrores(faltan);
    const primero = (["fullName", "phone", "email", "acepta"] as const).find((n) => faltan[n]);
    if (primero) {
      (f.elements.namedItem(primero) as HTMLElement).focus({ preventScroll: true });
      return;
    }
    setEstado("enviando");
    const d = new FormData(f);
    const temas = PORTAFOLIO.filter((p) => cuales.includes(p.clave)).map((p) => p.servicio.title);
    try {
      await createManualLead({
        fullName: d.get("fullName"),
        company: d.get("company"),
        // La tabla de contactos exige correo y aquí basta con el teléfono: se dice, para no perder el mensaje.
        email: String(d.get("email") ?? "").trim() || "No dejó correo",
        phone: d.get("phone"),
        projectType: temas.join(", ") || "Aún no lo sé",
        budget: "por-definir",
        requirement: String(d.get("requirement") ?? "").trim() || "No dejó mensaje: escribió desde el inicio de la página.",
        source: "Web",
        stage: "Nuevo Prospecto",
      });
      setEstado("listo");
    } catch (error) {
      console.error(error);
      setEstado("fallo");
    }
  };

  if (estado === "listo") {
    return (
      <div ref={gracias} tabIndex={-1} role="status" className="contactar__listo">
        <strong>Recibimos su mensaje.</strong>
        <p>Nos comunicamos con usted en las próximas horas hábiles para acordar la conversación.</p>
        <button type="button" className="boton boton--linea" onClick={() => setEstado("")}>
          Enviar otro mensaje
        </button>
      </div>
    );
  }

  const con = (n: Campo) => ({
    name: n,
    id: `c-${n}`,
    "aria-invalid": errores[n] ? true : undefined,
    "aria-describedby": errores[n] ? `c-${n}-error` : undefined,
  });
  const error = (n: Campo) =>
    errores[n] && (
      <em id={`c-${n}-error`} className="contactar__error">
        {errores[n]}
      </em>
    );

  return (
    <form
      className="contactar"
      onSubmit={enviar}
      onInput={(e) => {
        const n = (e.target as HTMLInputElement).name as Campo;
        if (errores[n] || errores.phone) setErrores(({ [n]: _uno, phone, ...resto }) => (n === "email" || !phone ? resto : { ...resto, phone }));
      }}
      noValidate
    >
      <fieldset className="contactar__temas">
        <legend className="solo-lector">¿Qué quiere controlar?</legend>
        {PORTAFOLIO.map(({ clave }) => (
          <label key={clave}>
            <input
              type="checkbox"
              checked={cuales.includes(clave)}
              onChange={() => setMarcados(cuales.includes(clave) ? cuales.filter((c) => c !== clave) : [...cuales, clave])}
            />
            <span>{NOMBRES[clave]}</span>
          </label>
        ))}
      </fieldset>
      <p className="contactar__campo">
        <label htmlFor="c-fullName">Nombre</label>
        <input {...con("fullName")} type="text" autoComplete="name" required />
        {error("fullName")}
      </p>
      <p className="contactar__campo">
        <label htmlFor="c-company">Empresa</label>
        <input id="c-company" name="company" type="text" autoComplete="organization" />
      </p>
      <p className="contactar__campo">
        <label htmlFor="c-phone">Teléfono o WhatsApp</label>
        <input {...con("phone")} type="tel" autoComplete="tel" />
        {error("phone")}
      </p>
      <p className="contactar__campo">
        <label htmlFor="c-email">Correo</label>
        <input {...con("email")} type="email" autoComplete="email" />
        {error("email")}
      </p>
      <p className="contactar__campo contactar__campo--ancho">
        <label htmlFor="c-requirement">¿Qué le está pasando? Con una frase basta</label>
        <input id="c-requirement" name="requirement" type="text" autoComplete="off" maxLength={1500} />
      </p>
      <p className="contactar__acepta">
        <input {...con("acepta")} type="checkbox" required />
        <label htmlFor="c-acepta">
          Autorizo a Voltac a usar estos datos para responderme, según su{" "}
          <Link href="/politica-de-privacidad" target="_blank">
            política de privacidad
          </Link>
          .
        </label>
        {error("acepta")}
      </p>
      <div className="contactar__envio">
        <button type="submit" className="boton" disabled={estado === "enviando"}>
          {estado === "enviando" ? "Enviando..." : "Enviar"}
        </button>
        {estado === "fallo" && (
          <p role="alert">
            No se pudo enviar. Escríbanos a <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>.
          </p>
        )}
      </div>
    </form>
  );
}
