#!/bin/sh
# Runs a whole fleet on one Mac, to try it out: a manager with the admin interface, and three nodes that answer DNS on
# ports 5301, 5302 and 5303. Build the image first, as docs/getting-started.md says.
#
#   examples/fleet/local.sh start
#   examples/fleet/local.sh stop      # also deletes the zones of this fleet
#
# IMAGE, ADMIN_PORT, FLEET_PORT and DNS_PORT (the port before that of the first node) can be set to other values.
set -eu
IMAGE=${IMAGE:-bloodns} ADMIN_PORT=${ADMIN_PORT:-8063} DNS_PORT=${DNS_PORT:-5300} FLEET_PORT=${FLEET_PORT:-8055}
FLEET=bloodns-fleet NODES="1 2 3"
run_once() { container run --progress none --rm -v $FLEET:/var/lib/bloodns "$@"; }

stop() {
  for name in $FLEET-ns1 $FLEET-ns2 $FLEET-ns3 $FLEET-manager; do
    container stop "$name" >/dev/null 2>&1 || true
    container rm "$name" >/dev/null 2>&1 || true
  done
  container volume rm $FLEET >/dev/null 2>&1 || true
}

start() {
  container volume create $FLEET >/dev/null
  run_once --user root --entrypoint /bin/chown "$IMAGE" bloodns /var/lib/bloodns
  # Each node needs a key. In a real fleet, make them on the Fleet page.
  for i in $NODES; do
    eval "key$i=\$(run_once $IMAGE --db /var/lib/bloodns/bloodns.db --new-node ns$i)"
  done

  # A container can get another address each time it starts, so the nodes call the Mac's own on their network.
  gateway=$(container network inspect default | sed -n 's/.*"ipv4Gateway" *: *"\([0-9.]*\)".*/\1/p')
  container run --progress none -d --name $FLEET-manager -v $FLEET:/var/lib/bloodns \
    -v "$(cd "$(dirname "$0")/../zones" && pwd):/etc/bloodns/zones" \
    -p "127.0.0.1:$ADMIN_PORT:8053/tcp" -p "$gateway:$FLEET_PORT:8055/tcp" \
    "$IMAGE" --db /var/lib/bloodns/bloodns.db --seed --fleet 0.0.0.0:8055 --listen none >/dev/null
  for i in $NODES; do
    port=$((DNS_PORT + i))
    eval "key=\$key$i"
    container run --progress none -d --name $FLEET-ns$i --read-only -e BLOODNS_JOIN_KEY="$key" \
      -p "127.0.0.1:$port:5300/udp" -p "127.0.0.1:$port:5300/tcp" \
      "$IMAGE" --join "$gateway:$FLEET_PORT" >/dev/null
  done
  echo "Admin interface: http://127.0.0.1:$ADMIN_PORT/fleet"
  echo "Try a node:      dig @127.0.0.1 -p $((DNS_PORT + 1)) www.example.com"
}

case "${1:-}" in
  start) start ;;
  stop) stop ;;
  *) echo "usage: $0 start | stop" >&2; exit 2 ;;
esac
