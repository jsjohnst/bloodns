import { createEffect, createMemo, createSignal, For, onCleanup, Show } from "solid-js";
import { Link, navigate } from "blood-solidjs";
import type { EditSummary, ZonePage } from "../props";
import type { ZoneRecord } from "../lib/types";
import Changes from "../components/Changes";
import ImportForm from "../components/ImportForm";
import { Action, autofocus, Message, Table, Title } from "../components/ui";
import { attempt, createBusy, post } from "../lib/api";
import { count, dateTime, HINTS, number, report, TYPES, zoneLink } from "../lib/format";
import { useLive } from "../lib/live";
import { ask, notify } from "../lib/session";
import { stopSigning } from "../lib/work";

const FILTER_WAIT_MS = 200;

export default function Zone(props: ZonePage) {
  const { data, refresh, look } = useLive(props);
  /** The record being changed, `null` for a new one, or nothing when the form is closed. */
  const [editing, setEditing] = createSignal<ZoneRecord | null | undefined>(undefined);
  const [isImporting, setImporting] = createSignal(false);
  const [busy, run] = createBusy();
  createEffect(() => data.origin, () => { clearTimeout(waiting); setEditing(undefined); setImporting(false); }, { defer: true });
  onCleanup(() => clearTimeout(waiting));
  /** A copied zone changes only at its primary. */
  const canEdit = createMemo(() => data.found && data.shell.editable && !data.copied_from);

  let waiting: ReturnType<typeof setTimeout> | undefined;
  const filter = (text: string) => {
    clearTimeout(waiting);
    const url = zoneLink(data.origin) + (text ? `&${new URLSearchParams({ filter: text })}` : "");
    waiting = setTimeout(() => void look(url), FILTER_WAIT_MS);
  };
  const remove = async (r: ZoneRecord) => {
    const origin = data.origin;
    if (!(await ask({ title: "Delete this record?", text: `${r.name} ${r.record_type} ${r.data}`, yes: "Delete record", danger: true }))) return;
    await attempt(async () => report(await post<EditSummary>("/api/records", { origin, remove: [r], add: [], dry_run: false }), "Deleted:"), "Not deleted");
    await refresh();
  };
  const deleteZone = () => run(async () => {
    const origin = data.origin;
    if (!(await ask({ title: `Delete the zone ${origin}?`, text: `It has ${count(data.record_count, "record")}. You can bring it back under Changes, on the Zones page.`, yes: "Delete zone", danger: true }))) return;
    try { await post("/api/delete-zone", { origin }); } catch (e) { notify(`Not deleted: ${(e as Error).message}`, "bad"); return; }
    notify(`Deleted the zone ${origin}`, "good", true);
    await navigate("/zones", { replace: true });
  });
  const sign = () => run(async () => {
    const name = data.origin;
    await attempt(async () => { await post("/api/sign-zone", { name }); return `${name} is signed. Now give its DS record, on this page, to the registrar.`; }, "Not signed");
    await refresh();
  });
  return (
    <main>
      <Title text={data.origin} />
      <p class="crumb"><Link href="/zones">All zones</Link></p>
      <h1>{data.origin}</h1>
      <Show when={data.found} fallback={<p>This zone is not loaded: nobody made it, someone deleted it, or it has a mistake. The Zones page says which zones there are.</p>}>
        <div class="row">
          <Show when={canEdit()}>
            <button type="button" class="main" onClick={() => setEditing(null)}>Add record</button>
            <button type="button" onClick={() => setImporting(true)}>Import records</button>
          </Show>
          <a class="button" href={`/api/export?origin=${encodeURIComponent(data.origin)}`} download={`${data.origin}zone`}>Export</a>
          <Show when={canEdit()}><button type="button" class="danger" disabled={busy()} onClick={deleteZone}>Delete zone</button></Show>
          <span class="grow" />
          <input type="search" aria-label="Filter records" placeholder="Filter records" autocomplete="off" spellcheck={false} defaultValue={data.filter} onInput={e => filter(e.currentTarget.value)} />
        </div>
        <Show when={data.copied_from}><p class="note">This is a copy from {data.copied_from}. Change its records there.</p></Show>
        <Show when={isImporting()}><ImportForm origin={data.origin} zones={[data.origin]} refresh={refresh} onClose={() => setImporting(false)} /></Show>
        <Show when={canEdit() && editing() !== undefined}>
          <RecordForm origin={data.origin} record={editing() ?? null} refresh={refresh} onClose={() => setEditing(undefined)} />
        </Show>
        <section aria-label="Records">
          <Table label="Records" tall isEmpty={!data.records.length} empty={data.filter ? "No record matches the filter" : "No records"}
            columns={[{ title: "Name" }, { title: "TTL", right: true }, { title: "Type" }, { title: "Data" }, { title: "" }]}>
            <For each={data.records}>
              {r => (
                <tr>
                  <td>{r.name}</td><td class="n">{r.ttl}</td><td>{r.record_type}</td><td class="long">{r.data}</td>
                  <td class="actions">
                    <Show when={canEdit()}>
                      <Action label={`Edit ${r.name} ${r.record_type} ${r.data}`} onClick={() => setEditing({ ...r })}>Edit</Action>
                      <Show when={r.record_type !== "SOA"}><Action danger label={`Delete ${r.name} ${r.record_type} ${r.data}`} onClick={() => void remove({ ...r })}>Delete</Action></Show>
                    </Show>
                  </td>
                </tr>
              )}
            </For>
          </Table>
          <p class="quiet">
            {data.records.length < data.matching ? `Showing ${number(data.records.length)} of ${number(data.matching)}. Filter to see others.`
              : data.filter ? `${number(data.matching)} of ${count(data.record_count, "record")}` : count(data.record_count, "record")}
          </p>
        </section>
        <Show when={data.signing || canEdit()}>
          <section id="signing">
            <div class="row"><h2>DNSSEC</h2><span class="grow" />
              <Show when={data.shell.editable}>
                <Show when={data.signing} fallback={<button type="button" disabled={busy() || !!data.shell.faults.length} onClick={sign}>Sign this zone</button>}>
                  <button type="button" class="danger" disabled={busy()} onClick={() => run(async () => { await stopSigning(data.origin); await refresh(); })}>Stop signing</button>
                </Show>
              </Show>
            </div>
            <Show when={data.signing} fallback={<p class="note">Not signed. With DNSSEC, resolvers can check that answers come from you. Signing changes nothing for them until you give the DS record, which appears here, to the registrar of the domain.</p>}>
              {key => (
                <>
                  <p class="note">Signed since {dateTime(key().created_at_ms)}. For resolvers to check the signatures, give the DS record to the registrar of the domain. Some ask for the DNSKEY record instead.</p>
                  <pre class={["diff", "editor", { bad: !!key().error }]}>{key().error || `${key().zone} DS ${key().ds}\n\n${key().zone} DNSKEY ${key().dnskey}`}</pre>
                </>
              )}
            </Show>
          </section>
        </Show>
        <Show when={data.shell.has_database}><Changes latest={data.changes} origin={data.origin} editable={data.shell.editable} refresh={refresh} /></Show>
      </Show>
    </main>
  );
}

function RecordForm(props: { origin: string; record: ZoneRecord | null; refresh: () => Promise<void>; onClose: () => void }) {
  return <Show when={{ record: props.record }} keyed>{shown => <RecordFields {...props} record={shown.record} />}</Show>;
}

/** The form for one record. Another record gets a form of its own, so that nothing of the last one stays. */
function RecordFields(props: { origin: string; record: ZoneRecord | null; refresh: () => Promise<void>; onClose: () => void }) {
  const [type, setType] = createSignal(() => props.record?.record_type ?? "A");
  const [message, setMessage] = createSignal("");
  const [busy, run] = createBusy();
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget as HTMLFormElement);
    const record = { name: String(values.get("name")).trim(), ttl: Number(values.get("ttl")), record_type: String(values.get("record_type")).trim(), data: String(values.get("data")) };
    void run(async () => {
      try {
        const s = await post<EditSummary>("/api/records", { origin: props.origin, remove: props.record ? [props.record] : [], add: [record], dry_run: false });
        notify(...report(s, "Saved:"));
      } catch (e) { setMessage(`Not saved: ${(e as Error).message}`); return; }
      // Before the form goes, so that the focus finds a row that stays.
      await props.refresh();
      props.onClose();
    });
  };
  return (
    <section class="editor" aria-label={props.record ? "Change a record" : "Add a record"}>
      <form onSubmit={submit}>
        <label class="name">Name<input name="name" required autocomplete="off" spellcheck={false} defaultValue={props.record?.name ?? ""} placeholder="www, or @ for the zone itself" ref={autofocus()} /></label>
        <label class="type">Type<input name="record_type" list="types" required autocomplete="off" spellcheck={false} value={type()} onInput={e => setType(e.currentTarget.value)} /></label>
        <label class="ttl">TTL, seconds<input name="ttl" type="number" min="0" max="2147483647" required defaultValue={String(props.record?.ttl ?? 3600)} /></label>
        <label class="data">Data<input name="data" autocomplete="off" spellcheck={false} defaultValue={props.record?.data ?? ""} placeholder={HINTS[type().toUpperCase()] ?? ""} /></label>
        <button class="main" disabled={busy()}>Save</button>
        <button type="button" onClick={() => props.onClose()}>Cancel</button>
      </form>
      <datalist id="types"><For each={TYPES}>{t => <option value={t} />}</For></datalist>
      <Message text={message()} />
    </section>
  );
}
