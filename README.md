# bloodns

A small authoritative DNS server written in the [Blood](https://blood-lang.org) programming language.

- Answers over UDP and TCP from zone files in the standard format (RFC 1035).
- Or keeps its zones in an SQLite database, seeded from zone files, where you can edit them while the server runs.
- Takes dynamic updates (RFC 2136) signed with TSIG keys, so `nsupdate` and other Dynamic DNS clients work.
- Reloads its zones on `SIGHUP` without dropping queries. A broken file keeps its last good version in service.
- Has a web page for zone status, recent queries and test lookups, and for editing and importing records, with JSON and Prometheus endpoints.
- Runs in an [Apple container](https://github.com/apple/container) or directly on your machine.
- Signs zones with [DNSSEC](#dnssec), and renews the signatures by itself.

It does not resolve other people's names (no recursion).

> [!WARNING]
> This is a basic server, and Blood itself is [early pre-alpha](https://github.com/anomalyco/blood#readme) and says not to use it in production. Use this to learn and experiment, and read [Limits](#limits) before exposing it to a network.

**Contents:** [Quick start](#quick-start) · [Run it directly](#run-it-directly) · [Zone files](#zone-files) · [Database](#database) · [Backups](#backups) · [Dynamic DNS](#dynamic-dns) · [Secondaries](#secondaries) · [DNSSEC](#dnssec) · [Signals](#signals) · [Admin interface](#admin-interface) · [Limits](#limits) · [Troubleshooting](#troubleshooting) · [Development](#development) · [Learn Blood](#learn-blood)

## Quick start

This runs the server in an Apple container. You need a Mac with Apple silicon and [Homebrew](https://brew.sh). Blood is not needed: the image build downloads it.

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

This serves the zone files as they are, and nothing can change them over the network. To edit zones in the admin interface or take dynamic updates, use a [database](#database).

**The admin interface has no login unless you [add one](#login), and with a database it can change your zones.** Publish its port on `127.0.0.1` only, as above. Other containers on the same container network, and your Mac, can also reach it at the container's own address. It answers only to an IP address or `localhost` in the URL, so that a hostile web page cannot reach it under a name of its own.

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
| `--db FILE` | | keep the zones in this SQLite database instead; see [Database](#database) |
| `--seed` | | at startup, copy in zone files for zones the database lacks |
| `--overwrite` | | at startup, copy in every zone file, replacing zones the database has |
| `--no-reverse` | | leave [reverse records](#reverse-records) alone when addresses change |
| `--backup-dir DIR` | | [back up](#backups) every zone to zone files in this directory |
| `--backup-every TIME` | `1d` | time between backups, such as `12h` |
| `--backup-keep N` | `14` | how many backups to keep |
| `--update-keys FILE` | | accept [dynamic updates](#dynamic-dns), which need `--db`, and [zone transfers](#secondaries) signed with these keys |
| `--listen ADDR` | `127.0.0.1:5300` | DNS address, for both UDP and TCP |
| `--rate-limit N` | `20` | send each client network at most this many of the same UDP reply a second, `0` for no limit; see [Limits](#limits) |
| `--notify TARGETS` | | tell these [secondaries](#secondaries) when a zone changes, as `[KEY@]ADDR` with commas between |
| `--dyndns ADDR` | | take addresses from [routers](#routers) over HTTP here; needs `--db` |
| `--admin ADDR` | `127.0.0.1:8053` | admin interface address |
| `--admin-login FILE` | | let only those whom this file lists into the admin interface; see [Login](#login) |
| `--hash-password` | | read a password from standard input, print its line for that file and exit |
| `--new-token NAME` | | print a new API token and its line for that file, and exit |
| `--resolver ADDR` | from `/etc/resolv.conf` | ask this resolver about the targets of [ALIAS records](#alias-records) |
| `--restore-keys FILE` | | read the admin password from standard input, put the [DNSSEC](#dnssec) keys in this file from a backup into `--db`, and exit |
| `--check` | | check the zone files, report problems and exit (status 1 if any is broken) |
| `--verbose` | | also log dropped TCP clients and replies that could not be sent |

## Zone files

Each `*.zone` file in the directory is one zone in the standard master format (RFC 1035). The file name gives the origin, so `example.com.zone` serves `example.com`; an `$ORIGIN` line before the SOA overrides it. `$TTL`, `$INCLUDE`, parentheses, comments, wildcards, TTL units such as `1h30m` and unknown types (`TYPE999 \# 2 abcd`, RFC 3597) work. Record types with their own syntax are A, AAAA, NS, CNAME, DNAME, PTR, SOA, MX, TXT, SRV, CAA, NAPTR, DS, SSHFP, TLSA, SVCB, HTTPS and [ALIAS](#alias-records).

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

### ALIAS records

A `CNAME` cannot stand at the top of a zone, beside its SOA and NS records. An `ALIAS` record can. It points at another host, and questions about `A` and `AAAA` get that host's addresses as if they stood here:

```dns
@    IN ALIAS  mysite.hosting.example.
```

It cannot share a name with `A`, `AAAA` or `CNAME` records. A target in a zone served here is looked up on the spot. For any other target, the server asks a resolver in advance: the first in `/etc/resolv.conf`, or the one that `--resolver` names. It asks again when the TTL ends, but at least every hour and at most every 30 seconds. If the resolver fails, the last known addresses are served for up to a day. Until the first answer comes, clients get `SERVFAIL`. The admin page lists the targets and what was found. Whoever may change records can have the server look up any name this way, also one that only your own resolver knows, and see its addresses.

`ALIAS` is not a standard type. A secondary gets the record itself in a zone transfer, so it must know `ALIAS` too, as bloodns does. BIND, NSD and Knot do not, and would say that the name has no address. PowerDNS uses the same type number, but needs its own resolver setting.

## Database

With `--db`, the zones live in an SQLite database, which is created if need be. Every change is checked as a zone file would be, saved, and then served at once.

```sh
./build/bloodns --db bloodns.db --seed --zones examples/zones
```

Zone files are read only at startup, and only if you ask:

| Started with | A zone only in the files | A zone in both | A zone only in the database |
| --- | --- | --- | --- |
| `--db` | not served | database | database |
| `--db --seed` | copied in | database | database |
| `--db --overwrite` | copied in | **replaced by the file**, edits are lost | database |

A broken zone file is logged and skipped. `--seed` is safe to leave on, but it brings back a zone that you deleted if its file is still there. Use `--overwrite` for one start, not permanently. A zone it replaces gets a serial newer than the one in the database.

Each change moves the zone's serial forward, unless you set a newer one yourself. The [history](#history) keeps what every change did, so that you can undo it. If this server also holds the reverse zone of an address, such as `2.0.192.in-addr.arpa`, [reverse records](#reverse-records) follow by themselves. See [Backups](#backups) for copies of the zones as files.

In a container, keep the database on a volume. A new volume belongs to root, so give it to the server's user once:

```sh
container volume create bloodns-data
container run --rm --user root --entrypoint /bin/chown \
  -v bloodns-data:/var/lib/bloodns bloodns bloodns /var/lib/bloodns

container run -d --name bloodns \
  -v "$PWD/examples/zones:/etc/bloodns/zones" -v bloodns-data:/var/lib/bloodns \
  -p 127.0.0.1:5300:5300/udp -p 127.0.0.1:5300:5300/tcp \
  -p 127.0.0.1:8053:8053/tcp \
  bloodns --db /var/lib/bloodns/bloodns.db --seed --zones /etc/bloodns/zones \
    --listen 0.0.0.0:5300 --admin 0.0.0.0:8053
```

### Reverse records

When an A or AAAA record comes or goes, whether through the admin interface, an import, a dynamic update or an undo, the PTR record for its address changes with it, if the database holds the reverse zone.

- An address without a PTR record gets one that names the new host.
- An address that has one keeps it while the host it names has that address. After that another host with the same address takes its place, or the record goes.
- PTR records that name any other host are left alone, and so are delegated names and wildcards.

A dry run shows these changes too, and each is in the history of the reverse zone. Undoing a change also takes back what it did to reverse zones, as long as nobody has changed those records since. A reverse zone that does not load is left alone. Copying in zone files at startup changes nothing else. `--no-reverse` turns this off.

A dynamic update key or a router can cause PTR changes this way, but only for addresses that its own hosts gain or lose.

## Backups

With `--backup-dir DIR` the server writes every zone to zone files once a day, reads them back to make sure they are good, and keeps the last 14 backups. Each is a directory named after the time in UTC:

```
backups/2026-12-28T030000Z/example.com.zone
```

If nothing changed since the last backup, no new one is made, so old states are not pushed out by copies of the same one. **Back up now** on the admin page, or `POST /api/backup`, makes one at once. To go back to a backup, start the server with it and `--overwrite`; zones that are not in it stay as they are:

```sh
./build/bloodns --db bloodns.db --zones backups/2026-12-28T030000Z --overwrite
```

A backup holds the zones, and not their history, the login file, the update keys or the router hosts. Keep the directory on another disk, or copy it elsewhere. A zone that does not load cannot be backed up: the admin page says so, and the newest backup that has it is kept for as long as that lasts. A backup that fails is logged, shown on the admin page and counted in `bloodns_backups_total`, and tried again after five minutes.

The keys of [signed zones](#dnssec) are in the backup too, encrypted for the admin password.

## Dynamic DNS

A client can change records by sending a dynamic update (RFC 2136) signed with a TSIG key (RFC 8945). With `--db`, make a key on the admin page under **Update keys**: give it a name, such as `laptop`, and the names it may change, such as `laptop.example.com`. Each name includes everything below it. The page then shows a key file, this once, to save on the client:

```sh
(umask 077; cat > laptop.key)      # paste, then press Ctrl-D
nsupdate -k laptop.key <<'END'
server 127.0.0.1 5300
zone example.com
update delete laptop.example.com A
update add laptop.example.com 60 A 192.0.2.44
send
END
```

There you can also give a key other names or revoke it, both at once, and see when it was last used. The secrets are in the database. A new database is readable only by the user that runs the server; for one made by an earlier version, run `chmod 600 bloodns.db*`. The admin interface speaks plain HTTP: from another machine, use an SSH tunnel as under [Login](#login).

Keys can come from a file too, with `--update-keys update.keys`, in the syntax of BIND's `tsig-keygen` with an `allow` line. Those are changed in the file, and `SIGHUP` reads it again. If the database has a key of the same name, that one counts:

```
key "laptop" {
    algorithm hmac-sha256;
    secret "the secret from tsig-keygen";
    allow "laptop.example.com";
};
```

`hmac-sha256`, `hmac-sha384` and `hmac-sha512` work. Client and server clocks must agree within 5 minutes. Unsigned updates are always refused, and the log names the key behind each change. Each update is carried out once: a copy of it, sent by a client that missed the reply or by someone who captured it, only gets the first result again. An update signed before the server started, or in the same second, is refused with `BADTIME`, since the server may have carried it out before; send it again. A client whose clock runs ahead is not protected across a restart. A key file holds secrets, so make it readable only by the server.

### Routers

Many routers can report a changed address to a Dynamic DNS service. `--dyndns 0.0.0.0:8054` makes bloodns such a service, on an HTTP port of its own, so that the admin interface can stay closed. It needs `--db`. On the admin page, under **Router hosts**, add the name whose address the router sets. The page shows a password, this once, and what to put into the router:

| Setting | Value |
| --- | --- |
| Provider | custom, or any that speaks the `dyndns2` protocol |
| Server or update URL | `http://SERVER:8054/nic/update?hostname=home.example.com&myip=<ipaddr>`, where the router puts its address in place of `<ipaddr>` |
| User name | anything |
| Password | the one shown |

To try it out:

```sh
curl -u any:PASSWORD 'http://127.0.0.1:8054/nic/update?hostname=home.example.com&myip=192.0.2.44'     # good 192.0.2.44
```

`myip` takes an IPv4 address, an IPv6 address, or one of each with a comma between, and `myipv6` is read too. Without them, the address the request came from is used. That needs `--dyndns` on an IPv4 address and no proxy between: a container sees only the address of its host on a published port. An update replaces the addresses of the kind it sends, and leaves the other kind alone. It keeps the TTL of the records, or gives new ones 60 seconds.

The replies are those of the protocol:

| Reply | Meaning |
| --- | --- |
| `good`, `nochg` | the address is set, or was already |
| `badauth` | wrong password, or no such host |
| `notfqdn`, `numhost` | the host name is missing or wrong, or there is more than one |
| `nohost` | no zone here holds the name any more |
| `dnserr` | the address is missing or cannot be used, or the name has a `CNAME` or `ALIAS` record; the log says which |
| `911` | the host changed 10 times within an hour, or the database failed; try again later |

A password works for its one name, and for the `PTR` records of the [addresses it sets](#reverse-records); the database keeps just a hash of it. The protocol sends it readable by anyone on the way, so use it within your own network, or put a proxy that speaks HTTPS in front and make sure the router sends `myip`. Strangers cannot change anything, but they can keep the port busy, so let a firewall admit only the networks your routers are in.

## Secondaries

A secondary is another name server with a copy of a zone, so that the zone survives the loss of this one. Any server that can fetch zones works: BIND, NSD, Knot or PowerDNS.

1. Make a key that may copy the zone: on the admin page, with **Zones it may copy** filled in, or in the `--update-keys` file, which works without `--db` too:

   ```
   key "ns2" {
       algorithm hmac-sha256;
       secret "the secret from tsig-keygen";
       transfer "example.com";
   };
   ```

   A zone includes the zones below it, and `"."` stands for all.
2. Start the server with `--notify ns2@192.0.2.53`, to tell the secondary there when a zone changes. The port is 53 unless you add another, several targets go with commas between, and the part before the `@` names the key to sign with. It may be left out, but then the secondary cannot tell a forged notice from a real one.
3. Tell the secondary about this server. For BIND, with the key file from the admin page:

   ```
   include "ns2.key";
   zone "example.com" {
       type secondary;
       primaries { 192.0.2.1 port 5300 key ns2; };
       file "example.com.db";
   };
   ```

4. Add the secondary to the zone's `NS` records.

Transfers go over TCP (`AXFR`, RFC 5936) and are always signed. Without a key that may copy the zone, the answer is `REFUSED`, and with a wrong signature `NOTAUTH`. A client that asks for only the changes (`IXFR`) gets the whole zone, or a short answer if it is up to date. A secondary that does not answer a notice is tried again, ever less often, until it does; every zone is also announced when the server starts. The log names the key behind each transfer.

## Copying zones from another server

bloodns can also be the secondary, and serve copies of zones that another server, their primary, holds. This needs `--db`. On the admin page, under **Copied zones**, choose **Copy a zone** and give its name, the IP address of the primary, and the key that the primary wants, if any. Put the key into the `--update-keys` file, with the secret from the primary and no names that it may change:

```
key "ns2" {
    algorithm hmac-sha256;
    secret "the secret from the primary";
};
```

- The server looks at the primary as often as the zone's SOA record says (the refresh time, or the retry time after a failure), and at once when the primary sends a notice. It copies the zone when the serial there is newer.
- With a key, every reply and notice must carry its signature. Without one, a notice is believed if it comes from the address of the primary (over TCP only if that is an IPv4 address), and anyone on the path could change the copy.
- A copy cannot be edited here, whether on the admin page, by a dynamic update or by a zone file. It is in the history and in backups like any other zone.
- If no look at the primary has gone well for longer than the expire time of the SOA record, the copy is dropped, and comes back after the next good one.
- **Stop** ends the copying and leaves the zone as one that you can edit, for example when the primary is gone for good.
- Zones signed with DNSSEC are refused, because this server could not serve them correctly.

## DNSSEC

With DNSSEC, resolvers can check that answers come from you and were not changed on the way. It needs `--db`.

1. On the admin page, under **Signed zones**, choose **Sign a zone**. The server makes a key, and from then on signs what it sends to anyone who asks for signatures. For everyone else nothing changes.
2. If the zone has [secondaries](#secondaries), wait until all of them have the signed version.
3. Give the DS record that the page shows to the registrar of your domain. Some ask for the DNSKEY record instead. For a zone below another one of yours, add the DS record to that one, beside the NS records for it that must be there.
4. Check the result at [dnsviz.net](https://dnsviz.net).

**To stop, go the other way round.** First have the registrar remove the DS record, wait a day or two until resolvers have forgotten it, and only then choose **Stop**. While the registrar still has a DS record that does not match, much of the internet cannot reach the domain at all. For the same reason the key of a deleted zone is kept, and signs the zone again if it comes back.

Signatures hold for up to three weeks. The server makes new ones every week and raises the serial, so secondaries fetch them. They then have at least two weeks left, so keep the zone's expire time at 1209600 (two weeks) or less. A wrong clock makes signatures invalid.

The keys are in the database. A [backup](#backups) has them in `dnssec-keys.sealed`, encrypted for the password of the [admin login](#login):

- The server knows the password only at the moment you sign in, so backups leave the keys out until you have signed in once with `--admin-login` on. The log and the admin page say when they do.
- After you change the password, sign in once. Until then, backups are still sealed for the old one.
- Whoever has a backup can try passwords on it, so choose one that cannot be guessed. Without the password nobody can get the keys back.

To put the keys back, stop the server and run this. Then start it with the zones of the same backup. The serial jumps to the current time, so that secondaries take the zone. If your serials are dates (`2026122701`), they may still be behind: raise the serial above the one that the secondaries have.

```sh
./build/bloodns --db bloodns.db --restore-keys backups/2026-12-28T030000Z/dnssec-keys.sealed   # type the password, Enter, Ctrl-D
```

Good to know:

- Each zone has one key: ECDSA P-256 with SHA-256 (algorithm 13), flags 257, and a SHA-256 DS record. To replace it, stop signing and start again, with the wait in between.
- Names that do not exist are denied with `NSEC` records, so anyone can list all names of a signed zone. Do not put secrets in names.
- A zone file that is already signed, with its own `RRSIG` or `DNSKEY` records, cannot be signed here.
- BIND and Knot can be secondaries of a signed zone. Another bloodns cannot, since it refuses copies of signed zones.

## Signals

| Signal | Effect |
| --- | --- |
| `SIGHUP` | reload every zone file, and pick up added and removed ones; with `--db`, read the database again; also reads the admin login and update key files again |
| `SIGUSR1` | log the query totals |
| `SIGINT`, `SIGTERM` | stop |

If a file is broken when it is reloaded, the version loaded before stays in service, and the log and admin page say what is wrong, with the line number unless the fault is in the zone as a whole. A zone that a reload drops, because its file is gone or its `$ORIGIN` changed, is logged as a warning.

## Admin interface

| Path | What it gives |
| --- | --- |
| `/` | the web page |
| `/healthz` | `ok` while the server runs |
| `/api/traffic?minutes=60` | queries, errors and limited replies over time, for at most a week |
| `/metrics` | [Prometheus metrics](#monitoring) |
| `/api/status` | addresses, uptime, totals and the state of each zone |
| `/api/zone?origin=example.com.` | every record of a zone |
| `/api/queries` | the last 200 queries |
| `/api/lookup?name=www.example.com&record_type=A` | the answer a client would get |
| `/api/export?origin=example.com.` | a zone as a zone file |
| `/api/changes` | the last 50 changes; `?origin=example.com` for one zone, `?before=ID` for older ones |
| `/api/change?id=ID` | the records a change put in and took out, up to 1000 |
| `POST /api/reload` | reload the zones |
| `/api/aliases` | the targets of ALIAS records, with their addresses |
| `/api/copied-zones` | the zones copied from another server, and how the last look at it went |
| `POST /api/new-copied-zone`, `/api/check-copied-zone`, `/api/remove-copied-zone` | copy a zone, look at its primary now, or stop copying, with `--db` |
| `/api/update-keys` | the update keys, without their secrets |
| `POST /api/new-update-key`, `/api/limit-update-key`, `/api/revoke-update-key` | make, limit or revoke one, with `--db` |
| `/api/dynamic-hosts` | the names that routers may set |
| `POST /api/new-dynamic-host`, `/api/remove-dynamic-host` | add or remove one, with `--db` |
| `POST /api/backup` | back up the zones now, with `--backup-dir` |
| `POST /api/records` | remove and add records as one change |
| `POST /api/import` | add records in zone file format to a zone, replace the zone or create it |
| `POST /api/delete-zone` | delete a zone |
| `POST /api/undo` | undo a change: `{"id": 12, "dry_run": false}` |

Every `POST` needs an `X-Requested-By` header with any value. The last four need `--db`, and take JSON:

```sh
curl http://127.0.0.1:8053/api/records -H 'X-Requested-By: me' -H 'Content-Type: application/json' -d '{
  "origin": "example.com", "dry_run": false,
  "remove": [{"name": "mail", "ttl": 3600, "record_type": "A", "data": "192.0.2.25"}],
  "add":    [{"name": "mail", "ttl": 3600, "record_type": "A", "data": "192.0.2.26"}]
}'
curl http://127.0.0.1:8053/api/import -H 'X-Requested-By: me' -H 'Content-Type: application/json' \
  -d '{"origin": "example.com", "text": "$TTL 1h\nftp A 192.0.2.21\n", "replace": false, "dry_run": true}'
```

A change applies as a whole or not at all, and `dry_run` only checks it. The records of one type at one name must fit in a 64 KB reply. An import reports every bad line, up to 50, and does not accept `$INCLUDE`. On the page, open a zone to edit its records, or choose **Import records** to paste or load a zone file. To create a zone, import its records with "Replace the whole zone, or create it".

### History

With `--db`, the page lists every change under **Changes**: when it was made, by whom (the account, a token, a dynamic update key, a router or a zone file) and which records went in and out. **Undo** takes one back, not only the latest, and leaves later changes alone. If a later change touched the same records or their TTL, the undo is refused and nothing happens. Undoing a deletion brings the whole zone back as it was, unless the zone had not loaded; undoing the creation of a zone deletes it, but only while nothing else in it has changed. An undo is a change of its own, so it can be undone too.

The history is in the database. It holds the last 1000 changes of each zone, or fewer if together they hold more than a million records.

### Login

`--admin-login FILE` makes people sign in, and programs send a token. Make the file with the server itself:

```sh
(umask 077; ./build/bloodns --hash-password > admin-login)      # type a password of 12 or more characters, Return, Ctrl-D
./build/bloodns --new-token deploy >> admin-login               # shows the token once; the file gets only its hash
./build/bloodns --new-token prometheus | sed 's/$/ read/' >> admin-login    # a token that can change nothing
./build/bloodns --db bloodns.db --admin-login admin-login
```

The password shows as you type it; `(read -rs p; printf %s "$p") | ./build/bloodns --hash-password` hides it. For now there is one account, `admin`. A program sends its token with every request:

```sh
curl -H 'Authorization: Bearer bloodns_...' http://127.0.0.1:8053/metrics
```

Only the page itself, `/healthz` and what signing in needs stay open to everyone. A session lasts 12 hours, or until the server stops. `SIGHUP` reads the file again: a changed password ends all sessions, and a removed token stops working. After 10 wrong passwords in a minute, nobody can sign in until the minute has passed; sessions and tokens go on working. The log names who made each change, `admin` or `token deploy`.

The interface speaks plain HTTP, so a password or token sent across a network can be read on the way. From another machine, go through an SSH tunnel: `ssh -L 8053:127.0.0.1:8053 server`.

### Query log

The query log shows no client address for TCP, because Blood's socket library does not expose it.

### Monitoring

The admin page draws the queries, names not found, errors and rate limited replies of the last hour, six hours, day or week. These counts are kept in memory, so they start again with the server.

For more, [`monitoring/`](monitoring) has files for [Prometheus](https://prometheus.io) and [Grafana](https://grafana.com):

- `prometheus.yml`: an example configuration that reads `/metrics`
- `bloodns-alerts.yml`: alerts when the server is down, fails to answer, is slow, holds back many replies, has zones that did not load, or has no recent backup
- `grafana-dashboard.json`: a dashboard, to import under **Dashboards → New → Import**

They expect the Prometheus job to be named `bloodns`.

## Limits

Anyone can send UDP queries with a forged address, so that the replies flood someone else. The server therefore counts its UDP replies to each client network (a /24 for IPv4, a /56 for IPv6): 20 a second of any one reply, and 200 replies in all. `--rate-limit` changes the 20, and with it the 200. Names count as one reply if none of them exists in the zone, or if one wildcard, `DNAME` or delegation covers them. Beyond a limit, half of the replies are dropped and half go out empty and marked as truncated, which makes a real client ask again over TCP. A signature does not lift the limit for queries, since a signed query can be captured and sent again; new updates with a good signature are not limited. The log, the admin page and `bloodns_limited_responses_total` show when this happens. Clients behind one address, such as those that reach a container through a published port, share a limit.

TCP serves 64 clients at once and closes each connection after 5 seconds, or 2 without a query. Only a client that may copy a zone gets longer: 10 minutes, as long as it keeps reading. There is no limit per client address over TCP, because the socket library does not report one, so a determined client can still crowd out others there. Put a firewall in front of a public server.

## Troubleshooting

- **The published ports reset or time out, but the container's own address works.** macOS is probably blocking Apple's port forwarder, and `container system logs` shows `No route to host`. Look for `container` under System Settings > Privacy & Security > Local Network. Meanwhile, use the address in the IP column of `container list`, for example `dig @192.168.64.4 -p 5300 www.example.com`.
- **The image build ends with `Killed` or `cannot allocate memory`.** Compiling needs more than the 2 GB that the builder gets by default: add `--memory 6g` to `container build`.
- **Queries get `REFUSED`.** No loaded zone holds that name. The admin page lists the zones and any file that did not load.
- **The admin page answers `wrong_host`.** Open it by IP address or as `localhost`.
- **The admin API answers `sign_in`.** The server runs with `--admin-login`: sign in on the page, or send a token.
- **`database ... cannot be opened`.** The server's user cannot write to the directory. In a container, run the `chown` command under [Database](#database).
- **An update gets `NOTAUTH`.** With `BADKEY`, the server has no key of that name and algorithm; with `BADSIG`, the secrets differ; with `BADTIME`, a clock is wrong. Without any of these, the server does not hold the zone.
- **An update gets `REFUSED`.** It was not signed, the key's `allow` line does not cover the name, or the change would break the zone. The log says which.
- **`container run` says the name exists.** Run `container start bloodns`, or remove the old one first.

## Development

| Directory | Holds |
| --- | --- |
| `dns/` | names, records, reading and writing messages, and signatures |
| `zones/` | the zone file parser, answering from a zone, editing, and the set of zones, from files or the database |
| `server/` | the UDP and TCP servers, dynamic updates, metrics and signals |
| `monitoring/` | files for Prometheus and Grafana |
| `admin/` | the admin API and page |

Tests sit beside the code in `*_tests.blood` files. After a change, run:

```sh
blood test
blood check
blood lint
```

GitHub runs these on every pull request, and then builds the server and tries it with `scripts/smoke-test.sh`. To do the same here, run `scripts/smoke-test.sh build/bloodns` after a build.

[`AGENTS.md`](AGENTS.md) has the same advice for coding agents.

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
| services and layers, which let tests replace the network, files and clock | [`zones/catalog.blood`](zones/catalog.blood), [`server/server_tests.blood`](server/server_tests.blood) | `blood guide effects` |
| tasks, scopes, cancellation and time limits | [`server/run.blood`](server/run.blood), [`server/tcp.blood`](server/tcp.blood) | `blood guide concurrency` |
| typed failures with `fails`, `catch` and `??` | [`zones/zone_file.blood`](zones/zone_file.blood) | `blood guide effects` |
| SQL with typed rows, transactions and migrations | [`zones/store.blood`](zones/store.blood) | `blood show --docs sql.Db` |
| an HTTP API generated by `@derive` | [`admin/admin.blood`](admin/admin.blood) | `blood show --docs http.Api` |

For DNS itself, see [RFC 1034](https://www.rfc-editor.org/rfc/rfc1034) (concepts) and [RFC 1035](https://www.rfc-editor.org/rfc/rfc1035) (messages and zone files).

## License

[MIT](LICENSE)
