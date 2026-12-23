# ESTADO — voltac\plataforma-voltac

> Bitácora para retomar el trabajo con un asistente de IA. Léela al empezar; actualízala al terminar.
> Instrucciones generales: `Desktop\VOLTAC_DEV\AGENTS.md`.

## Resumen
_(Qué es el proyecto en 2-3 líneas. Completar en la primera sesión.)_

## Estado actual
- Fase / versión:
- En producción: (URL o "no")
- Funciona: 
- Roto / pendiente: 

## Siguiente paso
Entrar con el asistente a una llamada real de Meet y ajustar `agente-reuniones/src/plataformas.mjs` si hace falta; después Teams y Zoom.

## Decisiones tomadas
- 

## Cómo arrancar
```bash
npm install
# ver README.md
```

## Bitácora
### 2026-12-23 — Módulo Meetings (rama `feat/meetings`)
- Panel `/admin/meetings` + agente local `agente-reuniones/` (ver su README).
- Decisiones: transcripción por los subtítulos de la plataforma (el PC no da para Whisper en vivo y así salen los nombres);
  Claude por suscripción con el CLI oficial, sin clave de API; calendario por iCal secreto; datos en `reuniones.db`.
- Corregida una carrera en `getDB()`: dos consultas en frío daban "database sys is already in use".
- Probado con reunión simulada. **Sin probar:** llamadas reales de Meet, Teams y Zoom, y respuestas reales de Claude.
### 2026-09-30 — Migración
- Movido desde `G:\My Drive\VOLTAC_SYSTEMS\VOLTAC\Website` a `VOLTAC_DEV\voltac\plataforma-voltac` (fuera de Google Drive).
- `node_modules` y `.next` no se copiaron: correr `npm install`.
- Revisar `.env` y rutas absolutas viejas (ver `_migracion\logs\*-rutas-viejas.txt`).
