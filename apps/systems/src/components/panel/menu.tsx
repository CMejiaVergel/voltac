import * as React from "react";
import { BarChart3, Calculator, CalendarDays, Eye, FolderKanban, Globe, Images, LayoutDashboard, Mail, MessageCircle, MessagesSquare, Newspaper, Send, Settings, ShieldCheck, Sparkles, UserPlus, Users, Video } from "lucide-react";

/**
 * Las secciones del panel de Voltac.
 *
 * Diez entradas y no una por pantalla: lo que se hace junto va junto. Una entrada con `ramas`
 * reúne varias pantallas, y cada una conserva su color.
 *
 * Las cuatro primeras son las que quedan a un pulgar en el celular.
 */
export interface Rama {
  label: string;
  href: string;
  icono: React.ReactNode;
}
export interface Entrada extends Rama {
  corto: string;
  ramas?: Rama[];
}

const CLIENTES: Rama[] = [
  { label: "Empresas", href: "/admin/clientes", icono: <Users size={18} /> },
  { label: "Leads", href: "/admin/leads", icono: <UserPlus size={18} /> },
  { label: "WhatsApp", href: "/admin/ia-assistant", icono: <MessageCircle size={18} /> },
];
const WEB: Rama[] = [
  { label: "Blog", href: "/admin/news", icono: <Newspaper size={18} /> },
  { label: "Proyectos publicados", href: "/admin/proyectos", icono: <Images size={18} /> },
  { label: "Correos masivos", href: "/admin/correos", icono: <Send size={18} /> },
  { label: "Visitas", href: "/admin/analytics", icono: <BarChart3 size={18} /> },
  { label: "Vista previa", href: "/admin/preview", icono: <Eye size={18} /> },
];
const AJUSTES: Rama[] = [
  { label: "General", href: "/admin/configuracion", icono: <Settings size={18} /> },
  { label: "Cuentas", href: "/admin/usuarios", icono: <ShieldCheck size={18} /> },
];

export const MENU: Entrada[] = [
  { label: "Inicio", corto: "Inicio", href: "/admin", icono: <LayoutDashboard size={20} /> },
  { label: "Correo", corto: "Correo", href: "/admin/bandeja", icono: <Mail size={20} /> },
  { label: "Calendario", corto: "Calendario", href: "/admin/calendario", icono: <CalendarDays size={20} /> },
  { label: "Asistente", corto: "Asistente", href: "/admin/asistente", icono: <Sparkles size={20} /> },
  { label: "Clientes", corto: "Clientes", href: CLIENTES[0].href, icono: <MessagesSquare size={20} />, ramas: CLIENTES },
  { label: "Proyectos", corto: "Proyectos", href: "/admin/gestion", icono: <FolderKanban size={20} /> },
  { label: "Reuniones", corto: "Reuniones", href: "/admin/meetings", icono: <Video size={20} /> },
  { label: "Contabilidad", corto: "Contable", href: "/admin/accounting", icono: <Calculator size={20} /> },
  { label: "Página web", corto: "Página", href: WEB[0].href, icono: <Globe size={20} />, ramas: WEB },
  { label: "Ajustes", corto: "Ajustes", href: AJUSTES[0].href, icono: <Settings size={20} />, ramas: AJUSTES },
];

/** El menú de una persona: solo lo que puede abrir, y una entrada con ramas lleva a la primera que le sirva. */
export function menuDe(puede: (href: string) => boolean): Entrada[] {
  return MENU.flatMap((e) => {
    if (!e.ramas) return puede(e.href) ? [e] : [];
    const ramas = e.ramas.filter((r) => puede(r.href));
    return ramas.length ? [{ ...e, href: ramas[0].href, ramas }] : [];
  });
}

const dentroDe = (ruta: string, href: string) => (href === "/admin" ? ruta === "/admin" : ruta === href || ruta.startsWith(`${href}/`));

/** En qué entrada y en qué rama se está. */
export function dondeEsta(menu: Entrada[], ruta: string): { entrada?: Entrada; rama?: Rama } {
  for (const entrada of menu) {
    const rama = entrada.ramas?.find((r) => dentroDe(ruta, r.href));
    if (rama || (!entrada.ramas && dentroDe(ruta, entrada.href))) return { entrada, rama };
  }
  return {};
}
