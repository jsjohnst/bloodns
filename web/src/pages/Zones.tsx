import { createSignal, For, Show } from "solid-js";
import { Link, navigate } from "blood-solidjs";
import type { ZonesPage } from "../props";
import type { Copy, ZoneRow } from "../lib/types";
import Changes from "../components/Changes";
import ImportForm from "../components/ImportForm";
import { Action, autofocus, Message, Section, Table, Title } from "../components/ui";
import { attempt, createBusy, post } from "../lib/api";
import { dateTime, number, splitNames, time, zoneLink } from "../lib/format";
import { useLive } from "../lib/live";
import { reloadServer, stopSigning } from "../lib/work";
import { ask, notify } from "../lib/session";

type Panel = "zone" | "copy" | "import" | null;
const STATES: Record<string, [string, string]> = { current: ["good", "loaded"], stale: ["warn", "older version"], failed: ["bad", "not loaded"] };
const BROKEN = "database: ";

export default function Zones(props: ZonesPage) {
  const { data, refresh } = useLive(props);
  const [panel, setPanel] = createSignal<Panel>(null);
  const [busy, run] = createBusy();
  const names = () => data.zones.map(z => z.status.origin).filter(Boolean);
  const note = () => (data.shell.has_database ? "" : `These zones come from the files in ${data.shell.zone_source}. Edit the files, then reload.`);
  const kept = (z: ZoneRow) => (z.copied_from ? `copy of ${z.copied_from}` : data.shell.has_database ? "database" : z.status.file) + (z.signed ? ", signed" : "");
  const deleteBroken = async (origin: string) => {
    if (!(await ask({ title: `Delete the zone ${origin}?`, text: "It did not load, and it cannot be brought back. To keep it, mend its rows in the database instead.", yes: "Delete zone", danger: true }))) return;
    await attempt(async () => { await post("/api/delete-zone", { origin }); return `Deleted the zone ${origin}`; }, "Not deleted");
    await refresh();
  };
  const checkCopy = async (copy: Copy) => {
    await attempt(async () => { await post("/api/check-copied-zone", { name: copy.name }); return `Checking ${copy.name}`; }, "Not done");
    await refresh();
  };
  const stopCopy = async (copy: Copy) => {
    if (!(await ask({ title: `Stop copying ${copy.name}?`, text: "The records here stay, and you can edit them from then on.", yes: "Stop copying" }))) return;
    await attempt(async () => { await post("/api/remove-copied-zone", { name: copy.name }); return `Stopped copying ${copy.name}`; }, "Not done");
    await refresh();
  };
  return (
    <main>
      <Title text="Zones" />
      <h1>Zones</h1>
      <div class="row">
        <Show when={data.shell.editable} fallback={<Show when={!data.shell.has_database}><button type="button" disabled={busy()} onClick={() => run(async () => { await reloadServer(); await refresh(); })}>Reload zone files</button></Show>}>
          <button type="button" class="main" onClick={() => setPanel("zone")}>New zone</button>
          <button type="button" onClick={() => setPanel("import")}>Import records</button>
          <button type="button" onClick={() => setPanel("copy")}>Copy a zone</button>
        </Show>
      </div>
      <Show when={note()}><p class="note">{note()}</p></Show>
      <Show when={panel() === "zone"}><NewZone onClose={() => setPanel(null)} /></Show>
      <Show when={panel() === "copy"}><NewCopy keys={data.keys} refresh={refresh} onClose={() => setPanel(null)} /></Show>
      <Show when={panel() === "import"}><ImportForm zones={names()} refresh={refresh} onClose={() => setPanel(null)} /></Show>
      <section>
        <Table label="Zones" isEmpty={!data.zones.length} empty={data.shell.has_database ? "No zones yet. Make one with New zone, or import a zone file." : `There are no .zone files in ${data.shell.zone_source}`}
          columns={[{ title: "Zone" }, { title: "State" }, { title: "Records", right: true }, { title: "Serial", right: true }, { title: "Kept in" }, { title: "Loaded" }]}>
          <For each={data.zones}>
            {z => (
              <tr>
                <td>
                  <Show when={z.status.origin} fallback={
                    <Show when={data.shell.editable && z.status.file.startsWith(BROKEN)} fallback={z.status.file}>
                      {z.status.file.slice(BROKEN.length)} <Action danger label={`Delete the broken zone ${z.status.file.slice(BROKEN.length)}`} onClick={() => void deleteBroken(z.status.file.slice(BROKEN.length))}>Delete</Action>
                    </Show>
                  }><Link href={zoneLink(z.status.origin)}>{z.status.origin}</Link></Show>
                </td>
                <td><span class={STATES[z.status.state]?.[0] ?? ""}>{STATES[z.status.state]?.[1] ?? z.status.state}{z.status.error ? `: ${z.status.error}` : ""}</span></td>
                <td class="n">{number(z.status.records)}</td>
                <td class="n">{z.status.origin ? z.status.serial : ""}</td>
                <td>{kept(z)}</td>
                <td>{time(z.status.loaded_at_ms)}</td>
              </tr>
            )}
          </For>
        </Table>
      </section>
      <Show when={data.copies.length}>
        <Section title="Copied zones">
          <Table label="Copied zones" isEmpty={false} empty="" columns={[{ title: "Zone" }, { title: "Primary" }, { title: "Key" }, { title: "Last check" }, { title: "State" }, { title: "" }]}>
            <For each={data.copies}>
              {c => (
                <tr>
                  <td>{c.name}</td><td>{c.primary}</td><td>{c.key || "none"}</td><td>{c.checked_at_ms ? dateTime(c.checked_at_ms) : ""}</td>
                  <td><span class={c.error ? "bad" : c.checked_at_ms ? "good" : ""}>{c.error || (c.checked_at_ms ? "up to date" : "waiting")}</span></td>
                  <td class="actions"><Show when={data.shell.editable}>
                    <Action label={`Check the primary of ${c.name}`} onClick={() => void checkCopy(c)}>Check now</Action>
                    <Action label={`Stop copying ${c.name}`} onClick={() => void stopCopy(c)}>Stop copying</Action>
                  </Show></td>
                </tr>
              )}
            </For>
          </Table>
        </Section>
      </Show>
      <Show when={data.aliases.length}>
        <Section title="ALIAS targets">
          <Table label="ALIAS targets" isEmpty={false} empty="" columns={[{ title: "Target" }, { title: "Addresses" }, { title: "Confirmed" }, { title: "State" }]}>
            <For each={data.aliases}>
              {a => (
                <tr>
                  <td>{a.target}</td><td>{a.addresses.join(", ") || (a.good_at_ms ? "none" : "")}</td><td>{a.good_at_ms ? dateTime(a.good_at_ms) : "never"}</td>
                  <td><span class={a.error ? "bad" : a.good_at_ms ? "good" : ""}>{a.error || (a.good_at_ms ? "ok" : "waiting")}</span></td>
                </tr>
              )}
            </For>
          </Table>
        </Section>
      </Show>
      <Show when={data.orphans.length}>
        <Section title="Signing keys without a zone" note="These zones were signed with DNSSEC and are not loaded now. Each key is kept, and signs its zone again if that comes back.">
          <Table label="Signing keys without a zone" isEmpty={false} empty="" columns={[{ title: "Zone" }, { title: "Signed since" }, { title: "DS record" }, { title: "" }]}>
            <For each={data.orphans}>
              {k => (
                <tr>
                  <td>{k.zone}</td><td>{dateTime(k.created_at_ms)}</td><td class={k.error ? "bad" : ""}>{k.error || k.ds}</td>
                  <td class="actions"><Show when={data.shell.editable}><Action danger label={`Forget the key of ${k.zone}`} onClick={() => void stopSigning(k.zone).then(refresh)}>Forget</Action></Show></td>
                </tr>
              )}
            </For>
          </Table>
        </Section>
      </Show>
      <Show when={data.shell.has_database}><Changes latest={data.changes} editable={data.shell.editable} refresh={refresh} /></Show>
    </main>
  );
}

function NewZone(props: { onClose: () => void }) {
  const [message, setMessage] = createSignal("");
  const [busy, run] = createBusy();
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget as HTMLFormElement);
    const text = (name: string) => String(values.get(name)).trim();
    const origin = text("origin").replace(/\.*$/, ".");
    void run(async () => {
      try { await post("/api/new-zone", { origin, name_server: text("name_server"), addresses: splitNames(text("addresses")) }); }
      catch (e) { setMessage(`Not made: ${(e as Error).message}`); return; }
      notify(`Made the zone ${origin} Now add its records.`, "good", true);
      await navigate(zoneLink(origin));
    });
  };
  return (
    <section class="editor" aria-label="New zone" id="new-zone">
      <form onSubmit={submit}>
        <label class="data">Zone<input name="origin" required autocomplete="off" spellcheck={false} placeholder="example.com" ref={autofocus()} /></label>
        <label class="data">Name of this name server<input name="name_server" required autocomplete="off" spellcheck={false} defaultValue="ns1" /></label>
        <label class="data">Its public addresses<input name="addresses" autocomplete="off" spellcheck={false} placeholder="192.0.2.1 2001:db8::1" /></label>
        <button class="main" disabled={busy()}>Make zone</button>
        <button type="button" onClick={() => props.onClose()}>Cancel</button>
      </form>
      <p class="quiet">One word, such as ns1, is a name in the new zone. For a server in another zone, give its full name, such as ns1.example.net, and leave the addresses empty.</p>
      <Message text={message()} />
    </section>
  );
}

function NewCopy(props: { keys: string[]; refresh: () => Promise<void>; onClose: () => void }) {
  const [message, setMessage] = createSignal("");
  const [busy, run] = createBusy();
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget as HTMLFormElement);
    const text = (name: string) => String(values.get(name)).trim();
    void run(async () => {
      try { await post("/api/new-copied-zone", { name: text("name"), primary: text("primary"), key: text("key") }); }
      catch (e) { setMessage(`Not copied: ${(e as Error).message}`); return; }
      notify(`Copying ${text("name")} from ${text("primary")}`, "good");
      props.onClose();
      await props.refresh();
    });
  };
  return (
    <section class="editor" aria-label="Copy a zone">
      <form onSubmit={submit}>
        <label class="data">Zone<input name="name" required autocomplete="off" spellcheck={false} placeholder="example.net" ref={autofocus()} /></label>
        <label class="data">Address of its primary server<input name="primary" required autocomplete="off" spellcheck={false} placeholder="192.0.2.1" /></label>
        <label>Key<select name="key"><option value="">none</option><For each={props.keys}>{k => <option value={k}>{k}</option>}</For></select></label>
        <button class="main" disabled={busy()}>Copy</button>
        <button type="button" onClick={() => props.onClose()}>Cancel</button>
      </form>
      <p class="quiet">If the primary wants a key, add it first under <Link href="/access">Access</Link>, with the secret from there.</p>
      <Message text={message()} />
    </section>
  );
}
