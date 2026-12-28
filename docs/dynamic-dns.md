# Dynamic DNS

A computer whose address changes can tell the server itself. There are two ways, and both need `--db`:

- [Signed updates](#signed-updates), for computers and scripts, with `nsupdate` or any other client that speaks the standard protocol
- [HTTP updates](#routers), for routers with a Dynamic DNS page

## Signed updates

A client can change records by sending a dynamic update (RFC 2136) signed with a TSIG key (RFC 8945).

1. On the admin page under **Access**, choose **Add key**. Give the key a name, such as `laptop`, and the names it may change, such as `laptop.example.com`. Each name includes everything below it.

   ![The form for a new key, with the names it may change and the zones it may copy](images/new-key.webp)
2. The page shows a key file, this once. Save it on the client, and send an update:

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

Under **Access** you can also give the key other names or revoke it, both at once, and see when it was last used.

Good to know:

- Client and server clocks must agree within 5 minutes.
- Unsigned updates are always refused, and the log and the history name the key behind each change.
- Each update is carried out once: a copy of it, sent by a client that missed the reply or by someone who captured it, only gets the first result again.
- An update signed before the server started, or in the same second, is refused with `BADTIME`, because the server cannot know whether it carried it out before. Send it again.
- The secrets are in the database. A new database is readable only by the user that runs the server; for one made by an early version, run `chmod 600 bloodns.db*`.
- The admin interface speaks plain HTTP. Do not carry a secret across a network that way; [use an SSH tunnel](admin.md#from-another-machine).

### Keys in a file

Keys can come from a file too, with `--update-keys update.keys`, in the syntax of BIND's `tsig-keygen` with an `allow` line. Those are changed in the file, and `SIGHUP` reads it again. If the database has a key of the same name, that one counts:

```
key "laptop" {
    algorithm hmac-sha256;
    secret "the secret from tsig-keygen";
    allow "laptop.example.com";
};
```

`hmac-sha256`, `hmac-sha384` and `hmac-sha512` work. A key file holds secrets, so make it readable only by the server.

## Routers

Many routers can report a changed address to a Dynamic DNS service. `--dyndns 0.0.0.0:8054` makes bloodns such a service, on an HTTP port of its own, so that the admin interface can stay closed. In a container, [publish that port too](getting-started.md#more-options-in-a-container). On the admin page under **Access**, choose **Add host** and enter the name whose address the router sets. The page shows a password, this once, and what to put into the router:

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

![The Access page, with the keys, and a router host with the address it last sent](images/access.webp)

The replies are those of the protocol:

| Reply | Meaning |
| --- | --- |
| `good`, `nochg` | the address is set, or was already |
| `bad request` (status 400) | the router did not fill in the address, and sent `<ipaddr>` as it stands; look up what it uses instead |
| `badauth` | wrong password, or no such host |
| `notfqdn`, `numhost` | the host name is missing or wrong, or there is more than one |
| `nohost` | no zone here holds the name any more |
| `dnserr` | the address is missing or cannot be used, or the name has a `CNAME` or `ALIAS` record; the log says which |
| `911` | the host changed 10 times within an hour, or the database failed; try again later |

A password works for its one name, and for the `PTR` records of the [addresses it sets](database.md#reverse-records); the database keeps just a hash of it. The protocol sends it readable by anyone on the way, so use it within your own network, or put a proxy that speaks HTTPS in front and make sure the router sends `myip`. Strangers cannot change anything, but they can keep the port busy, so let a firewall admit only the networks your routers are in.
