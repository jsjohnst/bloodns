# Backups

```sh
./build/bloodns --db bloodns.db --backup-dir backups
```

[The same in a container](getting-started.md#more-options-in-a-container). There, keep the backups on the volume, or they go when you remove the container.

With `--backup-dir DIR` the server writes every zone to zone files once a day, reads them back to make sure they are good, and keeps the last 14 backups. Each is a directory named after the time in UTC:

```
backups/2026-12-28T030000Z/example.com.zone
```

If nothing changed since the last backup, no new one is made, so old states are not pushed out by copies of the same one. **Back up now** on the admin page, or `POST /api/backup`, makes one at once.

`--backup-every 12h` changes how often, and `--backup-keep 30` how many are kept.

![The Server page, with the setup and the state of the backups](images/server.webp)

## What is in a backup

A backup holds the zones. If you use any of these, copy them yourself:

- the history of changes, the keys and the router hosts, which are in the database
- the files that you gave to `--admin-login` and `--update-keys`

The keys of [signed zones](dnssec.md) are in the backup too, encrypted for the admin password, once you have signed in with it. Without a [login](admin.md#login) they are left out, and the overview says so. [DNSSEC](dnssec.md#back-up-and-restore-the-keys) says how that works.

Keep the directory on another disk, or copy it elsewhere.

## Go back to a backup

To take back a single mistake, [undo it](database.md#history-and-undo) instead. To go back to a whole backup, stop the server and start it once with the backup as its zone files and `--overwrite`:

```sh
./build/bloodns --db bloodns.db --zones backups/2026-12-28T030000Z --overwrite
```

Zones that are not in the backup stay as they are. The backup is ordinary zone files, so you can also open one, copy a few lines and paste them under **Import records**, or take it to another DNS server.

## When a backup fails

A zone that does not load cannot be backed up: the admin page says so, and the newest backup that has it is kept for as long as that lasts. A backup that fails is logged, shown on the admin page and counted in `bloodns_backups_total`, and tried again after five minutes. [Monitoring](monitoring.md) has alerts for it.
