import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import type { QueriesPage } from "../props";
import type { Query } from "../lib/types";
import { Facts, Message, Section, Table, Title } from "../components/ui";
import { codeClass, number, time, TYPES } from "../lib/format";
import { useLive } from "../lib/live";

export default function Queries(props: QueriesPage) {
  const { data, look } = useLive(props);
  const [isPaused, setPaused] = createSignal(false);
  const [filter, setFilter] = createSignal("");
  const [held, setHeld] = createSignal<Query[]>([]);
  const shown = createMemo(() => {
    const want = filter().toLowerCase();
    const all = isPaused() ? held() : data.queries;
    return want ? all.filter(q => [q.name, q.record_type, q.code, q.client ?? "", q.transport, q.node].join(" ").toLowerCase().includes(want)) : all;
  });
  const hasNodes = () => data.shell.mode === "fleet";
  const pause = (on: boolean) => { setHeld(JSON.parse(JSON.stringify(data.queries))); setPaused(on); };
  const lookUp = (event: SubmitEvent) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget as HTMLFormElement);
    void look(`/queries?${new URLSearchParams({ name: String(values.get("name")).trim(), record_type: String(values.get("record_type")) })}`);
  };
  let form!: HTMLFormElement;
  // The address can ask for a lookup.
  createEffect(() => [data.name, data.record_type] as const, ([name, type]) => {
    (form.elements.namedItem("name") as HTMLInputElement).value = name;
    (form.elements.namedItem("record_type") as HTMLSelectElement).value = type;
  });
  const answered = () => (["answers", "authority", "additional"] as const).flatMap(section => (data.answer?.[section] ?? []).map(r => ({ section, r })));
  return (
    <main>
      <Title text="Queries" />
      <h1>Queries</h1>
      <Section title="Look up a name">
        <form class="line" ref={el => (form = el)} onSubmit={lookUp}>
          <input name="name" aria-label="Name" placeholder="www.example.com" required autocomplete="off" spellcheck={false} />
          <select name="record_type" aria-label="Record type"><For each={[...TYPES, "ANY"]}>{t => <option value={t}>{t}</option>}</For></select>
          <button>Look up</button>
        </form>
        <Message text={data.error} />
        <Show when={data.answer}>
          {answer => (
            <>
              <p role="status" class={codeClass(answer().code)}>{answer().code}{answer().authoritative ? ", authoritative" : ""}</p>
              <Table label="Records in the reply" isEmpty={!answered().length} empty="The reply holds no records" columns={[{ title: "Section" }, { title: "Name" }, { title: "TTL", right: true }, { title: "Type" }, { title: "Data" }]}>
                <For each={answered()}>{({ section, r }) => <tr><td>{section}</td><td>{r.name}</td><td class="n">{r.ttl}</td><td>{r.record_type}</td><td class="long">{r.data}</td></tr>}</For>
              </Table>
            </>
          )}
        </Show>
      </Section>
      <Section title="Recent queries" actions={<>
        <label class="quiet"><input type="checkbox" checked={isPaused()} onChange={e => pause(e.currentTarget.checked)} /> Pause</label>
        <input type="search" aria-label="Filter queries" placeholder="Filter queries" autocomplete="off" spellcheck={false} value={filter()} onInput={e => setFilter(e.currentTarget.value)} />
      </>}>
        <Table label="Recent queries" tall isEmpty={!shown().length} empty={filter() ? "No recent query matches the filter" : "No queries yet"}
          columns={[{ title: "Time" }, ...(hasNodes() ? [{ title: "Node" }] : []), { title: "Client" }, { title: "Via" }, { title: "Name" }, { title: "Type" }, { title: "Reply" }, { title: "Bytes", right: true }, { title: "µs", right: true }]}>
          <For each={shown()} keyed={false}>
            {q => (
              <tr>
                <td>{time(q().at_ms)}</td><Show when={hasNodes()}><td class={{ quiet: !q().node }}>{q().node || "this server"}</td></Show><td class={{ quiet: !q().client }}>{q().client || "unknown"}</td><td>{q().transport}</td><td class={{ quiet: !q().name }}>{q().name || "unreadable"}</td>
                <td>{q().record_type}</td><td class={codeClass(q().code)}>{q().truncated ? `${q().code}, truncated` : q().code}</td><td class="n">{number(q().bytes)}</td><td class="n">{number(q().micros)}</td>
              </tr>
            )}
          </For>
        </Table>
      </Section>
      <Section title="Replies by code"><Show when={data.codes.length} fallback={<p class="quiet">No replies yet</p>}><Facts entries={data.codes.map(c => ({ label: c.code, value: number(c.count) }))} /></Show></Section>
    </main>
  );
}
