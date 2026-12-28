# Zone files and records

A zone is a domain together with the names in it that you manage. Without `--db`, bloodns serves the zone files in the directory that `--zones` names. With it, the [database](database.md) holds the zones, and this format is what you import, export and find in backups.

## The format

Each `*.zone` file in the directory is one zone in the standard master format (RFC 1035). The file name gives the origin, so `example.com.zone` serves `example.com`; an `$ORIGIN` line before the SOA overrides it. `$TTL`, `$INCLUDE`, parentheses, comments, wildcards, TTL units such as `1h30m` and unknown types (`TYPE999 \# 2 abcd`, RFC 3597) work.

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

A zone needs one SOA record and at least one NS record at its top. [`examples/zones`](https://github.com/jsjohnst/bloodns/tree/main/examples/zones) has a fuller zone and a reverse one.

## Check and reload

Raise the serial in the SOA record with every edit: secondaries copy a zone only when its serial is higher. With `--db`, the server does this for you.

Check your files before you reload:

```sh
./build/bloodns --check --zones DIR
```

[The same in a container](getting-started.md#more-options-in-a-container). Then send the server a `SIGHUP`, or choose **Reload zone files** on the admin page. New files are picked up, and zones whose file is gone are dropped.

If a file is broken when it is reloaded, the version loaded before stays in service, and the log and admin page say what is wrong, with the line number unless the fault is in the zone as a whole. A zone that a reload drops, because its file is gone or its `$ORIGIN` changed, is logged as a warning.

## Record types

| Type | Data | Example |
| --- | --- | --- |
| `A`, `AAAA` | an IPv4 or IPv6 address | `www A 192.0.2.80` |
| `ALIAS` | a host whose addresses to answer with, [see below](#alias-records) | `@ ALIAS host.example.net.` |
| `CAA` | who may issue certificates | `@ CAA 0 issue "ca.example.net"` |
| `CNAME` | another name for this one | `ftp CNAME www` |
| `DNAME` | where everything below this name moved, [see below](#dname) | `old DNAME new` |
| `DS` | the DNSSEC key of a delegated zone | `lab DS 12345 13 2 9F86...` |
| `HTTPS`, `SVCB` | how to connect to a service | `@ HTTPS 1 . alpn="h2,h3"` |
| `MX` | mail servers, the lowest number first | `@ MX 10 mail` |
| `NAPTR` | rules that rewrite names, as in telephony | `@ NAPTR 100 10 "u" "E2U+sip" "!^.*$!sip:info@example.com!" .` |
| `NS` | the name servers of the zone, or of a delegated one | `lab NS ns.lab` |
| `PTR` | the name of an address, in a reverse zone | `80 PTR www.example.com.` |
| `SOA` | the serial and the times of the zone | one for each zone |
| `SRV` | host and port of a service | `_imaps._tcp SRV 0 1 993 mail` |
| `SSHFP` | the fingerprint of an SSH key | `www SSHFP 4 2 9F86...` |
| `TLSA` | the certificate of a service | `_443._tcp.www TLSA 3 1 1 9F86...` |
| `TXT` | text, such as SPF | `@ TXT "v=spf1 mx -all"` |

Any other type can be written as `TYPE999 \# 2 abcd` (RFC 3597).

`@` stands for the zone itself. A name without a dot at its end is within the zone, so `www` in `example.com` is `www.example.com.`, and forgetting the last dot of `host.example.net.` is the most common mistake there is.

## DNAME

A DNAME (RFC 6672) moves everything below a name: with `old DNAME new`, `www.old` answers as `www.new`. The name itself does not move, and nothing else may exist below it.


## ALIAS records

A `CNAME` cannot stand at the top of a zone, beside its SOA and NS records. An `ALIAS` record can. It points at another host, and questions about `A` and `AAAA` get that host's addresses as if they stood here:

```dns
@    IN ALIAS  mysite.hosting.example.
```

It cannot share a name with `A`, `AAAA` or `CNAME` records.

A target in a zone served here is looked up on the spot. The addresses of others are fetched in advance, from the first resolver in `/etc/resolv.conf` or the one that `--resolver` names, and again when their TTL ends: at least every hour, at most every 30 seconds. The **Zones** page lists the targets and what was found.

If the resolver fails, the last known addresses are served for up to a day. Until the first answer comes, clients get `SERVFAIL`.

`ALIAS` is not a standard type. A secondary gets the record itself in a zone transfer, so it must know `ALIAS` too, as bloodns does. BIND, NSD and Knot do not, and would say that the name has no address. PowerDNS uses the same type number, but needs its own resolver setting.
