# Secondaries

A secondary is another name server with a copy of a zone, so that the zone survives the loss of one server. This is the standard way to do it, and works with servers of any make. If all of yours run bloodns, a [fleet](fleet.md) is less work: new zones reach every node by themselves, and you see all of them in one place.

 bloodns can be either side: [the primary](#let-other-servers-copy-your-zones), which others copy from, or [the secondary](#copy-zones-from-another-server), which copies.

## Let other servers copy your zones

Any server that can fetch zones should work. BIND and Knot are tested.

1. Make a key that may copy the zone. On the admin page under **Access**, choose **Add key** and fill in **Zones it may copy**. Without `--db`, put the key into the `--update-keys` file instead:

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

If you edit zone files, raise the serial in the SOA record each time: a secondary copies a zone only when its serial is higher. With `--db`, the server does this for you.

Transfers go over TCP (`AXFR`, RFC 5936) and are always signed. Without a key that may copy the zone, the answer is `REFUSED`, and with a wrong signature `NOTAUTH`. A client that asks for only the changes (`IXFR`) gets the whole zone, or a short answer if it is up to date. A secondary that does not answer a notice is tried again, ever less often, until it does; every zone is also announced when the server starts. The log names the key behind each transfer.

## Copy zones from another server

bloodns can also serve copies of zones that another server, their primary, holds. This needs `--db`.

1. If the primary wants a key, add it on the admin page under **Access** with **Add key**: its name, its algorithm and the secret from the primary. It needs no names or zones.
2. Under **Zones**, choose **Copy a zone**. Give the name of the zone, the IP address of the primary, and the key.
3. Tell the primary to allow this server to copy the zone, and to send it notices.

The first copy is made at once. Under **Copied zones** you see when the server last looked at the primary, and what went wrong if it did.

- The server looks at the primary as often as the zone's SOA record says (the refresh time, or the retry time after a failure), and at once when the primary sends a notice. It copies the zone when the serial there is newer.
- With a key, every reply and notice must carry its signature. Without one, a notice is believed if it comes from the address of the primary (over TCP only if that is an IPv4 address), and anyone on the path could change the copy.
- A copy cannot be edited here, whether on the admin page, by a dynamic update or by a zone file. It is in the history and in backups like any other zone.
- If the primary cannot be reached for longer than the expire time of the SOA record, the copy is dropped. It comes back once the primary answers again.
- **Stop copying**, on the **Zones** page, ends the copying and leaves the zone as one that you can edit, for example when the primary is gone for good.
- Zones signed with DNSSEC are refused, because this server could not serve them correctly.
