#!/usr/bin/env bash
# Starts a built server with a fresh database, and asks it over UDP, TCP and HTTP.
# Usage: scripts/smoke-test.sh BINARY
set -euo pipefail

binary=$(realpath "$1")
cd "$(dirname "$0")/.."
dns_port=${DNS_PORT:-15300}
admin_port=${ADMIN_PORT:-18053}
work=$(mktemp -d)
"$binary" --db "$work/zones.db" --seed --zones examples/zones \
  --listen "127.0.0.1:$dns_port" --admin "127.0.0.1:$admin_port" 2>"$work/log" &
server=$!
trap 'kill "$server" 2>/dev/null || true; rm -rf "$work"' EXIT

fail() {
  echo "FAILED: $1" >&2
  cat "$work/log" >&2
  exit 1
}

for _ in $(seq 50); do
  if curl -fsS -o /dev/null "http://127.0.0.1:$admin_port/healthz" 2>/dev/null; then break; fi
  sleep 0.1
done
kill -0 "$server" 2>/dev/null || fail "the server did not start"

ask() { dig @127.0.0.1 -p "$dns_port" +short +time=2 +tries=2 "$@"; }
[ "$(ask example.com A)" = 192.0.2.80 ] || fail "wrong answer over UDP"
[ "$(ask +tcp example.com MX)" = "10 mail.example.com." ] || fail "wrong answer over TCP"
curl -fsS "http://127.0.0.1:$admin_port/api/status" | grep -q '"zones":2' || fail "wrong status"
page=$(curl -fsS "http://127.0.0.1:$admin_port/zones")
script=$(grep -oE '/assets/client-[^"]+\.js' <<<"$page" | head -1)
curl -fsS -o /dev/null "http://127.0.0.1:$admin_port$script" || fail "a page lacks its script"

kill -TERM "$server"
wait "$server" || fail "the server did not stop cleanly"
echo "ok: smoke test"
