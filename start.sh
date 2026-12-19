#!/bin/sh
set -e

if [ -n "$TS_AUTHKEY" ]; then
  echo "[tailscale] ishga tushirilmoqda..."
  tailscaled --tun=userspace-networking --socks5-server=localhost:1055 --state=mem: >/tmp/tailscaled.log 2>&1 &
  sleep 3
  tailscale up --authkey="$TS_AUTHKEY" --hostname=poyezd-bot-render --accept-dns=false || echo "[tailscale] up xatosi"
  export PROXY_URL="${PROXY_URL:-socks5://localhost:1055}"
fi

npx prisma db push --skip-generate
exec node src/index.js
