# Database and editing

With `--db`, the zones live in an SQLite database, which is created if need be. You can then change them while the server runs: on the admin page, through the [API](api.md) or with [dynamic updates](dynamic-dns.md). Every change is checked as a whole zone file would be, saved, and then served at once.

```sh
./build/bloodns --db bloodns.db
```

## Make and edit zones

On the admin page under **Zones**:

- **New zone** makes a zone with the records that every zone needs: an `SOA`, an `NS` for this server, and the address of that name. If the server has its name in another zone, give the full name, such as `ns1.example.net`, and no address. A zone that you delete and make again gets a higher serial than it had, so that secondaries take it.
- **Import records** takes a zone file, pasted or loaded. It adds to a zone, or with **Replace the whole zone** creates or replaces one. **Check only** says what would happen without doing it. A bad import changes nothing, and names every bad line, up to 50. `$INCLUDE` does not work here.

  ![The import form after Check only: it says which records would go in](images/import.webp)
- Choose a zone to see its records, and to add, edit or delete them. **Export** gives you the zone as a zone file.

  ![The page of a zone, with its records and the buttons to change them](images/zone.webp)

A change applies as a whole or not at all, and moves the serial of the zone forward unless you set a newer one yourself. The records of one type at one name must fit in a 64 KB reply.

## History and undo

The admin page lists every change under **Changes**, for all zones on the **Zones** page and for one on its own page: when it was made, by whom, and which records went in and out. "By whom" is the account, a token, a key, a router or a zone file; without a [login](admin.md#login), everyone on the admin page and the API is `admin`.

**Undo** takes one change back, not only the latest, and leaves later ones alone. It shows what it would do first, and is a change of its own, so it can be undone too.

- If a later change touched the same records or their TTL, the undo is refused and nothing happens.
- Undoing a deletion brings the whole zone back as it was, unless the zone had not loaded.
- Undoing the creation of a zone deletes it, but only while nothing else in it has changed.

![The changes to a zone, with one opened to show the records that went in and out](images/changes.webp)

The history is in the database. It holds the last 1000 changes of each zone, or fewer if together they hold more than a million records.

## Start from zone files

With `--db`, zone files are read only at startup, and only if you ask:

```sh
./build/bloodns --db bloodns.db --seed --zones examples/zones
```

| Started with | A zone only in the files | A zone in both | A zone only in the database |
| --- | --- | --- | --- |
| `--db` | not served | database | database |
| `--db --seed` | copied in | database | database |
| `--db --overwrite` | copied in | **replaced by the file**, edits are lost | database |

A broken zone file is logged and skipped. `--seed` is safe to leave on, but it brings back a zone that you deleted if its file is still there. Use `--overwrite` for one start, not permanently. A zone it replaces gets a serial newer than the one in the database.

## Reverse records

A reverse zone, such as `2.0.192.in-addr.arpa`, gives the names of addresses. When an A or AAAA record comes or goes, whether through the admin interface, an import, a dynamic update or an undo, the PTR record for its address changes with it, if the database holds the reverse zone.

- An address without a PTR record gets one that names the new host.
- An address that has one keeps it while the host it names has that address. After that another host with the same address takes its place, or the record goes.
- PTR records that name any other host are left alone, and so are delegated names and wildcards.

A dry run shows these changes too, and each is in the history of the reverse zone. Undoing a change also takes back what it did to reverse zones, as long as nobody has changed those records since. A reverse zone that does not load is left alone. Copying in zone files at startup changes nothing else. `--no-reverse` turns this off.

A dynamic update key or a router can cause PTR changes this way, but only for addresses that its own hosts gain or lose.
