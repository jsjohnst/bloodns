# bloodns

bloodns is an authoritative DNS server. It publishes your domains from zone files, from a database with a web interface, or from a group of servers run by one manager.

[Website](https://jsjohnst.github.io/bloodns/) · [Get started](docs/getting-started.md) · [Documentation](docs/README.md)

![The overview of the web interface, with totals and charts of the traffic](docs/images/overview.webp)

## Three ways to run it

| | Zones live in | Use it for |
| --- | --- | --- |
| **Static** | zone files that you edit | zones kept in Git or made by another tool; needs nothing but the files |
| **Live** | an SQLite file | editing in the browser, an API, dynamic updates and DNSSEC, in a single container |
| **[Fleet](docs/fleet.md)** | one manager, and the memory of up to 32 nodes | several DNS servers that are managed in one place, and go on answering without the manager |

They are the same program with other options, and you can move from one to the next. [Compare them](docs/README.md#three-ways-to-run-it).

## Features

- **Editing** in the browser or over an [HTTP API](docs/api.md). Every change is checked before it is served, and kept in a [history](docs/database.md#history-and-undo) from which it can be undone.
- **[DNSSEC](docs/dnssec.md)** signing, with signatures that renew themselves.
- **[Dynamic updates](docs/dynamic-dns.md)** with TSIG keys, and Dynamic DNS for routers.
- **[Zone transfers](docs/secondaries.md)** to and from other servers, tested with BIND and Knot.
- **[Fleet](docs/fleet.md)**: changes reach every node within milliseconds, over encrypted connections, and the web interface shows how each node is doing.
- **[Monitoring](docs/monitoring.md)**: live queries, charts, Prometheus metrics, alert rules and a Grafana dashboard.
- **[Backups](docs/backups.md)** as standard zone files.

It answers for your own zones only, and is not a resolver. It is written in the [Blood](https://blood-lang.org) programming language.

> [!WARNING]
> bloodns is young, and Blood itself is [early pre-alpha](https://github.com/anomalyco/blood#readme) and says not to use it in production. Use bloodns at home, in a lab or to learn, and read [Going public](docs/security.md) before you expose it to a network.

## Try it

On a Mac with Apple silicon and [Homebrew](https://brew.sh), in an [Apple container](https://github.com/apple/container):

```sh
brew install container
container system start          # the first time, accept the Linux kernel it offers

git clone https://github.com/jsjohnst/bloodns.git
cd bloodns
container build --memory 8g -t bloodns -f Containerfile .
container run -d --name bloodns \
  -v "$PWD/examples/zones:/etc/bloodns/zones" \
  -p 127.0.0.1:5300:5300/udp -p 127.0.0.1:5300:5300/tcp \
  -p 127.0.0.1:8053:8053/tcp \
  bloodns

dig @127.0.0.1 -p 5300 www.example.com
open http://127.0.0.1:8053
```

This is Static mode with the example zones, so the web interface shows them but does not edit them. To make zones of your own, or to run without a container, go on with [Get started](docs/getting-started.md). To try a manager with three nodes, run [`examples/fleet/local.sh start`](docs/fleet.md#try-it-on-a-mac).

## Documentation

| Use it | Look after it | Look it up |
| --- | --- | --- |
| [Zone files and records](docs/zones.md) | [Admin page and login](docs/admin.md) | [Options and signals](docs/options.md) |
| [Database and editing](docs/database.md) | [Backups](docs/backups.md) | [HTTP API](docs/api.md) |
| [Dynamic DNS](docs/dynamic-dns.md) | [Monitoring](docs/monitoring.md) | [Development](docs/development.md) |
| [Secondaries](docs/secondaries.md) | [Going public](docs/security.md) | |
| [DNSSEC](docs/dnssec.md) | [Troubleshooting](docs/troubleshooting.md) | |
| [Fleet](docs/fleet.md) | | |

## Contributing

Run `blood check`, `blood lint` and `blood test` after a change. [Development](docs/development.md) has the layout of the code, how to work on the docs, and where to learn Blood.

## License

[MIT](LICENSE)
