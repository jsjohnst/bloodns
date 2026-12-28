# Development

## The code

| Directory | Holds |
| --- | --- |
| `dns/` | names, records, reading and writing messages, and signatures |
| `zones/` | the zone file parser, answering from a zone, editing, and the set of zones, from files or the database |
| `dnssec/` | keys, signatures and the proofs that a name does not exist |
| `server/` | the UDP and TCP servers, dynamic updates, metrics and signals |
| `fleet/` | the manager and the nodes of a fleet, and the encrypted connection between them |
| `monitoring/` | files for Prometheus and Grafana |
| `admin/` | the admin API, and what each page of the web interface shows |
| `web/` | the pages of the web interface, in TypeScript |
| `tools/`, `scripts/` | what builds and tests all this |
| `docs/` | this manual and the website |

Tests sit beside the code in `*_tests.blood` files. After a change, run:

```sh
blood test
blood check
blood lint
```

GitHub runs these on every pull request, and then builds the server and tries it in all three modes with `scripts/smoke-test.sh`. To do the same here, run `scripts/smoke-test.sh build/bloodns` after a build.

[`AGENTS.md`](https://github.com/jsjohnst/bloodns/blob/main/AGENTS.md) has the same advice for coding agents.

## The web interface

The pages are [SolidJS](https://solidjs.com) components in `web/src/`, connected to the server by [blood-solidjs](https://github.com/jsjohnst/blood-solidjs). A handler in `admin/admin.blood` names a page and gives it a struct from `admin/pages.blood`, and the page gets that as typed props:

```blood
fn server_page(authorization: Option<str>, cookie: Option<str>) -> http.Response {
    solid.page("Server", server_page(info, shell_for(zone_facts(), info, authorization, cookie)))
}
```

An open page asks for its own address again every two seconds, or every second on the Fleet page, and redraws what is different. Changes go through the [HTTP API](api.md), like those of any other client.

After you change something in `web/`, or a struct that a page shows, build the pages. This needs Node.js 22.12 or newer:

```sh
scripts/build-web.sh
```

It writes the TypeScript types to `web/src/props.ts` and the built files to `admin/web_files.blood`. Both are committed, so that building the server needs only Blood and the program needs no files beside it. CI builds them again and fails if they differ.

- Solid here is version 2, which differs a lot from 1. Read `web/node_modules/solid-js/CHEATSHEET.md` first.
- Pages are rendered in the browser only. blood-solidjs can also render them in the server, but a fault in its JavaScript engine would then stop DNS as well.
- The server's `Content-Security-Policy` refuses inline scripts and styles, so don't write a fixed `style` attribute.

## How a fleet stays in step

`fleet/` is small enough to read in one go:

- `noise.blood` is the encryption, tested with published vectors, and `link.blood` cuts messages into encrypted frames.
- `gate.blood` holds callers until they have said the first words of the handshake, so that strangers do not take the places of nodes.
- `sync.blood` says what is sent: whole zones at first, and then the records that went in and out. The node puts all changes of one round in force at once. Each zone comes with a digest of the result; if a node ends up with something else, it hangs up, calls again and gets that zone whole.
- `manager.blood` waits for the next set of zones, sends each node what is new to it, and waits for it to say that it serves them. If a node is slow, several changes become one round.
- `node.blood` calls the manager, serves the zones it got, and drops those that have expired.
- `fleet.blood` keeps the keys in the database and the latest report of each node in memory.

## This manual

It is the Markdown in `docs/`, and the site is built from it by GitHub Pages. `docs/_data/nav.yml` lists the pages in order. Every pull request that touches it builds the site and checks its links. The screenshots in `docs/images/` show a server with sample zones, in a light and a dark version each.

## Learn Blood

- [blood-lang.org](https://blood-lang.org): the project's website.
- [Get started](https://github.com/anomalyco/blood#get-started): install Blood and make a first project.
- [The guide](https://github.com/anomalyco/blood/blob/HEAD/docs/guide/README.md): the language, topic by topic.
- [Examples](https://github.com/anomalyco/blood/blob/HEAD/examples/README.md): complete programs to read and run.
- [Style guide](https://github.com/anomalyco/blood/blob/HEAD/docs/style.md): how idiomatic Blood is written.
- [Libraries](https://github.com/anomalyco/blood/tree/HEAD/pkg): Blood's own packages. This server uses [`http`](https://github.com/anomalyco/blood/tree/HEAD/pkg/http), [`log`](https://github.com/anomalyco/blood/tree/HEAD/pkg/log), [`sql`](https://github.com/anomalyco/blood/tree/HEAD/pkg/sql) and [`metrics`](https://github.com/anomalyco/blood/tree/HEAD/pkg/metrics).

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
| services and layers, which let tests replace the network, files and clock | [`zones/catalog.blood`](https://github.com/jsjohnst/bloodns/blob/main/zones/catalog.blood), [`server/server_tests.blood`](https://github.com/jsjohnst/bloodns/blob/main/server/server_tests.blood) | `blood guide effects` |
| tasks, scopes, cancellation and time limits | [`server/run.blood`](https://github.com/jsjohnst/bloodns/blob/main/server/run.blood), [`server/tcp.blood`](https://github.com/jsjohnst/bloodns/blob/main/server/tcp.blood) | `blood guide concurrency` |
| typed failures with `fails`, `catch` and `??` | [`zones/zone_file.blood`](https://github.com/jsjohnst/bloodns/blob/main/zones/zone_file.blood) | `blood guide effects` |
| SQL with typed rows, transactions and migrations | [`zones/store.blood`](https://github.com/jsjohnst/bloodns/blob/main/zones/store.blood) | `blood show --docs sql.Db` |
| an HTTP API generated by `@derive` | [`admin/admin.blood`](https://github.com/jsjohnst/bloodns/blob/main/admin/admin.blood) | `blood show --docs http.Api` |

For DNS itself, see [RFC 1034](https://www.rfc-editor.org/rfc/rfc1034) (concepts) and [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035) (messages and zone files).
