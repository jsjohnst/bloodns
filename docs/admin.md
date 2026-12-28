# Admin page

The admin page is at <http://127.0.0.1:8053> unless `--admin` says otherwise.

| Page | What is there |
| --- | --- |
| **Overview** | anything that needs attention, the totals, and charts of the traffic for up to a week |
| **Zones** | every zone, with buttons to make, import or copy one, and the latest changes. Choose a zone for its records, its signing and its history |
| **Queries** | what a client would be told about a name, and the last 200 questions with their answers |
| **Fleet** | with `--fleet`: every node and how it is doing, refreshed each second. See [Run a fleet](fleet.md#watch-it) |
| **Access** | keys for programs and other servers, and passwords for routers |
| **Server** | the setup, a button that reloads it, and the backups |

Without `--db`, in Static mode, you can look at everything and reload, but not edit. The pages keep themselves up to date while they are open. In a fleet, only the manager has this page, and its numbers cover all nodes.

![The Zones page: three zones, of which one is signed and one is copied from another server](images/zones.webp)

It answers only to an IP address or `localhost` in the URL, so that a hostile web page cannot reach it under a name of its own.

## Login

**Without a login, whoever can reach the page can change your zones.** To add one, make a file with a password and start the server with it:

```sh
(umask 077; ./build/bloodns --hash-password > admin-login)      # asks for a password of 12 or more characters
./build/bloodns --db bloodns.db --admin-login admin-login
```

The file holds only a hash. For now there is one account, `admin`. A session lasts 12 hours, or until the server stops. What you were typing then is still there after you sign in again. After 10 wrong passwords in a minute, nobody can sign in until the minute has passed; sessions and tokens go on working.

[The same in a container](getting-started.md#more-options-in-a-container).

### Change the password

1. Make a new line in a file of its own. Do not write straight into `admin-login`, which would remove your tokens:

   ```sh
   (umask 077; ./build/bloodns --hash-password > new-line)
   ```

2. In `admin-login`, put it in place of the line that starts with `user`, and delete `new-line`.
3. Choose **Reload** on the **Server** page, or send a `SIGHUP`. That ends all sessions, so sign in with the new password.

## Tokens for programs

A program sends a token instead of a password. Add one to the same file:

```sh
./build/bloodns --new-token deploy >> admin-login                    # may do everything
./build/bloodns --new-token prometheus --read-only >> admin-login    # can change nothing
```

[The same in a container](getting-started.md#more-options-in-a-container).

Each command shows the token once, and the file gets only its hash. After a reload, the program sends it with every request:

```sh
curl -H 'Authorization: Bearer bloodns_...' http://127.0.0.1:8053/api/status
```

To take a token back, delete its line and reload. The history names who made each change, `admin` or `token deploy`. Without a login, that is always `admin`.

Only the page itself, `/healthz` and what signing in needs stay open to everyone.

## From another machine

The interface speaks plain HTTP, so a password or token sent across a network can be read on the way. Leave it on `127.0.0.1` and go through an SSH tunnel:

```sh
ssh -L 8053:127.0.0.1:8053 server
```

Then open <http://127.0.0.1:8053> on your own machine.
