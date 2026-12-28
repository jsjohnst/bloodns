#!/usr/bin/env bash
# Tries a built server in each of its modes: Live, from a fresh database, over UDP, TCP and HTTP; Static, from zone
# files; and Fleet, where a node must get the zones, get a change, and answer on without its manager.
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
trap 'kill $(jobs -p) 2>/dev/null || true; rm -rf "$work"' EXIT

fail() {
  echo "FAILED: $1" >&2
  cat "$work/log" >&2
  exit 1
}

# Waits until the server with this admin port is ready.
ready() {
  for _ in $(seq 50); do
    if curl -fsS -o /dev/null "http://127.0.0.1:$1/healthz" 2>/dev/null; then return; fi
    sleep 0.1
  done
  fail "nothing is ready on port $1"
}
post() {
  curl -fsS -o /dev/null "http://127.0.0.1:$admin_port/api/$1" -H 'X-Requested-By: smoke test' -H 'Content-Type: application/json' -d "$2" || fail "$1 was refused"
}
ready "$admin_port"

ask() { dig @127.0.0.1 -p "$dns_port" +short +time=2 +tries=2 "$@"; }
[ "$(ask example.com A)" = 192.0.2.80 ] || fail "wrong answer over UDP"
[ "$(ask +tcp example.com MX)" = "10 mail.example.com." ] || fail "wrong answer over TCP"
curl -fsS "http://127.0.0.1:$admin_port/api/status" | grep -q '"zones":2' || fail "wrong status"
page=$(curl -fsS "http://127.0.0.1:$admin_port/zones")
script=$(grep -oE '/assets/client-[^"]+\.js' <<<"$page" | head -1)
curl -fsS -o /dev/null "http://127.0.0.1:$admin_port$script" || fail "a page lacks its script"

stop() { kill -TERM "$1"; wait "$1" || fail "the server did not stop cleanly"; }
stop "$server"
echo "ok: Live"

"$binary" --zones examples/zones --listen "127.0.0.1:$dns_port" --admin "127.0.0.1:$admin_port" 2>"$work/log" &
server=$!
ready "$admin_port"
[ "$(ask example.com A)" = 192.0.2.80 ] || fail "wrong answer from zone files"
curl -fsS "http://127.0.0.1:$admin_port/zones" | grep -q '"mode":"static"' || fail "the admin page is missing"
stop "$server"
echo "ok: Static"

fleet_port=${FLEET_PORT:-18055} node_admin_port=${NODE_ADMIN_PORT:-18054}
"$binary" --db "$work/zones.db" --new-node ns1 >"$work/ns1.key"
"$binary" --db "$work/zones.db" --fleet "127.0.0.1:$fleet_port" --listen none --admin "127.0.0.1:$admin_port" 2>"$work/log" &
server=$!
"$binary" --join "localhost:$fleet_port" --join-key-file "$work/ns1.key" --listen "127.0.0.1:$dns_port" --admin "127.0.0.1:$node_admin_port" 2>>"$work/log" &
node=$!
ready "$node_admin_port"
[ "$(ask example.com A)" = 192.0.2.80 ] || fail "wrong answer from a node"
post records '{"origin": "example.com", "remove": [], "add": [{"name": "smoke", "ttl": 60, "record_type": "A", "data": "192.0.2.99"}], "dry_run": false}'
for _ in $(seq 30); do [ "$(ask smoke.example.com A)" = 192.0.2.99 ] && break; sleep 0.1; done
[ "$(ask smoke.example.com A)" = 192.0.2.99 ] || fail "a change did not reach the node"
curl -fsS "http://127.0.0.1:$admin_port/api/nodes" | grep -q '"state":"synced"' || fail "the manager does not see the node"
stop "$server"
[ "$(ask smoke.example.com A)" = 192.0.2.99 ] || fail "the node does not answer without its manager"
stop "$node"
echo "ok: Fleet"
