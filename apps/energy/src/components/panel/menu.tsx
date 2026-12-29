import * as React from "react";
import type { Entrada, Rama } from "@voltac/core/panel/menu";
import { BarChart3, Calculator, CalendarDays, Eye, Globe, HardHat, Images, LayoutDashboard, MessageCircle, MessagesSquare, Newspaper, Settings, ShieldCheck, SunMedium, UserPlus, Users } from "lucide-react";

/**
 * Las secciones del panel de Voltac Energy.
 *
 * El correo, el asistente y las reuniones son de toda la empresa y se manejan en el panel de
 * Systems: dos paneles copiando los mismos buzones se pisarían.
 */

const CLIENTES: Rama[] = [
  { label: "Clientes", href: "/admin/clientes", icono: <Users size={18} /> },
  { label: "Leads", href: "/admin/leads", icono: <UserPlus size={18} /> },
  { label: "WhatsApp", href: "/admin/ia-assistant", icono: <MessageCircle size={18} /> },
];
const WEB: Rama[] = [
  { label: "Blog", href: "/admin/news", icono: <Newspaper size={18} /> },
  { label: "Proyectos publicados", href: "/admin/proyectos", icono: <Images size={18} /> },
  { label: "Visitas", href: "/admin/analytics", icono: <BarChart3 size={18} /> },
  { label: "Vista previa", href: "/admin/preview", icono: <Eye size={18} /> },
];
const AJUSTES: Rama[] = [
  { label: "General", href: "/admin/configuracion", icono: <Settings size={18} /> },
  { label: "Cuentas", href: "/admin/usuarios", icono: <ShieldCheck size={18} /> },
];

export const MENU: Entrada[] = [
  { label: "Inicio", corto: "Inicio", href: "/admin", icono: <LayoutDashboard size={20} /> },
  { label: "Proyectos", corto: "Proyectos", href: "/admin/gestion", icono: <HardHat size={20} /> },
  { label: "Calendario", corto: "Calendario", href: "/admin/calendario", icono: <CalendarDays size={20} /> },
  { label: "Clientes", corto: "Clientes", href: CLIENTES[0].href, icono: <MessagesSquare size={20} />, ramas: CLIENTES },
  { label: "Dimensionamiento", corto: "Dimensionar", href: "/admin/dimensionamiento", icono: <SunMedium size={20} /> },
  { label: "Contabilidad", corto: "Contable", href: "/admin/accounting", icono: <Calculator size={20} /> },
  { label: "Página web", corto: "Página", href: WEB[0].href, icono: <Globe size={20} />, ramas: WEB },
  { label: "Ajustes", corto: "Ajustes", href: AJUSTES[0].href, icono: <Settings size={20} />, ramas: AJUSTES },
];
