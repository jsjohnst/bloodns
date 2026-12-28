# Run a fleet

In Fleet mode, the servers that answer DNS are separate from the one where you manage it:

- One **manager** has the database, the web interface, the API and the backups.
- Up to 32 **nodes** answer queries. A node keeps every zone in memory and nothing on disk.

![You edit zones at the manager. It sends each change to three nodes, which answer resolvers from memory](images/fleet.svg)

The manager sends each change to all connected nodes as soon as it is saved. It usually takes milliseconds to get there. The nodes do not wait for each other, so for that time two of them can give different answers (eventual consistency). On each node, a change to several zones takes effect at once. If the manager is down, the nodes go on answering with the zones they have, and catch up when it is back.

This page sets up a manager and three nodes for real traffic. [Compare the modes](README.md#three-ways-to-run-it) first if you are not sure that you need them: one server in Live mode does everything else that a fleet does.

> **Early software.** Neither Blood nor bloodns has been tried by many people yet. Read [Going public](security.md) before you put a real domain on a fleet.

## Try it on a Mac

After you have [built the image](getting-started.md#in-a-container), this starts a manager and three nodes in containers, with the example zones:

```sh
examples/fleet/local.sh start
```

Open <http://127.0.0.1:8063/fleet> to see the nodes, and ask each of them:

```sh
dig @127.0.0.1 -p 5301 +short www.example.com
dig @127.0.0.1 -p 5302 +short www.example.com
dig @127.0.0.1 -p 5303 +short www.example.com
```

Change a record under **Zones** and ask again. Then stop the manager with `container stop bloodns-fleet-manager`, and the nodes still answer. `examples/fleet/local.sh stop` removes it all.

## Set up four machines

You need the `bloodns` program on each, [built from source](getting-started.md#directly-on-your-machine) for that kind of machine, or the container image. The manager can be small and does not have to be reachable from the internet, except by the nodes. Put the nodes in different places: they are your name servers.

| Machine | Runs | Open to |
| --- | --- | --- |
| `manager.example.net` | the manager | the nodes, on TCP port 8055 |
| `ns1`, `ns2`, `ns3` | a node each | everyone, on UDP and TCP port 53 |

### 1. Start the manager

```sh
bloodns --db /var/lib/bloodns/bloodns.db \
  --fleet 0.0.0.0:8055 --listen none \
  --admin 127.0.0.1:8053 --admin-login /etc/bloodns/admin-login \
  --backup-dir /var/lib/bloodns/backups
```

`--fleet` is the address that nodes connect to. `--listen none` means that the manager does not answer DNS itself. Give it an address instead if you use signed [dynamic updates](dynamic-dns.md), which go to the manager, or let [other servers](secondaries.md) copy zones from it.

[Make the login file](admin.md#login) first, and reach the web interface [through a tunnel](admin.md#from-another-machine).

### 2. Add the nodes

Every node has a key of its own. On the **Fleet** page choose **Add node**, enter `ns1`, and save the key as `/etc/bloodns/node.key` on that machine, readable only by the server. It is shown once. Do the same for `ns2` and `ns3`.

From a script, on the manager:

```sh
bloodns --db /var/lib/bloodns/bloodns.db --new-node ns1 > ns1.key
```

### 3. Start the nodes

On each of the three:

```sh
bloodns --join manager.example.net:8055 --join-key-file /etc/bloodns/node.key \
  --listen 0.0.0.0:53
```

A node looks up the manager's name each time it connects, so the manager can move. The key can also be in the environment variable `BLOODNS_JOIN_KEY`.

A node is ready when it has all zones. Until then it answers `SERVFAIL`, so that resolvers ask another one, and its `/healthz` answers 503. That is also the right check for a load balancer. If a zone does not load at the manager, nodes keep the copy they have. One that has none answers `SERVFAIL` for that zone only, and the **Fleet** page says so.

### 4. Put the nodes into the zones

Add an `NS` record for each node to every zone, with addresses for the names, and give the same names to your registrar. The manager does not belong there.

### As services

[`examples/fleet/`](https://github.com/jsjohnst/bloodns/tree/main/examples/fleet) has units for systemd, `bloodns-manager.service` and `bloodns-node.service`, which start all of this at boot. The node runs without a user of its own or any directory that it can write to.

## Watch it

![The Fleet page: three nodes in sync, each with its queries a second, a chart of the last hour and its details](images/fleet.webp)

Each node reports to the manager every second, and the **Fleet** page shows it as it comes in:

| Shown | Meaning |
| --- | --- |
| In sync | it serves the latest zones |
| Getting changes | it is connected, and has not confirmed the latest change yet |
| Not connected | the manager has lost it. If the node still runs, it answers with the zones it had |
| Never connected | no connection since the manager started |
| Last change served after | from saving a change until this node served it |
| Reply built in | the average time to work out a reply, without the network |
| Signatures from memory | replies in signed zones that needed no new signature |

A line at the top of every page says how many nodes are in sync. **Overview** and **Queries** add up all nodes, and list what needs attention: a node that is away, one with a wrong clock, a zone that it could not take over, or a key that two machines use.

For alerts, the manager's `/metrics` has the state of each node, and each node has its own `/metrics` with its queries. [Monitoring](monitoring.md#a-fleet) lists them.

## When something fails

| What happens | What the fleet does |
| --- | --- |
| A node stops | the other nodes answer. When it is back, it gets all zones and is ready within seconds |
| The manager stops | the nodes go on answering. Nothing can be changed until it is back. The nodes try to reach it at least every 20 seconds |
| A node is cut off from the manager | it serves what it has, for as long as the expire time in the `SOA` record of each zone says (two weeks in zones made here), and then answers `SERVFAIL` for that zone |
| A zone no longer loads on the manager | the nodes keep the last good copy. The manager's **Overview** names the zone |
| A node cannot take over a zone | it keeps the copy it had, or answers `SERVFAIL` for that zone alone. The Fleet page says why |
| A node restarts while the manager is down | **it has no zones, and answers `SERVFAIL`** until the manager is back. Don't restart nodes then |
| The manager's disk is lost | start a new one from a [backup](backups.md) at the same address. Keys of nodes are not in backups: add the nodes again |

After a break, a node says which zones it has, and gets only those that are different.

## Update bloodns

Update the manager first, and then one node at a time. Wait until each is **In sync** before you go on. If the new version changed how the two talk, nodes with the old one go on serving their zones until you update them.

## Remove a node

Take it out of the `NS` records, and wait until the TTL of those has passed. Then choose **Remove** on the Fleet page, and stop the server. Its key stops working at once.

If a node was stolen or broken into, remove it on the Fleet page right away. Its keys for your signed zones are lost with it, so replace those too: [stop signing](dnssec.md#stop-signing) each zone, and then sign it again.

## How the connection is protected

- A node calls the manager, never the other way round, so nodes need no open port besides DNS.
- Both sides prove that they know the node's key, and all that follows is encrypted, with a new key for each connection. This is the [Noise protocol](https://noiseprotocol.org/noise.html), `NNpsk0_25519_ChaChaPoly_SHA256`.
- A key belongs to one node. If two machines use the same one, the later takes the place of the earlier, and the two keep pushing each other out.
- **A node has the private keys of your signed zones in memory**, because it signs answers itself. Whoever controls a node can read all zones and those keys.
- Strangers who reach port 8055 cannot get in, and are sent away after three seconds. Still, let only the nodes through the firewall.
- `/metrics` and `/healthz` of a node have no login. They are on `127.0.0.1:8053` unless `--admin` says otherwise.

## How much it can take

Measured on an Apple M5 Max with release builds. Your network will be the limit before most of these:

| | |
| --- | --- |
| Queries one node answers | 1.3 million a second, or 1 million in a signed zone, in a Linux container with 6 virtual cores that it shared with the program that sent them |
| A change with few zones | saved in 3 ms, and served by three nodes 3 ms later |
| A change with 1,000,000 records in 901 zones | saved in 0.12 s, and served by three nodes 53 ms later |
| The same in a zone of 100,000 records | saved in 0.35 s, and served by three nodes 0.2 s later |
| Memory for those 1,000,000 records | 0.6 to 0.8 GB on a node, up to 1.9 GB on the manager |
| Start of a node until it serves all of them | about 1 second |

There is no cache of answers that could be out of date: since all zones are in memory, working out a reply takes about as long as looking one up. DNSSEC signatures do take long to make, so nodes keep up to 2,000,000 of them. `--signatures` changes that.

## What a node does not do

- It takes no changes: dynamic updates, routers and the API go to the manager.
- No other server can copy zones from it. Point [secondaries](secondaries.md) at the manager.
- It has no web interface.
