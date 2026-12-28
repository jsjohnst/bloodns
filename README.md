# bloodns

A small authoritative DNS server written in the [Blood](https://blood-lang.org) programming language.

- Answers over UDP and TCP from zone files in the standard format (RFC 1035).
- Reloads its zones on `SIGHUP` without dropping queries. A broken file keeps its last good version in service.
- Has a web page for zone status, records, recent queries, test lookups and reloads, with JSON and Prometheus endpoints.
- Runs in an [Apple container](https://github.com/apple/container) or directly on your machine.

It does not resolve other people's names (no recursion), and offers no zone transfers, dynamic updates or DNSSEC signing.

> [!WARNING]
> This is a basic server, and Blood itself is [early pre-alpha](https://github.com/anomalyco/blood#readme) and says not to use it in production. Use this to learn and experiment, and read [Limits](#limits) before exposing it to a network.

**Contents:** [Quick start](#quick-start) · [Run it directly](#run-it-directly) · [Zone files](#zone-files) · [Signals](#signals) · [Admin interface](#admin-interface) · [Limits](#limits) · [Troubleshooting](#troubleshooting) · [Development](#development) · [Learn Blood](#learn-blood)

## Quick start

This runs the server in an Apple container. You need a Mac with Apple silicon and [Homebrew](https://brew.sh). Blood is not needed: the image build downloads it.

```sh
brew install container
container system start          # the first time, accept the Linux kernel it offers

git clone https://github.com/jsjohnst/bloodns.git
cd bloodns
container build -t bloodns -f Containerfile .
container run -d --name bloodns \
  -v "$PWD/examples/zones:/etc/bloodns/zones" \
  -p 127.0.0.1:5300:5300/udp -p 127.0.0.1:5300:5300/tcp \
  -p 127.0.0.1:8053:8053/tcp \
  bloodns
```

Ask it something, over UDP and then TCP, and open the admin page:

```sh
dig @127.0.0.1 -p 5300 www.example.com
dig @127.0.0.1 -p 5300 +tcp example.com MX
open http://127.0.0.1:8053
```

After editing a zone file:

```sh
container kill --signal HUP bloodns
container logs bloodns
```

To stop, restart or remove the server:

```sh
container stop bloodns
container start bloodns
container rm bloodns           # once it is stopped
```

To serve real clients, publish the standard port instead: `-p 53:5300/udp -p 53:5300/tcp`.

**The admin interface has no login.** Publish its port on `127.0.0.1` only, as above. Other containers on the same container network, and your Mac, can also reach it at the container's own address. It answers only to an IP address or `localhost` in the URL, so that a hostile web page cannot reach it under a name of its own.

## Run it directly

Install Blood 0.0.25 or newer, following its [installation steps and platform requirements](https://github.com/anomalyco/blood#get-started). `package.blood` pins the compiler version, and Blood downloads that one if yours differs. Then, in a clone of this repository:

```sh
mkdir -p build
blood build -o build/bloodns
./build/bloodns --zones examples/zones
```

In another terminal, `dig @127.0.0.1 -p 5300 www.example.com` and <http://127.0.0.1:8053> work as above. Ctrl-C stops the server. This has been tested on macOS; the container runs the arm64 Linux build.

| Option | Default | Meaning |
| --- | --- | --- |
| `--zones DIR` | `zones` | directory of zone files |
| `--listen ADDR` | `127.0.0.1:5300` | DNS address, for both UDP and TCP |
| `--admin ADDR` | `127.0.0.1:8053` | admin interface address |
| `--check` | | check the zone files, report problems and exit (status 1 if any is broken) |
| `--verbose` | | also log dropped TCP clients and replies that could not be sent |

## Zone files

Each `*.zone` file in the directory is one zone in the standard master format (RFC 1035). The file name gives the origin, so `example.com.zone` serves `example.com`; an `$ORIGIN` line before the SOA overrides it. `$TTL`, `$INCLUDE`, parentheses, comments, wildcards, TTL units such as `1h30m` and unknown types (`TYPE999 \# 2 abcd`, RFC 3597) work. Record types with their own syntax are A, AAAA, NS, CNAME, DNAME, PTR, SOA, MX, TXT, SRV and CAA.

A DNAME (RFC 6672) moves everything below a name: with `old DNAME new`, `www.old` answers as `www.new`. The name itself does not move, and nothing else may exist below it.

A small zone, `example.com.zone`:

```dns
$TTL 1h
@    IN SOA  ns1 hostmaster 2026122701 2h 30m 2w 5m
     IN NS   ns1
     IN MX   10 mail
ns1  IN A    192.0.2.1
mail IN A    192.0.2.25
www  IN A    192.0.2.80
```

A zone needs one SOA record and at least one NS record at its top. Check your files before reloading with `./build/bloodns --check --zones DIR`. [`examples/zones`](examples/zones) has a fuller zone and a reverse one.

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

## Troubleshooting

- **The published ports reset or time out, but the container's own address works.** macOS is probably blocking Apple's port forwarder, and `container system logs` shows `No route to host`. Look for `container` under System Settings > Privacy & Security > Local Network. Meanwhile, use the address in the IP column of `container list`, for example `dig @192.168.64.4 -p 5300 www.example.com`.
- **Queries get `REFUSED`.** No loaded zone holds that name. The admin page lists the zones and any file that did not load.
- **The admin page answers `wrong_host`.** Open it by IP address or as `localhost`.
- **`container run` says the name exists.** Run `container start bloodns`, or remove the old one first.

## Development

| Directory | Holds |
| --- | --- |
| `dns/` | names, records, and reading and writing messages |
| `zones/` | the zone file parser, answering from a zone, and the set of loaded zones |
| `server/` | the UDP and TCP servers, metrics, signals and startup |
| `admin/` | the admin API and page |

Tests sit beside the code in `*_tests.blood` files. After a change, run:

```sh
blood test
blood check
blood lint
```

[`AGENTS.md`](AGENTS.md) has the same advice for coding agents.

## Learn Blood

- [blood-lang.org](https://blood-lang.org): the project's website.
- [Get started](https://github.com/anomalyco/blood#get-started): install Blood and make a first project.
- [The guide](https://github.com/anomalyco/blood/blob/HEAD/docs/guide/README.md): the language, topic by topic.
- [Examples](https://github.com/anomalyco/blood/blob/HEAD/examples/README.md): complete programs to read and run.
- [Style guide](https://github.com/anomalyco/blood/blob/HEAD/docs/style.md): how idiomatic Blood is written.
- [Libraries](https://github.com/anomalyco/blood/tree/HEAD/pkg): Blood's own packages. This server uses [`http`](https://github.com/anomalyco/blood/tree/HEAD/pkg/http), [`log`](https://github.com/anomalyco/blood/tree/HEAD/pkg/log) and [`metrics`](https://github.com/anomalyco/blood/tree/HEAD/pkg/metrics).

The compiler carries its own manual, which always matches the version you have:

```sh
blood guide                # the basics
blood guide list           # every topic
blood guide std            # standard library signatures
blood show --docs std.sys.Net
```

These parts of this server show Blood features at work:

| To see | Read | Then |
| --- | --- | --- |
| services and layers, which let tests replace the network, files and clock | [`zones/catalog.blood`](zones/catalog.blood), [`server/server_tests.blood`](server/server_tests.blood) | `blood guide effects` |
| tasks, scopes, cancellation and time limits | [`server/run.blood`](server/run.blood), [`server/tcp.blood`](server/tcp.blood) | `blood guide concurrency` |
| typed failures with `fails`, `catch` and `??` | [`zones/zone_file.blood`](zones/zone_file.blood) | `blood guide effects` |
| an HTTP API generated by `@derive` | [`admin/admin.blood`](admin/admin.blood) | `blood show --docs http.Api` |

For DNS itself, see [RFC 1034](https://www.rfc-editor.org/rfc/rfc1034) (concepts) and [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035) (messages and zone files).

## License

[MIT](LICENSE)
