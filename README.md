# bloodns

A small authoritative DNS server written in [Blood](https://github.com/anomalyco/blood). It answers over UDP and TCP from standard zone files, reloads them on `SIGHUP`, and has a web page for status, metrics and debugging. It does not resolve other people's names (no recursion), and offers no zone transfers, dynamic updates or DNSSEC signing.

## Run it in an Apple container

Needs Apple silicon and `brew install container`, then `container system start` once.

```sh
container build -t bloodns -f Containerfile .
container run -d --name bloodns \
  -v "$PWD/examples/zones:/etc/bloodns/zones" \
  -p 127.0.0.1:5300:5300/udp -p 127.0.0.1:5300:5300/tcp \
  -p 127.0.0.1:8053:8053/tcp \
  bloodns

dig @127.0.0.1 -p 5300 www.example.com
dig @127.0.0.1 -p 5300 +tcp example.com MX
open http://127.0.0.1:8053
```

If the published ports reset or time out while the container's own address works, macOS is blocking Apple's port forwarder, and `container system logs` shows `No route to host`. Look for `container` under System Settings > Privacy & Security > Local Network. Until that is fixed, use the address in the IP column of `container list`, for example `dig @192.168.64.4 -p 5300 www.example.com`.

After editing a zone file:

```sh
container kill --signal HUP bloodns
container logs bloodns
```

To serve real clients, publish the standard port instead: `-p 53:5300/udp -p 53:5300/tcp`.

**The admin interface has no login.** Publish its port on `127.0.0.1` only, as above. Other containers on the same container network, and your Mac, can also reach it at the container's own address. It answers only to an IP address or `localhost` in the URL, so that a hostile web page cannot reach it under a name of its own.

## Run it directly

```sh
blood build -o build/bloodns
./build/bloodns --zones examples/zones
```

| Option | Default | Meaning |
| --- | --- | --- |
| `--zones DIR` | `zones` | directory of zone files |
| `--listen ADDR` | `127.0.0.1:5300` | DNS address, for both UDP and TCP |
| `--admin ADDR` | `127.0.0.1:8053` | admin interface address |
| `--check` | | check the zone files, report problems and exit (status 1 if any is broken) |
| `--verbose` | | also log dropped TCP clients and replies that could not be sent |

## Zone files

Each `*.zone` file in the directory is one zone in the standard master format (RFC 1035). The file name gives the origin, so `example.com.zone` serves `example.com`; an `$ORIGIN` line before the SOA overrides it. `$TTL`, `$INCLUDE`, parentheses, comments, wildcards, TTL units such as `1h30m` and unknown types (`TYPE999 \# 2 abcd`, RFC 3597) work. DNAME is refused. Record types with their own syntax are A, AAAA, NS, CNAME, PTR, SOA, MX, TXT, SRV and CAA. See `examples/zones`.

## Signals

| Signal | Effect |
| --- | --- |
| `SIGHUP` | reload every zone file, and pick up added and removed ones |
| `SIGUSR1` | log the query totals |
| `SIGINT`, `SIGTERM` | stop |

If a file is broken when it is reloaded, the version loaded before stays in service, and the log and admin page say what is wrong, with the line number unless the fault is in the zone as a whole. A zone that a reload drops, because its file is gone or its `$ORIGIN` changed, is logged as a warning.

## Admin interface

| Path | What it gives |
| --- | --- |
| `/` | the web page |
| `/healthz` | `ok` while the server runs |
| `/metrics` | Prometheus metrics |
| `/api/status` | addresses, uptime, totals and the state of each zone file |
| `/api/zone?origin=example.com.` | every record of a zone |
| `/api/queries` | the last 200 queries |
| `/api/lookup?name=www.example.com&record_type=A` | the answer a client would get |
| `POST /api/reload` | reload the zones; needs an `X-Requested-By` header with any value |

The query log shows no client address for TCP, because Blood's socket library does not expose it.

## Limits

TCP serves 64 clients at once and closes each connection after 5 seconds, or 2 without a query. There is no limit per client address, because the socket library does not report one, so a determined client can still crowd out others over TCP. Put a firewall or rate limiter in front of a public server.

## Code

| Directory | Holds |
| --- | --- |
| `dns/` | names, records, and reading and writing messages |
| `zones/` | the zone file parser, answering from a zone, and the set of loaded zones |
| `server/` | the UDP and TCP servers, metrics, signals and startup |
| `admin/` | the admin API and page |

After a change, run `blood test`, `blood check` and `blood lint`.
