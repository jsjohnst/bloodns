# Get started

At the end of this page you have a server with a zone of your own, which you can edit in the browser. It takes about ten minutes, most of which is the build.

This sets up one server with a database, which the manual calls [Live](README.md#three-ways-to-run-it). You can turn it into the manager of [several servers](fleet.md) later.

There is no download yet, so each way builds bloodns from its source:

- [With one command](#with-one-command), on a Mac: a script does it all.
- [With your coding agent](#with-your-coding-agent): it reads this page and does it for you.
- [In a container](#in-a-container), the safe and transparent way: you run each step yourself.
- [Directly on your machine](#directly-on-your-machine), without a container.

> **Early software.** Blood, the language, says that it is [not ready for production](https://github.com/anomalyco/blood#readme), and bloodns is young too. Use it to learn, at home or in a lab, and not yet for a domain that you depend on.

## With one command

On a Mac with Apple silicon, macOS 26 or newer, and [Homebrew](https://brew.sh):

```sh
curl -fsSL https://jsjohnst.github.io/bloodns/install.sh | bash
```

[The script](https://github.com/jsjohnst/bloodns/blob/main/docs/install.sh) takes the same steps as [In a container](#in-a-container). It checks your Mac first, and stops before it changes anything if a port is taken or something else is in the way. The source goes into `~/bloodns`, or where `BLOODNS_SOURCE` says.

Go on with [your first zone](#your-first-zone).

## With your coding agent

Give this to an agent that can run commands on your machine:

```text
Set up bloodns, an authoritative DNS server, on this computer.

Read https://raw.githubusercontent.com/jsjohnst/bloodns/main/docs/getting-started.md and follow it. Before you install anything, tell me what you are going to run, and ask me which domain to make a zone for (example.com is fine for a try).

Then install and start bloodns, make the zone with a www record, and check with dig that the server answers. Keep it on 127.0.0.1: do not open it to the network or change my firewall.

At the end, tell me the address of the web interface, where the data is, and how to stop and remove everything.
```

If you are that agent: use [In a container](#in-a-container) on a Mac with Apple silicon, and [Directly on your machine](#directly-on-your-machine) elsewhere. Make the zone and its record with the [HTTP API](https://raw.githubusercontent.com/jsjohnst/bloodns/main/docs/api.md).

## In a container

The safe and transparent way: you see each step, and the server runs apart from the rest of your Mac. This uses [Apple's `container`](https://github.com/apple/container), on a Mac with Apple silicon and [Homebrew](https://brew.sh).

1. Install it, and get the source:

   ```sh
   brew install container
   container system start          # the first time, accept the Linux kernel it offers
   git clone https://github.com/jsjohnst/bloodns.git
   cd bloodns
   ```

2. Build the image. Compiling needs more memory than a build gets by default:

   ```sh
   container build --memory 8g -t bloodns -f Containerfile .
   ```

3. Make a volume for the database. A new volume belongs to root, so give it to the server's user once:

   ```sh
   container volume create bloodns-data
   container run --rm --user root --entrypoint /bin/chown \
     -v bloodns-data:/var/lib/bloodns bloodns bloodns /var/lib/bloodns
   ```

4. Start the server. If you tried the example zones before, remove that container first, with `container stop bloodns` and `container rm bloodns`.

   ```sh
   container run -d --name bloodns \
     -v bloodns-data:/var/lib/bloodns \
     -p 127.0.0.1:5300:5300/udp -p 127.0.0.1:5300:5300/tcp \
     -p 127.0.0.1:8053:8053/tcp \
     bloodns --db /var/lib/bloodns/bloodns.db
   ```

Go on with [your first zone](#your-first-zone).

## Directly on your machine

This has been tested on macOS. The container runs the arm64 Linux build.

1. Install Blood 0.0.25 or newer, following its [installation steps](https://github.com/anomalyco/blood#get-started). `package.blood` names the compiler version that bloodns needs, and Blood downloads that one if yours differs.
2. Build bloodns and start it:

   ```sh
   git clone https://github.com/jsjohnst/bloodns.git
   cd bloodns
   mkdir -p build
   blood build -o build/bloodns
   ./build/bloodns --db bloodns.db
   ```

Ctrl-C stops the server.

## Your first zone

Open <http://127.0.0.1:8053>. The overview says that there are no zones yet.

1. Choose **Zones**, then **New zone**.
2. Enter `example.com`, or a domain that you own. Leave the name of the server at `ns1`, and give it the address `192.0.2.1`. For a real domain, this is the public address of your server.

   ![The form for a new zone, with its name, the name of the server and its addresses](images/new-zone.webp)
3. Choose **Make zone**. You are now on the page of the zone.
4. Choose **Add record**, enter the name `www` and the data `192.0.2.80`, and save.

The server answers for it at once:

```sh
dig @127.0.0.1 -p 5300 +short www.example.com      # 192.0.2.80
```

Each change is listed under **Changes** at the bottom of the page. Choose **Undo** there, and the record is gone again.

![The list of changes to a zone, each with an Undo button](images/changes.webp)

## Start from zone files

If you have zone files already, or want to keep your zones in Git, start the server with the directory they are in. This is Static mode: there is no database, and the web interface shows your zones but does not edit them. Try it with the examples:

```sh
./build/bloodns --zones examples/zones
```

In a container, mount the directory where the image expects it, and leave out `--db`. If a container named `bloodns` exists already, stop and remove it first:

```sh
container run -d --name bloodns \
  -v "$PWD/examples/zones:/etc/bloodns/zones" \
  -p 127.0.0.1:5300:5300/udp -p 127.0.0.1:5300:5300/tcp \
  -p 127.0.0.1:8053:8053/tcp \
  bloodns
```

After you edit a file, raise the serial in its SOA record, so that [other servers with a copy](secondaries.md) notice. Then reload with **Reload zone files** on the admin page, or with a signal:

```sh
kill -HUP "$(pgrep bloodns)"
container kill --signal HUP bloodns         # in a container
```

To have both, files to begin with and editing in the browser, add `--db` and `--seed`. See [Database and editing](database.md).

## Everyday container commands

```sh
container logs bloodns
container stop bloodns
container start bloodns
container rm bloodns           # once it is stopped; the volume with the database stays
```

To update, build the image again, remove the container and run it again as before.

## More options in a container

The manual shows commands for a server that runs directly on your machine. In a container, options go after the name of the image, and files that must last go on the volume, under `/var/lib/bloodns`. To start a server with a [login](admin.md#login), [backups](backups.md) and [updates from routers](dynamic-dns.md#routers):

1. Stop and remove the container you have. The volume with the database stays:

   ```sh
   container stop bloodns
   container rm bloodns
   ```

2. Make the login file, on the volume:

   ```sh
   container run --rm -it --entrypoint /bin/sh -v bloodns-data:/var/lib/bloodns bloodns \
     -c 'umask 077; bloodns --hash-password > /var/lib/bloodns/admin-login'
   ```

3. Start the server:

   ```sh
   container run -d --name bloodns \
     -v bloodns-data:/var/lib/bloodns \
     -p 127.0.0.1:5300:5300/udp -p 127.0.0.1:5300:5300/tcp \
     -p 127.0.0.1:8053:8053/tcp -p 8054:8054/tcp \
     bloodns --db /var/lib/bloodns/bloodns.db \
     --admin-login /var/lib/bloodns/admin-login \
     --backup-dir /var/lib/bloodns/backups \
     --dyndns 0.0.0.0:8054
   ```

While it runs, `container exec` changes the login file. Reload afterwards, on the **Server** page or with `container kill --signal HUP bloodns`:

```sh
# add a token for a program
container exec bloodns /bin/sh -c 'bloodns --new-token deploy >> /var/lib/bloodns/admin-login'

# change the password and keep the tokens
container exec -it bloodns /bin/sh -c 'cd /var/lib/bloodns; umask 077
  bloodns --hash-password > new && sed "/^user /d" admin-login >> new && mv new admin-login; rm -f new'
```

To do one thing and exit, use a container that removes itself. For anything with `--db`, stop the server before:

```sh
# check zone files
container run --rm -v "$PWD/zones:/etc/bloodns/zones" bloodns --check

# put the DNSSEC keys of a backup back
container run --rm -it -v bloodns-data:/var/lib/bloodns bloodns --db /var/lib/bloodns/bloodns.db \
  --restore-keys /var/lib/bloodns/backups/2026-12-28T030000Z/dnssec-keys.sealed
```

To [go back to a backup](backups.md#go-back-to-a-backup), run the server once with `--zones /var/lib/bloodns/backups/2026-12-28T030000Z --overwrite`.

## Where to go next

- [Add a login](admin.md#login). Without one, whoever reaches the admin page can change your zones.
- [Back up the zones](backups.md).
- [Going public](security.md), before you point a real domain at the server.
- [Run a fleet](fleet.md), when one server is not enough.
