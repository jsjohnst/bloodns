# Troubleshooting

The log usually says what is wrong: it goes to standard error, or in a container to `container logs bloodns`. The **Overview** of the admin page lists zones that did not load and other trouble.

## The published ports reset or time out, but the container's own address works

macOS is probably blocking Apple's port forwarder, and `container system logs` shows `No route to host`. Look for `container` under System Settings > Privacy & Security > Local Network. Meanwhile, use the address in the IP column of `container list`, for example `dig @192.168.64.4 -p 5300 www.example.com`.

## The image build ends with `Killed` or `cannot allocate memory`

Compiling needs more than the 2 GB that the builder gets by default: add `--memory 6g` to `container build`.

## Queries get `REFUSED`

No loaded zone holds that name. The **Zones** page lists the zones and any file that did not load.

## The admin page answers `wrong_host`

Open it by IP address or as `localhost`.

## The admin API answers `sign_in`

The server runs with `--admin-login`: sign in on the page, or send a [token](admin.md#tokens-for-programs).

## `database ... cannot be opened`

The server's user cannot write to the directory. In a container, run the [`chown` command](getting-started.md#in-a-container) for the volume.

## An update gets `NOTAUTH`

With `BADKEY`, the server has no key of that name and algorithm; with `BADSIG`, the secrets differ; with `BADTIME`, a clock is wrong. Without any of these, the server does not hold the zone.

## An update gets `REFUSED`

It was not signed, the key may not change that name, or the change would break the zone. The log says which.

## `container run` says the name exists

Run `container start bloodns`, or remove the old one first.

## The server runs but has no zones

With `--db`, zone files are not read by themselves. Make a zone on the admin page, or start once with `--seed`. The log has a warning about it.

## A record leads to the wrong name

If `dig` shows `host.example.net.example.com`, the data lacks its last dot. Write `host.example.net.` for a name outside the zone.
