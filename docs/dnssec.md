# DNSSEC

With DNSSEC, resolvers can check that answers come from you and were not changed on the way. bloodns makes the key, signs, and renews the signatures by itself. It needs `--db`.

> **Read [how to stop](#stop-signing) before you start.** A mistake with the DS record at the registrar takes the whole domain off the air for many people.

## Sign a zone

1. On the admin page, open the zone and choose **Sign this zone**. The server makes a key, and from then on signs what it sends to anyone who asks for signatures. For everyone else nothing changes.

   ![The DNSSEC part of the page of a zone, with the DS and DNSKEY records](images/dnssec.webp)
2. If the zone has [secondaries](secondaries.md), wait until all of them have the signed version.
3. Give the DS record that now stands on the page of the zone to the registrar of your domain. Some ask for the DNSKEY record instead. For a zone below another one of yours, add the DS record to that one, beside the NS records for it that must be there.
4. Check the result at [dnsviz.net](https://dnsviz.net).

## Stop signing

Go the other way round:

1. Have the registrar remove the DS record.
2. Wait a day or two, until resolvers have forgotten it.
3. Only then choose **Stop signing**.

While the registrar still has a DS record that does not match, much of the internet cannot reach the domain at all. For the same reason the key of a deleted zone is kept, and signs the zone again if it comes back.

## Keep it running

Signatures hold for up to three weeks. The server makes new ones every week and raises the serial, so secondaries fetch them. They then have at least two weeks left, so keep the zone's expire time at 1209600 (two weeks) or less. A wrong clock makes signatures invalid.


## Back up and restore the keys

The keys are in the database. A [backup](backups.md) has them in `dnssec-keys.sealed`, encrypted for the password of the [admin login](admin.md#login):

- The server knows the password only at the moment you sign in, so backups leave the keys out until you have signed in once with `--admin-login` on. The log and the admin page say when they do.
- After you change the password, sign in once. Until then, backups are still sealed for the old one.
- Whoever has a backup can try passwords on it, so choose one that cannot be guessed. Without the password nobody can get the keys back.

To put the keys back:

1. Stop the server.
2. Run this, and type the password that you had at the time of the backup:

   ```sh
   ./build/bloodns --db bloodns.db --restore-keys backups/2026-12-28T030000Z/dnssec-keys.sealed
   ```

   [The same in a container](getting-started.md#more-options-in-a-container).

3. Start the server with [the zones of the same backup](backups.md#go-back-to-a-backup).

The serial of each zone is raised, to the current time in seconds if that is higher, so that secondaries take the zone. If your serials are dates (`2026122701`), they may still be behind: raise the serial above the one that the secondaries have.

## Good to know

- Each zone has one key: ECDSA P-256 with SHA-256 (algorithm 13), flags 257, and a SHA-256 DS record. To replace it, stop signing and start again, with the wait in between.
- Names that do not exist are denied with `NSEC` records, so anyone can list all names of a signed zone. Do not put secrets in names.
- A zone file that is already signed, with its own `RRSIG` or `DNSKEY` records, cannot be signed here.
- BIND can be a secondary of a signed zone. Another bloodns cannot, since it refuses copies of signed zones.
