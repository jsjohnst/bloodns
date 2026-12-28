import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import { navigate } from "blood-solidjs";
import type { ChangeDetail, EditSummary } from "../props";
import type { Change } from "../lib/types";
import { attempt, createBusy, get, post } from "../lib/api";
import { count, dateTime, number, outcome } from "../lib/format";
import { ask, notify, setNotice } from "../lib/session";
import { Action, Section, Table } from "./ui";

const PER_PAGE = 50;

function describe(c: Change): string {
  if (c.kind === "created") return `created with ${count(c.added, "record")}`;
  if (c.kind === "deleted") return `deleted with ${count(c.removed, "record")}`;
  return `${number(c.added)} in, ${number(c.removed)} out`;
}

function describeUndo(c: Change, plan: EditSummary): string {
  if (c.kind === "created") return `This deletes the zone ${c.zone} and its ${count(plan.removed, "record")}.`;
  if (c.kind === "deleted") return `This brings back the zone ${c.zone} with ${count(plan.added, "record")}.`;
  return `This puts ${count(plan.added, "record")} into ${c.zone} and takes ${number(plan.removed)} out. Later changes stay.`;
}

/** The history: of `origin`, or of every zone. `latest` holds the newest changes. */
export default function Changes(props: { latest: Change[]; origin?: string; editable: boolean; refresh: () => Promise<void> }) {
  const [older, setOlder] = createSignal<Change[]>([]);
  const [isAll, setAll] = createSignal(false);
  const [opened, setOpened] = createSignal<{ id: number; text: string } | null>(null);
  const [busy, run] = createBusy();
  createEffect(() => props.origin, () => { setOlder([]); setAll(false); setOpened(null); }, { defer: true });
  const all = createMemo(() => {
    const byId = new Map([...older(), ...props.latest].map(c => [c.id, c]));
    return [...byId.values()].sort((a, b) => b.id - a.id);
  });
  const hasMore = () => !isAll() && props.latest.length === PER_PAGE;

  const showOlder = () => run(async () => {
    const shown = all();
    const query = new URLSearchParams({ before: String(shown[shown.length - 1]!.id) });
    if (props.origin) query.set("origin", props.origin);
    try {
      const found = await get<Change[]>(`/api/changes?${query}`);
      setOlder([...shown, ...found]);
      setAll(found.length < PER_PAGE);
    } catch (e) { notify(`Cannot show the changes: ${(e as Error).message}`, "bad"); }
  });
  const toggle = async (c: Change) => {
    if (opened()?.id === c.id) { setOpened(null); return; }
    try {
      const d = await get<ChangeDetail>(`/api/change?id=${c.id}`);
      const lines = [...d.removed.map(r => `\u2212 ${r.name} ${r.ttl} ${r.record_type} ${r.data}`), ...d.added.map(r => `+ ${r.name} ${r.ttl} ${r.record_type} ${r.data}`)];
      const hidden = c.added + c.removed - lines.length;
      if (hidden > 0) lines.push(`and ${number(hidden)} more`);
      setOpened({ id: c.id, text: lines.join("\n") });
    } catch (e) { notify(`Cannot show the change: ${(e as Error).message}`, "bad"); }
  };
  const undo = (c: Change) => run(async () => {
    let plan: EditSummary;
    try { plan = await post<EditSummary>("/api/undo", { id: c.id, dry_run: true }); }
    catch (e) { notify(`Not undone: ${(e as Error).message}`, "bad"); return; }
    if (!(await ask({ title: "Undo this change?", text: describeUndo(c, plan), yes: "Undo", danger: c.kind === "created" }))) return;
    const isDone = await attempt(async () => outcome(await post<EditSummary>("/api/undo", { id: c.id, dry_run: false }), "Undone:"), "Not undone");
    if (isDone && c.kind === "created" && props.origin) {
      // The zone of this page is gone.
      setNotice(n => n && { ...n, keep: true });
      await navigate("/zones", { replace: true });
      return;
    }
    await props.refresh();
  });
  return (
    <Section title={props.origin ? `Changes to ${props.origin}` : "Changes"}>
      <Table label="Changes" tall isEmpty={!all().length} empty="No changes yet"
        columns={[{ title: "Time" }, ...(props.origin ? [] : [{ title: "Zone" }]), { title: "By" }, { title: "Change" }, { title: "Serial", right: true }, { title: "" }]}>
        <For each={all()} keyed={c => c.id}>
          {c => (
            <>
              <tr>
                <td class="when">{dateTime(c().at_ms)}</td><Show when={!props.origin}><td>{c().zone}</td></Show><td>{c().by}</td><td>{describe(c())}</td><td class="n">{c().serial}</td>
                <td class="actions">
                  <Show when={c().kind !== "created"}><Action label={`${opened()?.id === c().id ? "Hide" : "Show"} change ${c().id} to ${c().zone}`} onClick={() => toggle(c())}>{opened()?.id === c().id ? "Hide" : "Show"}</Action></Show>
                  <Show when={props.editable}><Action label={`Undo change ${c().id} to ${c().zone}`} onClick={() => undo(c())}>Undo</Action></Show>
                </td>
              </tr>
              <Show when={opened()?.id === c().id}><tr class="opened"><td colspan={props.origin ? 5 : 6}><pre class="diff">{opened()?.text}</pre></td></tr></Show>
            </>
          )}
        </For>
      </Table>
      <Show when={hasMore()}><p><button type="button" disabled={busy()} onClick={showOlder}>Show older</button></p></Show>
    </Section>
  );
}
