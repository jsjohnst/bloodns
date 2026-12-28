# Going public

bloodns listens only on your own machine until you say otherwise. This page is about what to do before you change that, and what the server does not protect you from.

> **Early software.** Neither Blood nor bloodns has been tried by many people yet. Do not put a domain on it that you cannot do without.

## Before you open it

1. **Serve port 53.** Start with `--listen 0.0.0.0:53`, or publish a container with `-p 53:5300/udp -p 53:5300/tcp`. Both protocols are needed.
2. **Keep the admin interface closed.** Leave it on `127.0.0.1`, [add a login](admin.md#login) all the same, and [use a tunnel](admin.md#from-another-machine). In a container, publish its port on `127.0.0.1` only. Other containers on the same network, and the machine itself, can still reach it at the container's own address.
3. **Set up [backups](backups.md)** to another disk or machine.
4. **Have a second server.** Registrars usually ask for two, and a domain with one is gone when that one is. Run a [fleet](fleet.md), or let another server [copy your zones](secondaries.md).
5. **Put a firewall in front**, for the reasons below.
6. **Check from outside**, for example from a phone network: `dig @YOUR-ADDRESS example.com SOA`.
7. Then give the names and addresses of your servers to the registrar of the domain.

## Forged addresses

Anyone can send UDP queries with a forged address, so that the replies flood someone else. Each client network (a /24 for IPv4, a /56 for IPv6) therefore gets at most 20 of the same UDP reply a second, and 200 replies in all. Beyond that, half of the replies are dropped, and half tell the client to ask again over TCP, which a real one does. `--rate-limit` changes the 20, and with it the 200.

- Names count as the same reply if none of them exists in the zone, or if one wildcard, `DNAME` or delegation covers them.
- Clients behind one address, such as those that reach a container through a published port, share a limit.
- Signed queries are limited too, since a captured one can be sent again. New updates with a good signature are not.

The log, the admin page and `bloodns_limited_responses_total` show when this happens.

## TCP

TCP serves 64 clients at once and closes each connection after 5 seconds, or 2 without a query. Only a client that may copy a zone gets longer: 10 minutes, as long as it keeps reading. There is no limit per client address over TCP, so a determined client can still crowd out others there. Put a firewall in front of a public server.

## Fleets

The connections between a manager and its nodes are encrypted, and each node has a key of its own. [How the connection is protected](fleet.md#how-the-connection-is-protected) says what that covers, and why the manager's port should be open to the nodes only.

## What other people can learn

- Whoever asks for a name gets an answer: there is no way to serve different answers to different clients.
- A whole zone can be copied only with a [key that may](secondaries.md). But anyone can list the names of a zone that is signed with [DNSSEC](dnssec.md).
- Whoever may change records can point an [ALIAS](zones.md#alias-records) at any name, and so learn addresses that only your own resolver knows.

## Report a problem

If you find a security problem, please [report it privately on GitHub](https://github.com/jsjohnst/bloodns/security) or, if that is not offered there, open an issue without the details and ask for a contact.
