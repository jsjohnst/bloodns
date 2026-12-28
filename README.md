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

## Install

On a Mac with Apple silicon, macOS 26 or newer, and [Homebrew](https://brew.sh). All three ways build bloodns from source and run it in an [Apple container](https://github.com/apple/container) that only your Mac can reach. Then make your first zone at <http://127.0.0.1:8053>.

### With one command

[The script](docs/install.sh) checks your Mac first and stops if something is in the way.

```sh
curl -fsSL https://jsjohnst.github.io/bloodns/install.sh | bash
```

### With your coding agent

Give it this prompt:

```text
Set up bloodns, an authoritative DNS server, on this computer.

Read https://raw.githubusercontent.com/jsjohnst/bloodns/main/docs/getting-started.md and follow it. Before you install anything, tell me what you are going to run, and ask me which domain to make a zone for (example.com is fine for a try).

Then install and start bloodns, make the zone with a www record, and check with dig that the server answers. Keep it on 127.0.0.1: do not open it to the network or change my firewall.

At the end, tell me the address of the web interface, where the data is, and how to stop and remove everything.
```

### Safe and transparent

Run each step yourself, and see what it does. [Get started](docs/getting-started.md#in-a-container) explains them.

```sh
brew install container
container system start
git clone https://github.com/jsjohnst/bloodns.git
cd bloodns
container build --memory 8g -t bloodns -f Containerfile .
container volume create bloodns-data
container run --rm --user root --entrypoint /bin/chown \
  -v bloodns-data:/var/lib/bloodns bloodns bloodns /var/lib/bloodns
container run -d --name bloodns \
  -v bloodns-data:/var/lib/bloodns \
  -p 127.0.0.1:5300:5300/udp -p 127.0.0.1:5300:5300/tcp \
  -p 127.0.0.1:8053:8053/tcp \
  bloodns --db /var/lib/bloodns/bloodns.db
open http://127.0.0.1:8053
```

[Get started](docs/getting-started.md) also covers [your first zone](docs/getting-started.md#your-first-zone), running without a container, and starting from zone files. To try a manager with three nodes, run [`examples/fleet/local.sh start`](docs/fleet.md#try-it-on-a-mac).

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
