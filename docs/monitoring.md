# Monitoring

## On the admin page

**Overview** draws the queries, names not found, errors and rate limited replies of the last hour, six hours, day or week. These counts are kept in memory, so they start again with the server. Zones that did not load, failed backups and other trouble are listed at the top.

![The overview, with charts of queries, names not found, errors and rate limited replies](images/overview.webp)

**Queries** shows the last 200 questions with who asked, what they got and how long it took. For TCP the port is shown as 0, and the address is missing for zone transfers and for clients on IPv6.

![The Queries page, with a lookup and the latest queries](images/queries.webp)

## Is it up?

`/healthz` says `ok` while the server runs, and needs no login. To check the DNS side too, ask for the SOA of a zone:

```sh
curl -fsS http://127.0.0.1:8053/healthz
dig @127.0.0.1 -p 5300 +short example.com SOA
```

## Prometheus and Grafana

`/metrics` has these for [Prometheus](https://prometheus.io):

| Metric | Meaning |
| --- | --- |
| `bloodns_queries_total` | queries answered, by transport and type |
| `bloodns_responses_total` | replies sent, by response code |
| `bloodns_response_seconds` | time to build a reply |
| `bloodns_truncated_responses_total` | UDP replies cut short, so that the client asks again over TCP |
| `bloodns_limited_responses_total` | UDP replies held back by the [rate limit](security.md#forged-addresses) |
| `bloodns_ignored_packets_total` | packets that were not queries and got no reply |
| `bloodns_zones`, `bloodns_records` | zones and records being served |
| `bloodns_broken_zone_files` | zones that did not load |
| `bloodns_reloads_total` | reloads, by result |
| `bloodns_backups_total` | backups, by result |
| `bloodns_last_backup_timestamp_seconds` | when the zones were last backed up, 0 if never |

[`monitoring/`](https://github.com/jsjohnst/bloodns/tree/main/monitoring) in the repository has files to start from:

- `prometheus.yml`: a configuration that reads `/metrics`
- `bloodns-alerts.yml`: alerts when the server is down, fails to answer, is slow, holds back many replies, has zones that did not load, or has no recent backup
- `grafana-dashboard.json`: a dashboard, to import under **Dashboards → New → Import**

They expect the Prometheus job to be named `bloodns`. If you use a [login](admin.md#login), give Prometheus a [read-only token](admin.md#tokens-for-programs).

## The log

The server logs to standard error: starts and stops, reloads, and every change with who made it. `--verbose` adds dropped TCP clients and replies that could not be sent. `SIGUSR1` logs the query totals.
