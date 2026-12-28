# ESTADO — voltac\plataforma-voltac

> Bitácora para retomar el trabajo con un asistente de IA. Léela al empezar; actualízala al terminar.
> Instrucciones generales: `Desktop\VOLTAC_DEV\AGENTS.md`.

## Resumen
_(Qué es el proyecto en 2-3 líneas. Completar en la primera sesión.)_

## Estado actual
- Fase / versión:
- En producción: https://voltac.com.co. Desde 2026-12-26 el servidor corre `feat/web-quantycs` (2d42f59 desde el 28 de diciembre, con el panel rediseñado, cambios de funciones en los demás módulos y el editor de noticias nuevo), que incluye `feat/web-narrativa`, `feat/web-interfaz`, `main` y todo el código de `feat/meetings` (hasta ad62620; lo posterior son notas). La rama del sitio público cambia a menudo: antes de desplegar, mirar cuál corre con `git branch --show-current` en `/var/www/voltac-systems`.
- **Antes de desplegar desde aquí: unir `origin/feat/web-quantycs` a esta rama** (solo choca `ESTADO.md`; conservar las dos notas). Si no, el sitio público y el panel vuelven a una versión anterior.
- `apps/systems/src/app/(sitio)`, `apps/systems/src/components/sitio` y `apps/systems/src/content` los trabaja otra sesión: no editarlos desde aquí.
- El panel tiene estilo nuevo (clases `pnl-…`, reglas en `apps/systems/src/components/panel`). En Meetings solo cambió lo visual. Las tablas y ventanas nuevas deben usar esas clases para verse bien en celular; está explicado en el `ESTADO.md` de `feat/web-quantycs`.
- En `feat/web-quantycs`, las acciones de servidor nuevas comprueban el rol con `conPermiso("/admin/…")` (`packages/core/src/permiso.ts`), y hay piezas compartidas: `dialogos.tsx`, `piezas.tsx`, `fechas.ts` y `texto.ts`. Pendiente aquí, al unirla: cambiar por `dialogos.tsx` los dos `window.confirm` de Meetings (`Meetings.tsx` y `Sala.tsx`).
- 2026-12-26: Meetings probado con el código de esa rama y datos temporales (acta, pendientes al calendario, mover fecha, rehacer y borrar): funciona.
- `npm run build` de Systems corre primero `scripts/estilos-repetidos.mjs` y se detiene si una clase CSS tiene reglas en dos grupos de páginas del sitio público.
- **2026-12-28: el asistente no entró a la mentoría de las 11:00.** Pidió entrar a las 10:59, nadie lo admitió, Meet lo devolvió a la portada, volvió a pedir entrada y desistió a las 11:14 (`ESPERA_SALA_MIN`, 15). La reunión iba hasta las 11:55 y no estaba en el calendario de su cuenta. Sin transcripción. Mejora posible: seguir pidiendo entrada hasta la hora de fin y avisar al dueño.
- El formulario del sitio acepta solo teléfono: en ese caso `quotes.email` guarda el texto «No dejó correo». Hoy el panel solo lo muestra, busca y exporta; si algo llega a escribir a ese correo, debe saltarse ese valor.
- Funciona: 
- Roto / pendiente: 

## Siguiente paso
Usar el asistente en una reunión de Meet con varias personas reales, cada una en su cuenta, y probar el chat del panel en producción; después Teams y Zoom. Si va bien, coordinar con `feat/web-quantycs` la fusión en `main` y volver el servidor a `main`.

## Decisiones tomadas
- 

## Cómo arrancar
```bash
npm install
# ver README.md
```

## Bitácora
### 2026-12-23 — Módulo Meetings (rama `feat/meetings`)
- Meet lo marca «parece ser un bot» en la sala de espera: se admite desde Personas > tres puntos > Admitir ingreso.
- El panel reconoce como una sola la reunión escrita a mano y la que llega por invitación.
- Calendario cada 30 s; sale 45 s después de quedarse solo (contador de Meet) o con «Sacar al asistente». Mide tokens por reunión y el uso del plan (`/usage`, no gasta). Sin cupo o sesión de Claude la transcripción sigue y el acta espera y se reintenta cada 10 min.
- Asistente instalado en el VPS como servicio `voltac-reuniones` (`/opt/voltac-reuniones`, ver README de `agente-reuniones`). Entra como «Voltac Assistant». Probado en Meet real desde el servidor: detecta el evento al que se invita a su cuenta, entra solo, transcribe, recomienda, sale al quedarse solo y hace el acta con sus pendientes.
- Meet rechaza a invitados sin cuenta en navegador automatizado: el asistente necesita sesión de Google.
- Panel desplegado en el VPS. Copias de lo anterior: compilación en `/root/voltac-systems-next-bedfc17`; datos de antes del editor de noticias en `/root/voltac-datos-4ac33de`. Para volver: en `/var/www/voltac-systems`, `git switch --detach bedfc17`, sustituir `apps/systems/.next` por la copia y `pm2 restart voltac-systems`. La base solo ganó columnas: no hace falta restaurar los datos, y hacerlo borraría lo registrado después. No usar la copia `c20050c`: es anterior al sitio nuevo.
- Panel `/admin/meetings` + agente local `agente-reuniones/` (ver su README).
- Decisiones: transcripción por los subtítulos de la plataforma (el PC no da para Whisper en vivo y así salen los nombres);
  Claude por suscripción con el CLI oficial, sin clave de API; calendario por iCal secreto; datos en `reuniones.db`.
- Corregida una carrera en `getDB()`: dos consultas en frío daban "database sys is already in use".
- Probado en un Meet real con una sola cuenta y voz sintética, con Claude real: subtítulos, recomendaciones, chat, acta y pendientes. Se corrigió el menú nuevo de subtítulos de Meet, la lista de participantes y la repetición de texto. **Sin probar:** varias personas hablando, sala de espera con anfitrión, Teams y Zoom.
### 2026-09-30 — Migración
- Movido desde `G:\My Drive\VOLTAC_SYSTEMS\VOLTAC\Website` a `VOLTAC_DEV\voltac\plataforma-voltac` (fuera de Google Drive).
- `node_modules` y `.next` no se copiaron: correr `npm install`.
- Revisar `.env` y rutas absolutas viejas (ver `_migracion\logs\*-rutas-viejas.txt`).
