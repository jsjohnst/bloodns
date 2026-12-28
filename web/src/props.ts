// Written by the server from its Blood types. Do not edit.

export type OverviewPage = {
  /** What every page needs. */
  "shell": {
    "now_ms": number;
    /** How the server runs: `static` from zone files, `live` from a database, or `fleet` as the manager of others. */
    "mode": string;
    /** Whether there is something to see about keys and routers. */
    "has_access": boolean;
    /** Whether callers have to sign in. */
    "login": boolean;
    "user": string;
    /** Whether zones can be changed here, and this caller may. */
    "editable": boolean;
    /** Whether the zones come from a database. */
    "has_database": boolean;
    "zone_source": string;
    /** The nodes of the fleet, and those of them that serve the latest zones. */
    "nodes": number;
    "synced_nodes": number;
    /** What the database would not give, so that nothing on the page passes for all there is. */
    "faults": Array<string>;
  };
  "problems": Array<{
    "text": string;
    "link": string;
  }>;
  "started_at_ms": number;
  /** Counts for logs, metrics and the admin interface. */
  "summary": {
    "zones": number;
    "records": number;
    /** Files that did not load, including those whose earlier version is still served. */
    "broken": number;
  };
  /** Totals since the server started. */
  "totals": {
    "udp": number;
    "tcp": number;
    "ignored": number;
    /** Replies over UDP dropped or cut short, because one network was asking too much. */
    "limited": number;
    "truncated": number;
    "reloads": number;
    "failed_reloads": number;
    /** Time spent on building replies. */
    "micros": number;
    "codes": Array<{
      "code": string;
      "count": number;
    }>;
  };
  "minutes": number;
  /** Counts over some time, each for `step_minutes`. The last one is still being counted. */
  "traffic": {
    "step_minutes": number;
    "points": Array<{
      /** When the point starts. */
      "at_ms": number;
      "queries": number;
      /** Answered with NXDOMAIN. */
      "not_found": number;
      /** Answered with any other error, such as REFUSED or SERVFAIL. */
      "errors": number;
      /** UDP replies dropped or cut short. */
      "limited": number;
    }>;
  };
  "nodes": Array<{
    "name": string;
    /** `synced`, `syncing`, `offline`, or `waiting` if it has not joined since the manager started. */
    "state": string;
    "address": string;
    "version": string;
    "created_at_ms": number;
    /** Of its program, by the clock here. */
    "started_at_ms": number;
    "connected_at_ms": number;
    /** When it last said something, 0 if never. */
    "seen_at_ms": number;
    /** Of the zones it serves. */
    "generation": number;
    /** From the last change until the node served it, in milliseconds, or -1 if there was none while it was connected. */
    "delay_ms": number;
    "queries_per_second": number;
    /** On average, to build a reply, lately. */
    "micros": number;
    /** Counts for logs, metrics and the admin interface. */
    "summary": {
      "zones": number;
      "records": number;
      /** Files that did not load, including those whose earlier version is still served. */
      "broken": number;
    };
    /** Totals since the server started. */
    "totals": {
      "udp": number;
      "tcp": number;
      "ignored": number;
      /** Replies over UDP dropped or cut short, because one network was asking too much. */
      "limited": number;
      "truncated": number;
      "reloads": number;
      "failed_reloads": number;
      /** Time spent on building replies. */
      "micros": number;
      "codes": Array<{
        "code": string;
        "count": number;
      }>;
    };
    /** How much work remembering saves. */
    "signatures": {
      /** Signatures that were there already, and those that had to be made. */
      "reused": number;
      "made": number;
      "held": number;
      "limit": number;
    };
    /** Queries in each of the last [[HISTORY_MINUTES]] whole minutes, the latest last. */
    "history": Array<number>;
    /** What is wrong, though it is connected. */
    "faults": Array<string>;
  }>;
};

export type ZonesPage = {
  /** What every page needs. */
  "shell": {
    "now_ms": number;
    /** How the server runs: `static` from zone files, `live` from a database, or `fleet` as the manager of others. */
    "mode": string;
    /** Whether there is something to see about keys and routers. */
    "has_access": boolean;
    /** Whether callers have to sign in. */
    "login": boolean;
    "user": string;
    /** Whether zones can be changed here, and this caller may. */
    "editable": boolean;
    /** Whether the zones come from a database. */
    "has_database": boolean;
    "zone_source": string;
    /** The nodes of the fleet, and those of them that serve the latest zones. */
    "nodes": number;
    "synced_nodes": number;
    /** What the database would not give, so that nothing on the page passes for all there is. */
    "faults": Array<string>;
  };
  /** Changes whenever something else on the page does. */
  "revision": string;
  "zones": Array<{
    "status": {
      /** Empty when the file has never loaded. */
      "origin": string;
      "file": string;
      /** `current`, `stale` (broken file, earlier version served) or `failed`. */
      "state": string;
      "serial": number;
      "records": number;
      "loaded_at_ms": number;
      "error": string | null;
    };
    /** The primary of a copy, else empty. */
    "copied_from": string;
    "signed": boolean;
  }>;
  "copies": Array<{
    "name": string;
    "primary": string;
    /** Empty without one. */
    "key": string;
    /** Of the last look at the primary, 0 if there was none since the server started. */
    "checked_at_ms": number;
    /** What is wrong, empty if nothing is. */
    "error": string;
  }>;
  /** The names of the keys a copy can be asked for with. */
  "keys": Array<string>;
  "aliases": Array<{
    "target": string;
    "addresses": Array<string>;
    /** When an address was last confirmed, 0 if never. */
    "good_at_ms": number;
    /** What went wrong the last time, empty if nothing did. */
    "error": string;
  }>;
  /** Signing keys whose zone is gone or did not load. */
  "orphans": Array<{
    "zone": string;
    /** The data of the `DS` record for the parent zone: key tag, algorithm, digest type and digest. */
    "ds": string;
    /** The data of the `DNSKEY` record, which some registrars want instead. */
    "dnskey": string;
    "created_at_ms": number;
    /** What is wrong with the key, empty if nothing is. */
    "error": string;
  }>;
  "changes": Array<{
    "id": number;
    "zone": string;
    "at_ms": number;
    "by": string;
    /** `created`, `changed` or `deleted`. */
    "kind": string;
    "serial": number;
    "added": number;
    "removed": number;
  }>;
};

export type ZonePage = {
  /** What every page needs. */
  "shell": {
    "now_ms": number;
    /** How the server runs: `static` from zone files, `live` from a database, or `fleet` as the manager of others. */
    "mode": string;
    /** Whether there is something to see about keys and routers. */
    "has_access": boolean;
    /** Whether callers have to sign in. */
    "login": boolean;
    "user": string;
    /** Whether zones can be changed here, and this caller may. */
    "editable": boolean;
    /** Whether the zones come from a database. */
    "has_database": boolean;
    "zone_source": string;
    /** The nodes of the fleet, and those of them that serve the latest zones. */
    "nodes": number;
    "synced_nodes": number;
    /** What the database would not give, so that nothing on the page passes for all there is. */
    "faults": Array<string>;
  };
  "origin": string;
  /** Whether the zone is here. If not, the rest is empty. */
  "found": boolean;
  /** Changes whenever something else on the page does. */
  "revision": string;
  "filter": string;
  "record_count": number;
  /** How many records the filter lets through. Only the first of them are in `records`. */
  "matching": number;
  "records": Array<{
    "name": string;
    "ttl": number;
    "record_type": string;
    "data": string;
  }>;
  /** The primary of a copy, else empty. */
  "copied_from": string;
  /** What the admin interface shows of a signed zone. */
  "signing": {
    "zone": string;
    /** The data of the `DS` record for the parent zone: key tag, algorithm, digest type and digest. */
    "ds": string;
    /** The data of the `DNSKEY` record, which some registrars want instead. */
    "dnskey": string;
    "created_at_ms": number;
    /** What is wrong with the key, empty if nothing is. */
    "error": string;
  } | null;
  "changes": Array<{
    "id": number;
    "zone": string;
    "at_ms": number;
    "by": string;
    /** `created`, `changed` or `deleted`. */
    "kind": string;
    "serial": number;
    "added": number;
    "removed": number;
  }>;
};

export type QueriesPage = {
  /** What every page needs. */
  "shell": {
    "now_ms": number;
    /** How the server runs: `static` from zone files, `live` from a database, or `fleet` as the manager of others. */
    "mode": string;
    /** Whether there is something to see about keys and routers. */
    "has_access": boolean;
    /** Whether callers have to sign in. */
    "login": boolean;
    "user": string;
    /** Whether zones can be changed here, and this caller may. */
    "editable": boolean;
    /** Whether the zones come from a database. */
    "has_database": boolean;
    "zone_source": string;
    /** The nodes of the fleet, and those of them that serve the latest zones. */
    "nodes": number;
    "synced_nodes": number;
    /** What the database would not give, so that nothing on the page passes for all there is. */
    "faults": Array<string>;
  };
  /** What was looked up, empty for nothing. */
  "name": string;
  "record_type": string;
  /** What a client asking this question would be told. */
  "answer": {
    "code": string;
    "authoritative": boolean;
    "answers": Array<{
      "name": string;
      "ttl": number;
      "record_type": string;
      "data": string;
    }>;
    "authority": Array<{
      "name": string;
      "ttl": number;
      "record_type": string;
      "data": string;
    }>;
    "additional": Array<{
      "name": string;
      "ttl": number;
      "record_type": string;
      "data": string;
    }>;
  } | null;
  /** Why there is no answer. */
  "error": string;
  "queries": Array<{
    "at_ms": number;
    /** `None` over TCP: `std.sys.Net` does not say who connected. */
    "client": string | null;
    "transport": string;
    /** Empty when the packet held no readable question. */
    "name": string;
    "record_type": string;
    "code": string;
    "truncated": boolean;
    "bytes": number;
    "micros": number;
    /** The node of the fleet that answered, empty for this server. */
    "node": string;
  }>;
  "codes": Array<{
    "code": string;
    "count": number;
  }>;
};

export type FleetPage = {
  /** What every page needs. */
  "shell": {
    "now_ms": number;
    /** How the server runs: `static` from zone files, `live` from a database, or `fleet` as the manager of others. */
    "mode": string;
    /** Whether there is something to see about keys and routers. */
    "has_access": boolean;
    /** Whether callers have to sign in. */
    "login": boolean;
    "user": string;
    /** Whether zones can be changed here, and this caller may. */
    "editable": boolean;
    /** Whether the zones come from a database. */
    "has_database": boolean;
    "zone_source": string;
    /** The nodes of the fleet, and those of them that serve the latest zones. */
    "nodes": number;
    "synced_nodes": number;
    /** What the database would not give, so that nothing on the page passes for all there is. */
    "faults": Array<string>;
  };
  /** Whether this server manages nodes. */
  "is_on": boolean;
  /** Where nodes connect. */
  "address": string;
  "started_at_ms": number;
  /** Goes up with every change of the zones since the server started. */
  "generation": number;
  "nodes": Array<{
    "name": string;
    /** `synced`, `syncing`, `offline`, or `waiting` if it has not joined since the manager started. */
    "state": string;
    "address": string;
    "version": string;
    "created_at_ms": number;
    /** Of its program, by the clock here. */
    "started_at_ms": number;
    "connected_at_ms": number;
    /** When it last said something, 0 if never. */
    "seen_at_ms": number;
    /** Of the zones it serves. */
    "generation": number;
    /** From the last change until the node served it, in milliseconds, or -1 if there was none while it was connected. */
    "delay_ms": number;
    "queries_per_second": number;
    /** On average, to build a reply, lately. */
    "micros": number;
    /** Counts for logs, metrics and the admin interface. */
    "summary": {
      "zones": number;
      "records": number;
      /** Files that did not load, including those whose earlier version is still served. */
      "broken": number;
    };
    /** Totals since the server started. */
    "totals": {
      "udp": number;
      "tcp": number;
      "ignored": number;
      /** Replies over UDP dropped or cut short, because one network was asking too much. */
      "limited": number;
      "truncated": number;
      "reloads": number;
      "failed_reloads": number;
      /** Time spent on building replies. */
      "micros": number;
      "codes": Array<{
        "code": string;
        "count": number;
      }>;
    };
    /** How much work remembering saves. */
    "signatures": {
      /** Signatures that were there already, and those that had to be made. */
      "reused": number;
      "made": number;
      "held": number;
      "limit": number;
    };
    /** Queries in each of the last [[HISTORY_MINUTES]] whole minutes, the latest last. */
    "history": Array<number>;
    /** What is wrong, though it is connected. */
    "faults": Array<string>;
  }>;
};

export type NewNode = {
  "name": string;
  /** For `--join-key-file` on the node. Not shown again. */
  "key": string;
};

export type AccessPage = {
  /** What every page needs. */
  "shell": {
    "now_ms": number;
    /** How the server runs: `static` from zone files, `live` from a database, or `fleet` as the manager of others. */
    "mode": string;
    /** Whether there is something to see about keys and routers. */
    "has_access": boolean;
    /** Whether callers have to sign in. */
    "login": boolean;
    "user": string;
    /** Whether zones can be changed here, and this caller may. */
    "editable": boolean;
    /** Whether the zones come from a database. */
    "has_database": boolean;
    "zone_source": string;
    /** The nodes of the fleet, and those of them that serve the latest zones. */
    "nodes": number;
    "synced_nodes": number;
    /** What the database would not give, so that nothing on the page passes for all there is. */
    "faults": Array<string>;
  };
  "keys": Array<{
    "name": string;
    "algorithm": string;
    "allowed": Array<string>;
    "transfers": Array<string>;
    /** One from the key file can only be changed there. */
    "is_from_file": boolean;
    /** 0 for one from the key file. */
    "created_at_ms": number;
    /** When it last signed an update, 0 if not since the server started. */
    "used_at_ms": number;
  }>;
  "hosts": Array<{
    "name": string;
    "created_at_ms": number;
    /** When the router last sent its address, 0 if not since the server started. */
    "seen_at_ms": number;
    /** What it sent. */
    "addresses": string;
  }>;
  /** Where routers send updates, empty if they cannot. */
  "dyndns_address": string;
};

export type ServerPage = {
  /** What every page needs. */
  "shell": {
    "now_ms": number;
    /** How the server runs: `static` from zone files, `live` from a database, or `fleet` as the manager of others. */
    "mode": string;
    /** Whether there is something to see about keys and routers. */
    "has_access": boolean;
    /** Whether callers have to sign in. */
    "login": boolean;
    "user": string;
    /** Whether zones can be changed here, and this caller may. */
    "editable": boolean;
    /** Whether the zones come from a database. */
    "has_database": boolean;
    "zone_source": string;
    /** The nodes of the fleet, and those of them that serve the latest zones. */
    "nodes": number;
    "synced_nodes": number;
    /** What the database would not give, so that nothing on the page passes for all there is. */
    "faults": Array<string>;
  };
  "started_at_ms": number;
  /** Empty if only the nodes of its fleet answer DNS. */
  "dns_address": string;
  "admin_address": string;
  "dyndns_address": string;
  "backups": {
    /** Empty when there are no backups. */
    "dir": string;
    "every_seconds": number;
    "keep": number;
    /** Names of the backups there are, newest first. */
    "copies": Array<string>;
    /** When the zones were last found to be backed up, 0 if not since the server started. */
    "checked_at_ms": number;
    /** Why the latest try failed. */
    "error": string | null;
    /** Zones that the latest backup does not have, because they did not load. The newest one that has them is kept until they do. */
    "missing": Array<string>;
    /** Whether the latest backup lacks the DNSSEC keys, because no one has signed in with a password yet. */
    "lacks_keys": boolean;
  };
};

export type ChangeDetail = {
  /** A stored change, without its records. */
  "change": {
    "id": number;
    "zone": string;
    "at_ms": number;
    "by": string;
    /** `created`, `changed` or `deleted`. */
    "kind": string;
    "serial": number;
    "added": number;
    "removed": number;
  };
  /** Always empty for a new zone. */
  "added": Array<{
    "name": string;
    "ttl": number;
    "record_type": string;
    "data": string;
  }>;
  "removed": Array<{
    "name": string;
    "ttl": number;
    "record_type": string;
    "data": string;
  }>;
};

export type EditSummary = {
  "added": number;
  "removed": number;
  /** The zone's serial afterwards, 0 if it was dropped. */
  "serial": number;
  "warnings": Array<string>;
  /** Reverse zones that changed with it. */
  "reverse": Array<{
    "zone": string;
    "added": number;
    "removed": number;
    "serial": number;
  }>;
};

export type NewKey = {
  "name": string;
  /** A key file for `nsupdate -k`. It has the secret, which is not shown again. */
  "key_file": string;
};

export type NewHost = {
  "name": string;
  /** Not shown again. */
  "password": string;
};
