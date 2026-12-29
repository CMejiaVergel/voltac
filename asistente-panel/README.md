# Asistente del panel

Responde lo que se pregunta en `/admin/asistente` con la suscripción de Claude del dueño. Es de uso interno.

- **Una pregunta, un proceso.** Claude Code corre sin sesión guardada, sin ajustes, sin archivos, sin consola y sin internet. No se mezcla con ninguna otra conversación.
- **Su única herramienta es el panel**, por MCP, con una llave que nace con la pregunta y muere con la respuesta. Las herramientas leen y proponen (`apps/systems/src/lib/asistente/herramientas.ts`); lo que cambia algo lo aprueba una persona en la pantalla.
- **La memoria está en el panel** (`systems/asistente.db`). A cada pregunta le llegan las últimas seis vueltas y, de las anteriores, solo el tema.
- **Comparte con `agente-reuniones`** la instalación de Claude Code, la sesión iniciada y la clave del panel.

## Servidor

Va en `/opt/voltac-asistente` (`src/`) con el servicio `voltac-asistente-panel`.

    systemctl status voltac-asistente-panel
    journalctl -u voltac-asistente-panel -n 50
