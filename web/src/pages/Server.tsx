import { Show } from "solid-js";
import type { ServerPage } from "../props";
import { Facts, Section, Title, type Fact } from "../components/ui";
import { attempt, createBusy, post } from "../lib/api";
import { dateTime, duration } from "../lib/format";
import { useLive } from "../lib/live";
import { reloadServer } from "../lib/work";

const MODES: Record<string, string> = { static: "Static: zones come from files", live: "Live: zones are edited here", fleet: "Fleet: zones are edited here, and nodes serve them" };

export default function Server(props: ServerPage) {
  const { data, refresh } = useLive(props);
  const [busy, run] = createBusy();
  const setup = (): Fact[] => [
    { label: "Mode", value: MODES[data.shell.mode] ?? data.shell.mode },
    { label: "DNS", value: data.dns_address || "left to the nodes" },
    { label: "Admin", value: data.admin_address },
    ...(data.dyndns_address ? [{ label: "Routers", value: data.dyndns_address }] : []),
    { label: "Zones from", value: data.shell.zone_source },
    { label: "Login", value: data.shell.login ? "on" : "off: whoever reaches this page may use it", tone: data.shell.login ? "" : "warn" },
    { label: "Started", value: dateTime(data.started_at_ms) },
  ];
  const backups = (): Fact[] => {
    const b = data.backups;
    return [
      { label: "Directory", value: b.dir }, { label: "Every", value: duration(b.every_seconds * 1000) }, { label: "Copies", value: `${b.copies.length}, at most ${b.keep}` },
      { label: "Latest", value: b.copies[0] ?? "none yet" }, { label: "Last checked", value: b.checked_at_ms ? dateTime(b.checked_at_ms) : "not since the start" },
      ...(b.error ? [{ label: "Latest try failed", value: b.error, tone: "bad" }] : []),
      ...(b.missing.length ? [{ label: "Lacks, did not load", value: b.missing.join(", "), tone: "bad" }] : []),
      ...(b.lacks_keys ? [{ label: "DNSSEC keys", value: "not in the backup until you sign in with the password again", tone: "bad" }] : []),
    ];
  };
  return (
    <main>
      <Title text="Server" />
      <h1>Server</h1>
      <Section title="Setup" note={data.shell.has_database ? "Reload reads the database, the login file and the key file again." : "Reload reads the zone files, the login file and the key file again."}
        actions={<button type="button" disabled={busy()} onClick={() => run(async () => { await reloadServer(); await refresh(); })}>Reload</button>}>
        <Facts setup entries={setup()} />
        <p class="links"><a href="https://jsjohnst.github.io/bloodns/docs/">Documentation</a> <a href="/metrics">Prometheus metrics</a> <a href="/api/status">Status as JSON</a></p>
      </Section>
      <Show when={data.backups.dir}>
        <Section title="Backups" actions={<button type="button" disabled={busy()} onClick={() => run(async () => {
          await attempt(async () => `Backed up as ${(await post<{ name: string }>("/api/backup")).name}`, "Not backed up");
          await refresh();
        })}>Back up now</button>}>
          <Facts setup entries={backups()} />
        </Section>
      </Show>
    </main>
  );
}
