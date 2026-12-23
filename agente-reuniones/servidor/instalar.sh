#!/usr/bin/env bash
#
# Instala o actualiza el asistente en el servidor. Se corre como root desde el
# repositorio ya actualizado:  agente-reuniones/servidor/instalar.sh
#
# No toca el .env ni la carpeta datos/ (sesiones de Google) si ya existen.
set -euo pipefail

ORIGEN="$(cd "$(dirname "$0")/.." && pwd)"
DESTINO=/opt/voltac-reuniones
CASA=/var/lib/voltac-reuniones
U=voltac-reuniones
# Lista los servicios por reiniciar sin tocarlos: el servidor es compartido.
export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=l

if ! command -v google-chrome-stable >/dev/null; then
  install -d -m 755 /etc/apt/keyrings
  curl -fsSL https://dl.google.com/linux/linux_signing_key.pub | gpg --dearmor --yes -o /etc/apt/keyrings/google-chrome.gpg
  echo "deb [arch=amd64 signed-by=/etc/apt/keyrings/google-chrome.gpg] https://dl.google.com/linux/chrome/deb/ stable main" > /etc/apt/sources.list.d/google-chrome.list
fi
apt-get update -qq
apt-get install -y -qq --no-install-recommends google-chrome-stable xvfb x11vnc novnc websockify openbox rsync fonts-liberation fonts-noto-color-emoji >/dev/null

id "$U" >/dev/null 2>&1 || useradd --system --home-dir "$CASA" --shell /usr/sbin/nologin "$U"
install -d -o "$U" -g "$U" -m 700 "$CASA"
install -d -m 755 "$DESTINO"
rsync -a --delete --chown=root:root --exclude node_modules --exclude datos --exclude .env "$ORIGEN/" "$DESTINO/"
chmod 755 "$DESTINO"/servidor/*.sh
install -d -o "$U" -g "$U" -m 700 "$DESTINO/datos"
(cd "$DESTINO" && PATH=/opt/node-24/bin:$PATH npm ci --omit=dev --no-audit --no-fund --silent)
[ -f "$DESTINO/.env" ] && chown root:"$U" "$DESTINO/.env" && chmod 640 "$DESTINO/.env"

install -m 644 "$DESTINO/servidor/voltac-reuniones.service" /etc/systemd/system/
systemctl daemon-reload
echo "Instalado en $DESTINO. Para arrancarlo: systemctl enable --now voltac-reuniones"
