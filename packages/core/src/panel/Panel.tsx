"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, KeyRound, LayoutGrid, LogOut, PanelLeft, X } from "lucide-react";
import { ROL_ETIQUETA, puedeAcceder } from "@voltac/core/roles";
import { useSesion } from "@voltac/core/sesion-cliente";
import { MiClave } from "@voltac/core/usuarios/ui/MiClave";
import type { Vertical } from "@voltac/core/vertical";
import { arrastrarHojas } from "./arrastrar";
import { Campana } from "./Campana";
import { MarcaDelPanel } from "./marca";
import { dondeEsta, menuDe, type Entrada } from "./menu";
import { colorDe } from "./secciones";

/**
 * El armazón del panel, el mismo para las dos marcas.
 *
 * En computador, barra lateral. En celular se comporta como una aplicación: las cuatro
 * primeras secciones quedan a un pulgar, «Más» abre una hoja con todas, y lo que sube al
 * desplazarse se desenfoca y se apaga bajo la barra de arriba, para que la hora y la
 * batería del teléfono siempre se lean.
 *
 * El menú, los logos y la marca los pone cada aplicación.
 */

/** Pantallas sin menú: todavía no hay sesión, o se abren en una pestaña aparte. */
const SUELTAS = ["/admin/login", "/admin/ia-assistant/google"];

export interface Aspecto {
  marca: Vertical;
  menu: Entrada[];
  /** Con su tamaño real, para que no se deforme. */
  logo: { src: string; ancho: number; alto: number };
  isotipo: { src: string; ancho: number; alto: number };
}

export function Panel({ marca, menu, logo, isotipo, logout, children }: Aspecto & { logout: () => Promise<void>; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const sesion = useSesion();
  const suelta = SUELTAS.includes(pathname);
  const raiz = React.useRef<HTMLDivElement>(null);
  const cuerpo = React.useRef<HTMLDivElement>(null);
  const hoja = React.useRef<HTMLDialogElement>(null);
  /** `null`: lo decide el ancho de la pantalla. */
  const [plegada, setPlegada] = React.useState<boolean | null>(null);
  const [clave, setClave] = React.useState(false);

  /* Cada pantalla empieza arriba, con el menú cerrado y su pestaña a la vista. */
  React.useEffect(() => {
    hoja.current?.close();
    cuerpo.current?.scrollTo(0, 0);
    for (const p of cuerpo.current?.querySelectorAll(".pnl-pestanas [aria-current], .pnl-ramas [aria-current]") ?? []) p.scrollIntoView({ block: "nearest", inline: "center" });
    raiz.current?.querySelector(".pnl-lado__nav [aria-current]")?.scrollIntoView({ block: "nearest" });
  }, [pathname]);

  /* Va directo al elemento y no por estado: corre en cada cuadro del desplazamiento y no
     tiene que volver a pintar la pantalla entera. */
  React.useEffect(() => {
    const c = cuerpo.current;
    const r = raiz.current;
    if (!c || !r) return;
    const mirar = () => {
      r.toggleAttribute("data-bajo", c.scrollTop > 6);
      const titulo = c.querySelector("h1");
      r.toggleAttribute("data-sin-titulo", !!titulo && titulo.getBoundingClientRect().bottom < c.getBoundingClientRect().top + 60);
    };
    mirar();
    c.addEventListener("scroll", mirar, { passive: true });
    return () => c.removeEventListener("scroll", mirar);
  }, [pathname]);

  React.useEffect(() => (raiz.current ? arrastrarHojas(raiz.current) : undefined), [suelta]);

  /* Después de los hooks a propósito: React exige llamarlos siempre en el mismo orden. */
  if (suelta) return <MarcaDelPanel value={marca}>{children}</MarcaDelPanel>;

  /* El mismo mapa que aplica el servidor: un enlace visible siempre lleva a algo que se
     puede abrir. Ocultar aquí es comodidad; quien decide es el servidor. */
  const items = menuDe(menu, (href) => !sesion || puedeAcceder(sesion.rol, href));
  const { entrada: activa, rama } = dondeEsta(items, pathname);
  const color = colorDe(rama?.href ?? activa?.href);
  const caben = items.length > 5 ? 4 : items.length;
  const abajo = items.slice(0, caben);
  const lugar = items.findIndex((i) => i.href === activa?.href);
  const conMas = items.length > caben;
  const enBarra = lugar < 0 ? (conMas ? caben : -1) : Math.min(lugar, caben);

  const salir = () => void logout().then(() => router.replace("/admin/login"));
  const volver = () => (window.history.length > 1 ? router.back() : router.push(rama?.href ?? activa?.href ?? "/admin"));
  const inicial = (sesion?.usuario ?? "V").slice(0, 1).toUpperCase();

  /** Tocar la sección en la que ya se está sube al principio, como en cualquier aplicación. */
  const alTocar = (e: React.MouseEvent, href: string) => {
    if (pathname !== href) return;
    e.preventDefault();
    hoja.current?.close();
    cuerpo.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <MarcaDelPanel value={marca}>
    <div
      ref={raiz}
      className="pnl"
      data-lado={plegada === null ? undefined : plegada ? "corto" : "ancho"}
      style={{ "--sec": color.fondo, "--sec-tinta": color.tinta } as React.CSSProperties}
    >
      {/* ── Computador ── */}
      <aside className="pnl-lado">
        <Link href="/admin" className="pnl-lado__logo" aria-label="Voltac, inicio del panel">
          <Image src={logo.src} alt="" width={logo.ancho} height={logo.alto} className="pnl-lado__completo" priority />
          <Image src={isotipo.src} alt="" width={isotipo.ancho} height={isotipo.alto} className="pnl-lado__isotipo" priority />
        </Link>

        <nav className="pnl-lado__nav" aria-label="Secciones" style={{ "--i": lugar } as React.CSSProperties}>
          {lugar >= 0 && <i className="pnl-lado__marca" aria-hidden="true" />}
          {items.map((i) => (
            <Link key={i.href} href={i.href} title={i.label} aria-current={i.href === activa?.href ? "page" : undefined} onClick={(e) => alTocar(e, i.href)}>
              {i.icono}
              <span>{i.label}</span>
            </Link>
          ))}
        </nav>

        <div className="pnl-lado__pie">
          {sesion && (
            <div className="pnl-lado__cuenta">
              <p className="pnl-quien">
                <i aria-hidden="true">{inicial}</i>
                <span>
                  <b>{sesion.usuario}</b>
                  {ROL_ETIQUETA[sesion.rol]}
                </span>
              </p>
              <Campana menu={menu} ruta={pathname} />
            </div>
          )}
          <button type="button" onClick={() => setClave(true)} title="Contraseña y seguridad">
            <KeyRound size={20} />
            <span>Contraseña y seguridad</span>
          </button>
          <button type="button" onClick={salir} title="Cerrar sesión">
            <LogOut size={20} />
            <span>Cerrar sesión</span>
          </button>
          <button
            type="button"
            title={plegada ? "Abrir el menú" : "Plegar el menú"}
            onClick={() => setPlegada((p) => !(p ?? window.matchMedia("(max-width: 1099px)").matches))}
          >
            <PanelLeft size={20} />
            <span>Plegar el menú</span>
          </button>
        </div>
      </aside>

      {/* ── Celular: arriba ── */}
      <header className="pnl-arriba">
        {activa && pathname !== (rama ?? activa).href ? (
          <button type="button" onClick={volver} aria-label="Volver" className="pnl-arriba__boton">
            <ChevronLeft size={26} />
          </button>
        ) : (
          <Link href="/admin" aria-label="Voltac, inicio del panel" className="pnl-arriba__boton" onClick={(e) => alTocar(e, "/admin")}>
            <Image src={isotipo.src} alt="" width={isotipo.ancho} height={isotipo.alto} className="pnl-arriba__isotipo" priority />
          </Link>
        )}
        <p className="pnl-arriba__titulo" aria-hidden="true">
          {activa?.label ?? "Panel"}
        </p>
        <Campana menu={menu} ruta={pathname} />
        <button type="button" onClick={() => hoja.current?.showModal()} aria-label="Mi cuenta y secciones" className="pnl-arriba__boton">
          <i aria-hidden="true">{inicial}</i>
        </button>
      </header>

      {/* ── Contenido ── */}
      <div ref={cuerpo} className="pnl-cuerpo">
        <div className="pnl-pagina">
          {activa?.ramas && activa.ramas.length > 1 && (
            <nav className="pnl-ramas" aria-label={activa.label}>
              {activa.ramas.map((r) => (
                <Link key={r.href} href={r.href} aria-current={r.href === rama?.href ? "page" : undefined} onClick={(e) => alTocar(e, r.href)}>
                  {r.icono}
                  {r.label}
                </Link>
              ))}
            </nav>
          )}
          {children}
          {clave && <MiClave alCerrar={() => setClave(false)} />}
        </div>
      </div>

      {/* ── Celular: abajo ── */}
      <nav className="pnl-abajo" aria-label="Secciones" style={{ "--i": enBarra, "--n": abajo.length + (conMas ? 1 : 0) } as React.CSSProperties}>
        {enBarra >= 0 && (
          <i className="pnl-gota" aria-hidden="true">
            <i key={enBarra} />
          </i>
        )}
        {abajo.map((i) => (
          <Link key={i.href} href={i.href} aria-current={i.href === activa?.href ? "page" : undefined} onClick={(e) => alTocar(e, i.href)}>
            {i.icono}
            <span>{i.corto}</span>
          </Link>
        ))}
        {conMas && (
          <button type="button" onClick={() => hoja.current?.showModal()} aria-haspopup="dialog" data-activa={enBarra === caben || undefined}>
            <LayoutGrid size={20} />
            <span>Más</span>
          </button>
        )}
      </nav>

      {/* ── Celular: todas las secciones ── */}
      <dialog ref={hoja} className="pnl-hoja pnl-mapa" aria-label="Todas las secciones" onClick={(e) => e.target === hoja.current && hoja.current?.close()}>
        <div className="pnl-hoja-cab">
          <h2>Secciones</h2>
          <button type="button" data-cerrar onClick={() => hoja.current?.close()} aria-label="Cerrar">
            <X size={22} />
          </button>
        </div>
        <nav className="pnl-mapa__fichas" aria-label="Todas las secciones">
          {items.map((i) => {
            const c = colorDe(i.href);
            return (
              <Link
                key={i.href}
                href={i.href}
                aria-current={i.href === activa?.href ? "page" : undefined}
                onClick={(e) => alTocar(e, i.href)}
                style={{ background: c.fondo, color: c.tinta }}
              >
                {i.icono}
                <span>{i.corto}</span>
              </Link>
            );
          })}
        </nav>
        <div className="pnl-mapa__cuenta">
          {sesion && (
            <p className="pnl-quien">
              <i aria-hidden="true">{inicial}</i>
              <span>
                <b>{sesion.usuario}</b>
                {ROL_ETIQUETA[sesion.rol]}
              </span>
            </p>
          )}
          <div className="pnl-mapa__botones">
            <button
              type="button"
              onClick={() => {
                hoja.current?.close();
                setClave(true);
              }}
            >
              <KeyRound size={19} /> Cambiar contraseña
            </button>
            <button type="button" onClick={salir}>
              <LogOut size={19} /> Cerrar sesión
            </button>
          </div>
        </div>
      </dialog>
    </div>
    </MarcaDelPanel>
  );
}
