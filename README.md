# bloodns

**Your own name server, with an undo button.** bloodns is an authoritative DNS server: it answers for your domains, from zone files or from a database that you edit in the browser.

[Website](https://jsjohnst.github.io/bloodns/) · [Get started](docs/getting-started.md) · [Documentation](docs/README.md)

![The overview of the admin page, with totals and charts of the traffic](docs/images/overview.webp)

- **Edit while it runs.** Every change is checked as a whole zone before it is served, listed in a [history](docs/database.md#history-and-undo), and can be undone.
- **Sign with [DNSSEC](docs/dnssec.md)** in one click. Signatures renew by themselves.
- **Let machines update their own addresses**: laptops and scripts with `nsupdate`, and routers through their [Dynamic DNS](docs/dynamic-dns.md) page.
- **Copy zones** to and from [other servers](docs/secondaries.md) such as BIND and Knot.
- **See what happens**: live queries, charts, [Prometheus metrics, alerts and a Grafana dashboard](docs/monitoring.md).
- **Leave whenever you like.** Exports and [backups](docs/backups.md) are standard zone files.

It is written in the [Blood](https://blood-lang.org) programming language, and does not look up other people's names (no recursion).

> [!WARNING]
> bloodns is young, and Blood itself is [early pre-alpha](https://github.com/anomalyco/blood#readme) and says not to use it in production. Use this to learn, at home or in a lab, and read [Going public](docs/security.md) before you expose it to a network.

## Try it

On a Mac with Apple silicon and [Homebrew](https://brew.sh), in an [Apple container](https://github.com/apple/container):

```sh
brew install container
container system start          # the first time, accept the Linux kernel it offers

git clone https://github.com/jsjohnst/bloodns.git
cd bloodns
container build --memory 6g -t bloodns -f Containerfile .
container run -d --name bloodns \
  -v "$PWD/examples/zones:/etc/bloodns/zones" \
  -p 127.0.0.1:5300:5300/udp -p 127.0.0.1:5300:5300/tcp \
  -p 127.0.0.1:8053:8053/tcp \
  bloodns

dig @127.0.0.1 -p 5300 www.example.com
open http://127.0.0.1:8053
```

This serves the example zone files, which the admin page only shows. To edit zones there, or to run without a container, go on with [Get started](docs/getting-started.md).

## Documentation

| Use it | Look after it | Look it up |
| --- | --- | --- |
| [Zone files and records](docs/zones.md) | [Admin page and login](docs/admin.md) | [Options and signals](docs/options.md) |
| [Database and editing](docs/database.md) | [Backups](docs/backups.md) | [HTTP API](docs/api.md) |
| [Dynamic DNS](docs/dynamic-dns.md) | [Monitoring](docs/monitoring.md) | [Development](docs/development.md) |
| [Secondaries](docs/secondaries.md) | [Going public](docs/security.md) | |
| [DNSSEC](docs/dnssec.md) | [Troubleshooting](docs/troubleshooting.md) | |

## Contributing

Run `blood check`, `blood lint` and `blood test` after a change. [Development](docs/development.md) has the layout of the code, how to work on the docs, and where to learn Blood.

## License

[MIT](LICENSE)
