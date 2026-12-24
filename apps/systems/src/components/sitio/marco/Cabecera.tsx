"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { acomodarDeAUna, acomodarTodo } from "../motor/luego";
import { useGuia } from "../motor/guia";
import { cabeGuiada, hayMovimiento } from "../motor/modo";
import { solucion } from "@/content/portafolio";
import { MAIN_ACTION } from "@/content/services";
import { ENLACES } from "./enlaces";

/**
 * Se aparta al bajar y vuelve al subir, para dejarle la pantalla a lo que se lee.
 * En el inicio guiado no se mueve: toma la tinta de cada escena y, pasada la
 * portada, recoge los enlaces en el menú.
 */
export function Cabecera() {
  const pathname = usePathname();
  const barra = React.useRef<HTMLElement>(null);
  const menu = React.useRef<HTMLDialogElement>(null);
  const regresa = React.useRef(false);
  const guiada = useGuia((g) => g.guiada);
  const enCamino = useGuia((g) => g.lugar > 0);
  const tema = useGuia((g) => g.tema);
  // Quien ya escogió su pregunta llega al formulario con ella puesta.
  const contacto = tema ? `/cotizar?servicio=${solucion(tema).slug}` : "/cotizar";

  React.useEffect(() => {
    // Quien llega desde el panel sin recargar no pasó por el guion del marco.
    const sitio = barra.current?.closest<HTMLElement>(".sitio");
    if (sitio && hayMovimiento()) sitio.dataset.movimiento = "si";
    // Al cambiar de página se llega arriba de una vez, sin recorrer la anterior.
    document.documentElement.dataset.scrollBehavior = "smooth";
  }, []);

  // Al volver atrás, o al llegar a un punto de la página, las alturas tienen que
  // estar completas antes de que el navegador ponga el scroll en su sitio.
  React.useEffect(() => {
    const alVolver = () => (regresa.current = true);
    window.addEventListener("popstate", alVolver);
    return () => window.removeEventListener("popstate", alVolver);
  }, []);

  React.useLayoutEffect(() => {
    const sitio = barra.current?.closest<HTMLElement>(".sitio");
    // En el inicio guiado las escenas ya tienen su alto.
    const falta = regresa.current || window.location.hash || sitio?.dataset.entera;
    if (falta && !(pathname === "/" && cabeGuiada())) acomodarTodo();
    regresa.current = false;
    delete sitio?.dataset.entera;
  }, [pathname]);

  React.useEffect(acomodarDeAUna, [pathname]);

  React.useEffect(() => {
    const el = barra.current;
    if (!el) return;
    if (guiada) {
      el.dataset.estado = enCamino ? "camino" : "arriba";
      return;
    }
    let previo = window.scrollY;
    let pedido = 0;
    // Si la página ya va por la mitad (al recargar o al girar el celular), no tapa lo que se lee.
    if (previo >= 24) el.dataset.estado = "oculta";
    const revisar = () => {
      pedido = 0;
      const y = window.scrollY;
      if (y < 24) {
        el.dataset.estado = "arriba";
      } else if (y > previo + 6) {
        el.dataset.estado = "oculta";
      } else if (y < previo - 6) {
        el.dataset.estado = "fija";
      }
      if (Math.abs(y - previo) > 6 || y < 24) previo = y;
    };
    const alMover = () => {
      if (!pedido) pedido = requestAnimationFrame(revisar);
    };
    revisar();
    window.addEventListener("scroll", alMover, { passive: true });
    return () => {
      window.removeEventListener("scroll", alMover);
      cancelAnimationFrame(pedido);
    };
  }, [pathname, guiada, enCamino]);

  React.useEffect(() => {
    menu.current?.close();
  }, [pathname]);

  const activo = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header ref={barra} className="cabecera" data-estado="arriba">
      <Link href="/" className="cabecera__logo" aria-label="Voltac Systems, inicio">
        <Image
          src="/Logo_fondo_oscuro.png"
          alt=""
          width={73}
          height={44}
          className="cabecera__logo-claro"
          priority
        />
        <Image src="/Logo_fondo_claro.png" alt="" width={73} height={44} className="cabecera__logo-oscuro" />
      </Link>

      <nav className="cabecera__nav" aria-label="Principal">
        {ENLACES.map((e) => (
          <Link key={e.href} href={e.href} aria-current={activo(e.href) ? "page" : undefined}>
            {e.nombre}
          </Link>
        ))}
      </nav>

      <Link href={contacto} className="boton boton--barra">
        {MAIN_ACTION}
      </Link>

      <button
        type="button"
        className="cabecera__abrir"
        aria-haspopup="dialog"
        onClick={() => menu.current?.showModal()}
      >
        Menú
      </button>

      <dialog ref={menu} className="menu" aria-label="Menú">
        <div className="menu__arriba">
          <Image src="/Logo_fondo_oscuro.png" alt="Voltac Systems" width={63} height={38} />
          <button type="button" className="cabecera__abrir" onClick={() => menu.current?.close()}>
            Cerrar
          </button>
        </div>
        <nav aria-label="Principal en el celular">
          {ENLACES.map((e) => (
            <Link
              key={e.href}
              href={e.href}
              aria-current={activo(e.href) ? "page" : undefined}
              onClick={() => menu.current?.close()}
            >
              {e.nombre}
            </Link>
          ))}
        </nav>
        <Link href={contacto} className="boton" onClick={() => menu.current?.close()}>
          {MAIN_ACTION}
        </Link>
      </dialog>
    </header>
  );
}
