---
---

# Documentation

bloodns is an authoritative DNS server: it answers questions about the domains that you give it. It does not look up other people's names for you, as the resolver of your internet provider does.

New here? [Get started](getting-started.md) takes you from nothing to a running server with a zone of your own.

![The overview of the admin page, with totals and charts of the traffic](images/overview.webp)

## Use it

- [Zone files and records](zones.md): the file format, the record types, and `ALIAS` for the top of a domain
- [Database and editing](database.md): change zones while the server runs, import them, and undo mistakes
- [Dynamic DNS](dynamic-dns.md): let laptops, scripts and routers update their own addresses
- [Secondaries](secondaries.md): copy zones to other servers, or from them
- [DNSSEC](dnssec.md): sign a zone, so that resolvers can check the answers

## Look after it

- [Admin page](admin.md): what is where, how to add a login, and tokens for programs
- [Backups](backups.md): scheduled copies, and how to go back to one
- [Monitoring](monitoring.md): charts, Prometheus, alerts and a Grafana dashboard
- [Going public](security.md): what to do before strangers can reach the server, and what it does not protect against
- [Troubleshooting](troubleshooting.md): what an error means and what to do about it

## Look it up

- [Options and signals](options.md): everything on the command line
- [HTTP API](api.md): every endpoint of the admin interface
- [Development](development.md): how the code is laid out, how to test it, and where to learn Blood

## Two ways to run it

Most of this manual depends on one choice, so make it first:

| | Zone files | Database (`--db`) |
| --- | --- | --- |
| Zones live in | text files that you edit | one SQLite file |
| Change a record by | editing the file, then reloading | the admin page, the API or a dynamic update |
| Good for | zones kept in Git, or made by another tool | everything else |
| History and undo | no | yes |
| Dynamic DNS, DNSSEC, copying zones from another server | no | yes |
| Secondaries can copy zones | yes | yes |

You can move from one to the other: `--seed` copies [zone files into a database](database.md), and [backups](backups.md) are zone files again.
