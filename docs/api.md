# HTTP API

Everything that the admin page does goes through this API, so a script can do it too. The examples use the default address, `http://127.0.0.1:8053`.

- With a [login](admin.md#login), send a token: `Authorization: Bearer bloodns_...`
- Every `POST` needs an `X-Requested-By` header with any value, which keeps other web pages from sending one. Most take JSON.
- Endpoints that change something need `--db`, except for `/api/reload` and `/api/backup`.
- Times ending in `_ms` are milliseconds since 1970.

An `origin` works with or without the dot at the end.

## Zones and records

| Request | What it does |
| --- | --- |
| `GET /api/status` | addresses, uptime, totals and the state of each zone |
| `GET /api/zone?origin=example.com.` | every record of a zone |
| `GET /api/export?origin=example.com.` | the zone as a zone file |
| `POST /api/new-zone` | make a zone |
| `POST /api/records` | remove and add records as one change |
| `POST /api/import` | add records in zone file format to a zone, replace the zone or create it |
| `POST /api/delete-zone` | delete a zone: `{"origin": "example.com"}` |

Make a zone. `name_server` is one word for a name in the zone, or a full name such as `ns1.example.net`. The addresses are its own, and are left out if its name is in another zone:

```sh
curl http://127.0.0.1:8053/api/new-zone -H 'X-Requested-By: me' -H 'Content-Type: application/json' \
  -d '{"origin": "example.com", "name_server": "ns1", "addresses": ["192.0.2.1"]}'
```

Change an address, here in the example zone from `examples/zones`. What is to be removed must be there as you say. With `"dry_run": true` the change is only checked:

```sh
curl http://127.0.0.1:8053/api/records -H 'X-Requested-By: me' -H 'Content-Type: application/json' -d '{
  "origin": "example.com", "dry_run": false,
  "remove": [{"name": "mail", "ttl": 3600, "record_type": "A", "data": "192.0.2.25"}],
  "add":    [{"name": "mail", "ttl": 3600, "record_type": "A", "data": "192.0.2.26"}]
}'
```

Import lines of a zone file:

```sh
curl http://127.0.0.1:8053/api/import -H 'X-Requested-By: me' -H 'Content-Type: application/json' \
  -d '{"origin": "example.com", "text": "$TTL 1h\nftp A 192.0.2.21\n", "replace": false, "dry_run": true}'
```

`new-zone`, `records`, `import`, `delete-zone` and `undo` answer with what they did, or would do:

```json
{"added": 2, "removed": 2, "serial": 2026122702, "warnings": [], "reverse": []}
```

The `SOA` record counts as one out and one in, because its serial moves. `reverse` lists the [reverse zones](database.md#reverse-records) that changed too.

## History

| Request | What it does |
| --- | --- |
| `GET /api/changes` | the last 50 changes; `?origin=example.com` for one zone, `?before=ID` for older ones |
| `GET /api/change?id=ID` | the records a change put in and took out, up to 1000 |
| `POST /api/undo` | undo a change: `{"id": 12, "dry_run": false}` |

## Queries

| Request | What it does |
| --- | --- |
| `GET /api/lookup?name=www.example.com&record_type=A` | the answer a client would get |
| `GET /api/queries` | the last 200 queries |
| `GET /api/traffic?minutes=60` | queries, errors and limited replies over time, for at most a week |

## Keys and routers

| Request | What it does |
| --- | --- |
| `GET /api/update-keys` | the keys, without their secrets |
| `POST /api/new-update-key` | make a key: `{"name": "laptop", "algorithm": "hmac-sha256", "allowed": ["laptop.example.com"], "transfers": []}`. With `"secret": "..."` in base64 it takes over a key that another server made, and both lists may be empty |
| `POST /api/limit-update-key` | change what a key may do: `{"name": "laptop", "allowed": [...], "transfers": [...]}` |
| `POST /api/revoke-update-key` | revoke one: `{"name": "laptop"}` |
| `GET /api/dynamic-hosts` | the names that routers may set |
| `POST /api/new-dynamic-host` | add one: `{"name": "home.example.com"}`. The answer has its password |
| `POST /api/remove-dynamic-host` | remove one, in the same form |

## Copied zones, signing and ALIAS

| Request | What it does |
| --- | --- |
| `GET /api/copied-zones` | the zones copied from another server, and how the last look at it went |
| `POST /api/new-copied-zone` | copy a zone: `{"name": "example.net", "primary": "192.0.2.1", "key": "ns2"}`, with an empty `key` for none |
| `POST /api/check-copied-zone` | look at its primary now: `{"name": "example.net"}` |
| `POST /api/remove-copied-zone` | stop copying it, in the same form |
| `GET /api/signed-zones` | the signed zones, with their DS and DNSKEY records |
| `POST /api/sign-zone` | sign a zone: `{"name": "example.com"}` |
| `POST /api/stop-signing` | stop signing it, in the same form. **[Read this first](dnssec.md#stop-signing)** |
| `GET /api/aliases` | the targets of ALIAS records, with their addresses |

## Nodes

On the manager of a [fleet](fleet.md):

| Request | What it does |
| --- | --- |
| `GET /api/nodes` | every node: its `state` (`synced`, `syncing`, `offline` or `waiting`), its totals, and what is wrong with it |
| `POST /api/new-node` | add one: `{"name": "ns1"}`. The answer has its key, which is not shown again |
| `POST /api/remove-node` | remove one, in the same form |

## The server

| Request | What it does |
| --- | --- |
| `GET /healthz` | `ok` while the server runs |
| `GET /metrics` | [Prometheus metrics](monitoring.md) |
| `POST /api/reload` | read the zones, the login file and the key file again |
| `POST /api/backup` | back up the zones now, with `--backup-dir` |

The page itself signs in with `POST /api/sign-in`, which sets a cookie, and `POST /api/sign-out`; `GET /api/session` says whether that is needed. A program is better off with a token.

## Errors

An error has a status and says what is wrong. A request that is not understood at all has `title` and mostly `detail` instead of `code` and `message`:

```json
{"code": "bad_lines", "message": "Nothing was imported, because some lines are wrong",
 "lines": [{"at": "line:2", "message": "..."}]}
```

| Status | Meaning |
| --- | --- |
| 400 | `X-Requested-By` or a parameter is missing, or a parameter makes no sense |
| 401 | sign in, or send a token |
| 403 | the token may only read, or the password is wrong |
| 404 | no such zone or change |
| 409 | it does not fit what is there: a record to remove is gone, a zone to make exists, the zone is a copy, or the zones come from files |
| 421 | use the IP address of the server or `localhost` in the URL |
| 422 | the JSON is wrong or lacks something, or the change would not leave a good zone; the message says which |
| 429 | too many wrong passwords; wait a minute |
| 500 | the database, a reload or a backup failed, or there is no `--backup-dir` to back up to |
