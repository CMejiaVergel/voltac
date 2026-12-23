#!/usr/bin/env bash
# Ejecuta algo con el usuario y el entorno del servicio, nunca como root.
exec runuser -u voltac-reuniones -- env -i \
  HOME=/var/lib/voltac-reuniones USER=voltac-reuniones LANG=C.UTF-8 TERM="${TERM:-xterm}" TZ=America/Bogota \
  PATH=/opt/node-24/bin:/usr/bin:/bin "$@"
