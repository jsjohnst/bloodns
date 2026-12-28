# Admin page

The admin page is at <http://127.0.0.1:8053> unless `--admin` says otherwise.

| Page | What is there |
| --- | --- |
| **Overview** | anything that needs attention, the totals, and charts of the traffic for up to a week |
| **Zones** | every zone, with buttons to make, import or copy one, and the latest changes. Choose a zone for its records, its signing and its history |
| **Queries** | what a client would be told about a name, and the last 200 questions with their answers |
| **Access** | keys for programs and other servers, and passwords for routers |
| **Server** | the setup, a button that reloads it, and the backups |

Without `--db`, you can look at everything and reload, but not edit.

![The Zones page: four zones, of which one is signed and one is copied from another server](images/zones.webp)

It answers only to an IP address or `localhost` in the URL, so that a hostile web page cannot reach it under a name of its own.

## Login

**Without a login, whoever can reach the page can change your zones.** To add one, make a file with a password and start the server with it:

```sh
(umask 077; ./build/bloodns --hash-password > admin-login)      # asks for a password of 12 or more characters
./build/bloodns --db bloodns.db --admin-login admin-login
```

The file holds only a hash. For now there is one account, `admin`. A session lasts 12 hours, or until the server stops. After 10 wrong passwords in a minute, nobody can sign in until the minute has passed; sessions and tokens go on working.

To change the password, make a new line and put it in place of the old one, then reload with `SIGHUP`. That ends all sessions.

In a container, make the file on the volume, and name it when you start the server:

```sh
container run --rm -it --entrypoint /bin/sh -v bloodns-data:/var/lib/bloodns bloodns \
  -c 'umask 077; bloodns --hash-password > /var/lib/bloodns/admin-login'
```

## Tokens for programs

A program sends a token instead of a password. Add one to the same file:

```sh
./build/bloodns --new-token deploy >> admin-login                    # may do everything
./build/bloodns --new-token prometheus --read-only >> admin-login    # can change nothing
```

Each command shows the token once, and the file gets only its hash. After a reload, the program sends it with every request:

```sh
curl -H 'Authorization: Bearer bloodns_...' http://127.0.0.1:8053/api/status
```

To take a token back, delete its line and reload. The history names who made each change, `admin` or `token deploy`.

Only the page itself, `/healthz` and what signing in needs stay open to everyone.

## From another machine

The interface speaks plain HTTP, so a password or token sent across a network can be read on the way. Leave it on `127.0.0.1` and go through an SSH tunnel:

```sh
ssh -L 8053:127.0.0.1:8053 server
```

Then open <http://127.0.0.1:8053> on your own machine.
