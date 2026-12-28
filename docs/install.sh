#!/usr/bin/env bash
# Builds bloodns from source and starts it in an Apple container, on this Mac only:
#   curl -fsSL https://jsjohnst.github.io/bloodns/install.sh | bash
# These are the steps of https://jsjohnst.github.io/bloodns/docs/getting-started/#in-a-container
set -euo pipefail

say() { printf '\n==> %s\n' "$1"; }
stop() { printf 'bloodns was not installed: %s\n' "$1" >&2; exit 1; }

# In a function, so that a download that breaks off runs nothing.
main() {
  local source=${BLOODNS_SOURCE:-$HOME/bloodns} repository=https://github.com/jsjohnst/bloodns.git

  # Look at everything first, before anything is changed.
  [ "$(uname -s)" = Darwin ] && [ "$(sysctl -n hw.optional.arm64 2>/dev/null)" = 1 ] ||
    stop "this script needs a Mac with Apple silicon"
  [ "$(sw_vers -productVersion | cut -d. -f1)" -ge 26 ] || stop "Apple's container needs macOS 26 or newer"
  [ "$(id -u)" != 0 ] || stop "run it as yourself, without sudo"
  command -v git >/dev/null || stop "it needs git; run: xcode-select --install"
  command -v container >/dev/null || command -v brew >/dev/null || stop "it needs Homebrew, from https://brew.sh"
  if [ -e "$source" ] && [ "$(git -C "$source" remote get-url origin 2>/dev/null)" != "$repository" ]; then
    stop "$source is something else; choose another place with BLOODNS_SOURCE=DIR"
  fi
  local port
  for port in 5300 8053; do
    if nc -z 127.0.0.1 "$port" 2>/dev/null; then stop "port $port is in use, maybe by bloodns already"; fi
  done

  if ! command -v container >/dev/null; then
    say "Installing Apple's container with Homebrew"
    brew install container </dev/null
  fi
  say "Starting the container service"
  container system start --enable-kernel-install </dev/null
  if container inspect bloodns >/dev/null 2>&1; then
    stop "there is a container named bloodns already; start it with: container start bloodns"
  fi

  say "Getting the source into $source"
  if [ -e "$source" ]; then git -C "$source" pull --ff-only; else git clone --depth 1 "$repository" "$source"; fi

  say "Building the image, which takes a few minutes"
  container build --memory 8g -t bloodns -f "$source/Containerfile" "$source" </dev/null

  say "Starting bloodns"
  if ! container volume inspect bloodns-data >/dev/null 2>&1; then container volume create bloodns-data; fi
  # A new volume belongs to root.
  container run --rm --user root --entrypoint /bin/chown \
    -v bloodns-data:/var/lib/bloodns bloodns bloodns /var/lib/bloodns </dev/null
  container run -d --name bloodns \
    -v bloodns-data:/var/lib/bloodns \
    -p 127.0.0.1:5300:5300/udp -p 127.0.0.1:5300:5300/tcp \
    -p 127.0.0.1:8053:8053/tcp \
    bloodns --db /var/lib/bloodns/bloodns.db </dev/null
  for _ in $(seq 60); do
    if curl -fs -o /dev/null http://127.0.0.1:8053/healthz; then
      say "bloodns is running. Make your first zone at http://127.0.0.1:8053"
      echo "Stop it with: container stop bloodns"
      return
    fi
    sleep 0.5
  done
  echo "bloodns was started but does not answer. Its log: container logs bloodns" >&2
  exit 1
}

main "$@"
