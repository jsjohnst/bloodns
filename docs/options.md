# Options and signals

`bloodns --help` prints a short form of this page.

## Zones

| Option | Default | Meaning |
| --- | --- | --- |
| `--zones DIR` | `zones` | directory of zone files |
| `--db FILE` | | keep the zones in this SQLite database instead; see [Database](database.md) |
| `--seed` | | at startup, copy in zone files for zones the database lacks |
| `--overwrite` | | at startup, copy in every zone file, replacing zones the database has |
| `--no-reverse` | | leave [reverse records](database.md#reverse-records) alone when addresses change |
| `--resolver ADDR` | the system's | ask this resolver about the targets of [ALIAS records](zones.md#alias-records) |

`--seed`, `--overwrite` and `--no-reverse` need `--db`.

## DNS

| Option | Default | Meaning |
| --- | --- | --- |
| `--listen ADDR` | `127.0.0.1:5300` | DNS address, for both UDP and TCP; `none` with `--fleet` and without `--notify`, to leave DNS to the nodes |
| `--rate-limit N` | `20` | send each client network at most this many of the same UDP reply a second, `0` for no limit; see [Forged addresses](security.md#forged-addresses) |
| `--signatures N` | `200000`, or `2000000` on a node | how many [DNSSEC](dnssec.md) signatures to keep in memory; each takes about 350 bytes |
| `--update-keys FILE` | | also accept the keys in this file, for [dynamic updates](dynamic-dns.md), which need `--db`, and [zone transfers](secondaries.md) |
| `--notify TARGETS` | | tell these [secondaries](secondaries.md) when a zone changes, as `[KEY@]ADDR` with commas between |
| `--dyndns ADDR` | | take addresses from [routers](dynamic-dns.md#routers) over HTTP here; needs `--db` |

## Admin interface

| Option | Default | Meaning |
| --- | --- | --- |
| `--admin ADDR` | `127.0.0.1:8053` | admin interface address |
| `--admin-login FILE` | | let only those whom this file lists into the admin interface; see [Login](admin.md#login) |

## Fleet

| Option | Default | Meaning |
| --- | --- | --- |
| `--fleet ADDR` | | be the manager of a [fleet](fleet.md), whose nodes connect to this address; needs `--db` |
| `--join HOST:PORT` | | be a node: serve the zones of the manager there from memory |
| `--join-key-file FILE` | | the key of this node; or put the key itself in the environment variable `BLOODNS_JOIN_KEY` |

A node also takes `--listen`, `--admin` (for `/healthz` and `/metrics`), `--rate-limit`, `--signatures`, `--resolver` and `--verbose`. Everything else belongs to the manager.

## Backups

| Option | Default | Meaning |
| --- | --- | --- |
| `--backup-dir DIR` | | [back up](backups.md) every zone to zone files in this directory |
| `--backup-every TIME` | `1d` | time between backups, such as `12h` |
| `--backup-keep N` | `14` | how many backups to keep |

`--backup-every` and `--backup-keep` need `--backup-dir`.

## Log

| Option | Default | Meaning |
| --- | --- | --- |
| `--verbose` | | also log dropped TCP clients and replies that could not be sent |

## Do one thing and exit

| Option | What it does |
| --- | --- |
| `--check` | check the zone files in `--zones` and report problems (status 1 if any is broken) |
| `--hash-password` | ask for a password and print its line for the [login file](admin.md#login) |
| `--new-token NAME` | make an [API token](admin.md#tokens-for-programs), show it, and print its line for the login file |
| `--new-node NAME` | add a node to the [fleet](fleet.md) in `--db`, and print its key; the manager may be running |
| `--read-only` | with `--new-token`: a token that can change nothing |
| `--restore-keys FILE` | ask for the admin password and put the [DNSSEC keys](dnssec.md#back-up-and-restore-the-keys) from this backup file into `--db` |
| `--help`, `--version` | |

## Environment variables

These stand in for options, and an option on the command line wins over them. The container image sets three of them, so that you need not repeat the addresses there:

| Variable | Option | In the image |
| --- | --- | --- |
| `BLOODNS_ZONES` | `--zones` | `/etc/bloodns/zones` |
| `BLOODNS_DB` | `--db` | |
| `BLOODNS_LISTEN` | `--listen` | `0.0.0.0:5300` |
| `BLOODNS_ADMIN` | `--admin` | `0.0.0.0:8053` |
| `BLOODNS_FLEET` | `--fleet` | |
| `BLOODNS_JOIN` | `--join` | |
| `BLOODNS_JOIN_KEY_FILE` | `--join-key-file` | |
| `BLOODNS_JOIN_KEY` | none: the key itself | |

## Signals

| Signal | Effect |
| --- | --- |
| `SIGHUP` | reload every zone file, and pick up added and removed ones; with `--db`, read the database again; also reads the admin login and update key files again. A node ignores it |
| `SIGUSR1` | log the query totals |
| `SIGINT`, `SIGTERM` | stop |
