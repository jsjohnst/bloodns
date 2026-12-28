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
- [Run a fleet](fleet.md): one manager, and several servers that answer from memory

## Look after it

- [Admin page](admin.md): what is where, how to add a login, and tokens for programs
- [Backups](backups.md): scheduled copies, and how to go back to one
- [Monitoring](monitoring.md): charts, Prometheus, alerts and a Grafana dashboard
- [Going public](security.md): what to do before strangers can reach the server, and what it does not protect against
- [Troubleshooting](troubleshooting.md): what an error means and what to do about it

## Look it up

- [Options and signals](options.md): everything on the command line
- [HTTP API](api.md): what the admin page does, for scripts
- [Development](development.md): how the code is laid out, how to test it, and where to learn Blood

## Three ways to run it

It is one program, and its options decide how it runs. Make this choice first, because much of this manual depends on it:

| | Static | Live | Fleet |
| --- | --- | --- | --- |
| Start it with | `--zones DIR` | `--db FILE` | `--db FILE --fleet ADDR` on the manager, `--join ADDR` on each node |
| Zones live in | text files that you edit | one SQLite file | the manager's SQLite file, and the memory of every node |
| Runs as | one server | one server | one manager and up to 32 nodes |
| Change a record by | editing the file, then reloading | the web interface, the API or a dynamic update | the same, at the manager |
| Web interface | shows zones, queries and charts | edits as well | edits as well, and shows every node |
| History and undo | no | yes | yes |
| Dynamic DNS, DNSSEC, copying zones from another server | no | yes | yes |
| Other servers can copy zones | yes | yes | yes, from the manager |
| If a server fails | [secondaries](secondaries.md) answer, if you have any | the same | the other nodes answer |
| Good for | zones kept in Git, or made by another tool | a home, a lab, or a few domains | domains that need several servers, managed in one place |

**Static** needs nothing but the program and the files. **Live** is what most of this manual describes. **Fleet** does all that Live does.

You can move between them. `--seed` copies [zone files into a database](database.md#start-from-zone-files), and [backups](backups.md) are zone files again. A Live server becomes the manager of a fleet when you add `--fleet` to its options; its zones, keys and history stay.
