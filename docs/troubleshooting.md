# Troubleshooting

The log usually says what is wrong: it goes to standard error, or in a container to `container logs bloodns`. The **Overview** of the admin page lists zones that did not load and other trouble.

## `zones: No such file or directory`

Without options, the server looks for zone files in a directory named `zones`. Start it with `--db bloodns.db` to make zones on the admin page, or with `--zones DIR` for the files you have.

## `Address already in use`

Another program has the port, perhaps a bloodns that still runs. Stop that one, or choose other addresses with `--listen` and `--admin`.

## The published ports reset or time out, but the container's own address works

macOS is probably blocking Apple's port forwarder, and `container system logs` shows `No route to host`. Look for `container` under System Settings > Privacy & Security > Local Network. Meanwhile, use the address in the IP column of `container list`, for example `dig @192.168.64.4 -p 5300 www.example.com`.

## The image build ends with `Killed` or `cannot allocate memory`

Compiling needs more than the 2 GB that the builder gets by default: add `--memory 8g` to `container build`.

## Queries get `REFUSED`

No loaded zone holds that name. The **Zones** page lists the zones and any file that did not load.

## An `ALIAS` gets `SERVFAIL`

Its target has not been found yet. **ALIAS targets** on the **Zones** page says why; `--resolver` names another server to ask.

## The admin page answers `wrong_host`

Open it by IP address or as `localhost`.

## The admin API answers `sign_in`

The server runs with `--admin-login`: sign in on the page, or send a [token](admin.md#tokens-for-programs).

## `database ... cannot be opened`

The server's user cannot write to the directory. In a container, run the [`chown` command](getting-started.md#in-a-container) for the volume.

## An update gets `NOTAUTH`

With `BADKEY`, the server has no key of that name and algorithm; with `BADSIG`, the secrets differ; with `BADTIME`, a clock is wrong, or the server had only just started: send the update again. Without any of these, the server does not hold the zone.

## An update gets `REFUSED`

It was not signed, the key may not change that name, or the change would break the zone. The log says which.

## A node does not connect

Its log says why, and so does the log of the manager:

| Log of the node | Cause |
| --- | --- |
| `cannot connect` | wrong address, a firewall, or no manager there: is it started with `--fleet`, on an address that others can reach? |
| `the manager hung up` | the manager does not know this key. Was the node removed on the Fleet page, or the database replaced? Its log says `there is no node` or `it has a wrong key`. Or the versions are too far apart |
| `the name ... cannot be looked up` | the node's machine has no working resolver. Use the address of the manager |

## A node answers `SERVFAIL` for everything

It has not reached the manager since it started, or not for longer than its zones may be served without. See [When something fails](fleet.md#when-something-fails).

## `container run` says the name exists

Run `container start bloodns` to start it as it was, or remove it with `container stop bloodns` and `container rm bloodns`. The volume with the database stays.

## The server runs but has no zones

With `--db`, zone files are not read by themselves. Make a zone on the admin page, or start once with `--seed`. The log has a warning about it.

## A record leads to the wrong name

If `dig` shows `host.example.net.example.com`, the data lacks its last dot. Write `host.example.net.` for a name outside the zone.
