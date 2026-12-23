# ESTADO — voltac\plataforma-voltac

> Bitácora para retomar el trabajo con un asistente de IA. Léela al empezar; actualízala al terminar.
> Instrucciones generales: `Desktop\VOLTAC_DEV\AGENTS.md`.

## Resumen
_(Qué es el proyecto en 2-3 líneas. Completar en la primera sesión.)_

## Estado actual
- Fase / versión:
- En producción: https://voltac.com.co. Desde 2026-12-23 el servidor corre la rama `feat/meetings`, no `main`; solo se reconstruyó Systems. Falta fusionarla cuando se dé por buena.
- Funciona: 
- Roto / pendiente: 

## Siguiente paso
Poner la clave del agente en `agente-reuniones/.env`, abrir `Abrir-Asistente.bat` y usarlo en una reunión de Meet con varias personas; después probar Teams y Zoom y ajustar `agente-reuniones/src/plataformas.mjs` si hace falta.

## Decisiones tomadas
- 

## Cómo arrancar
```bash
npm install
# ver README.md
```

## Bitácora
### 2026-12-23 — Módulo Meetings (rama `feat/meetings`)
- Desplegado en el VPS. Para volver atrás: `git switch main` en `/var/www/voltac-systems`, sustituir `apps/systems/.next` por `/root/voltac-systems-next-1b76851` y `pm2 restart voltac-systems`.
- Panel `/admin/meetings` + agente local `agente-reuniones/` (ver su README).
- Decisiones: transcripción por los subtítulos de la plataforma (el PC no da para Whisper en vivo y así salen los nombres);
  Claude por suscripción con el CLI oficial, sin clave de API; calendario por iCal secreto; datos en `reuniones.db`.
- Corregida una carrera en `getDB()`: dos consultas en frío daban "database sys is already in use".
- Probado en un Meet real con una sola cuenta y voz sintética, con Claude real: subtítulos, recomendaciones, chat, acta y pendientes. Se corrigió el menú nuevo de subtítulos de Meet, la lista de participantes y la repetición de texto. **Sin probar:** varias personas hablando, sala de espera con anfitrión, Teams y Zoom.
### 2026-09-30 — Migración
- Movido desde `G:\My Drive\VOLTAC_SYSTEMS\VOLTAC\Website` a `VOLTAC_DEV\voltac\plataforma-voltac` (fuera de Google Drive).
- `node_modules` y `.next` no se copiaron: correr `npm install`.
- Revisar `.env` y rutas absolutas viejas (ver `_migracion\logs\*-rutas-viejas.txt`).
