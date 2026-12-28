import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import type { FleetPage, NewNode } from "../props";
import type { Node } from "../lib/types";
import { Action, autofocus, Facts, Message, Secret, Section, Title, type Made } from "../components/ui";
import Spark from "../components/Spark";
import { attempt, createBusy, post } from "../lib/api";
import { count, dateTime, delay, duration, number, rate, STATES } from "../lib/format";
import { useLive } from "../lib/live";
import { ask, isSignedOut } from "../lib/session";

/** As often as the nodes report. */
const EVERY_MS = 1000;

export default function Fleet(props: FleetPage) {
  const { data, refresh } = useLive(props, EVERY_MS);
  const [isAdding, setAdding] = createSignal(false);
  const [made, setMade] = createSignal<Made | null>(null);
  // Whoever sits here after the session ended must not find a key.
  createEffect(isSignedOut, isOut => { if (isOut) setMade(null); });
  const busiest = createMemo(() => Math.max(1, ...data.nodes.flatMap(n => n.history)));
  const facts = () => {
    const here = data.nodes.filter(n => n.state === "synced" || n.state === "syncing");
    const delays = here.map(n => n.delay_ms).filter(ms => ms >= 0);
    const { synced_nodes: synced, nodes } = data.shell;
    return [
      { label: "Nodes in sync", value: `${synced} of ${nodes}`, tone: synced < nodes ? "warn" : "" },
      { label: "Queries a second", value: rate(here.reduce((sum, n) => sum + n.queries_per_second, 0)) },
      { label: "Last change on all nodes after", value: delays.length ? delay(Math.max(...delays)) : "no change yet" },
      { label: "Zones", value: number(Math.max(0, ...here.map(n => n.summary.zones))) },
    ];
  };
  const added = (node: NewNode) => {
    const port = data.address.split(":").pop();
    setMade({
      title: node.name,
      text: `${node.key}\n`,
      more: `bloodns --join ${location.hostname}:${port} --join-key-file ${node.name}.key`,
    });
    setAdding(false);
    void refresh();
  };
  const remove = async (node: Node) => {
    if (!(await ask({
      title: `Remove ${node.name}?`, yes: "Remove node", danger: true,
      text: "Its key stops working, and it gets no more changes. It goes on answering with the zones it has until they expire or you stop it, so take it out of the NS records first.",
    }))) return;
    await attempt(async () => { await post("/api/remove-node", { name: node.name }); return `Removed the node ${node.name}`; }, "Not removed");
    await refresh();
  };
  return (
    <main>
      <Title text="Fleet" />
      <h1>Fleet</h1>
      <Show when={data.is_on} fallback={<p class="note">This server works alone. Start it with --db and --fleet to have it manage other DNS servers.</p>}>
        <Section title="Nodes" note={`Nodes connect to ${data.address}, keep all zones in memory, and answer for them. Each change made here is sent to them right away.`}
          actions={<Show when={data.shell.editable}><button type="button" onClick={() => { setMade(null); setAdding(true); }}>Add node</button></Show>}>
          <Show when={isAdding()}><NodeForm onClose={() => setAdding(false)} onMade={added} /></Show>
          <Show when={made()}>{m => <Secret made={m()} note={`Save this as ${m().title}.key on the node. The key is shown only now.`} moreNote="Then start the node:" onClose={() => setMade(null)} />}</Show>
          <Show when={data.nodes.length} fallback={<p class="quiet">No nodes yet. Until there are some, this server is the only one that answers.</p>}>
            <Facts entries={facts()} />
            <div class="nodes"><For each={data.nodes}>{n => <NodePanel node={n} now={data.shell.now_ms} busiest={busiest()} editable={data.shell.editable} onRemove={() => void remove(n)} />}</For></div>
          </Show>
        </Section>
      </Show>
    </main>
  );
}

function NodePanel(props: { node: Node; now: number; busiest: number; editable: boolean; onRemove: () => void }) {
  const isHere = () => props.node.state === "synced" || props.node.state === "syncing";
  const signed = () => props.node.signatures.reused + props.node.signatures.made;
  const failures = () => props.node.totals.codes.find(c => c.code === "SERVFAIL")?.count ?? 0;
  const entries = () => {
    const n = props.node;
    return [
      ["Zones", `${number(n.summary.zones)}, ${count(n.summary.records, "record")}`],
      ["Last change served after", n.delay_ms < 0 ? "no change yet" : delay(n.delay_ms)],
      ["Reply built in", n.micros ? `${n.micros.toFixed(1)} µs` : "no queries now"],
      ...(signed() ? [["Signatures from memory", `${((100 * n.signatures.reused) / signed()).toFixed(1)}%`]] : []),
      ["Queries", number(n.totals.udp + n.totals.tcp)],
      ["Failures (SERVFAIL)", number(failures())],
      ["Rate limited", number(n.totals.limited)],
      ["Last report", n.seen_at_ms ? (isHere() ? `${duration(props.now - n.seen_at_ms)} ago` : dateTime(n.seen_at_ms)) : "never"],
      ["Running for", isHere() ? duration(props.now - n.started_at_ms) : "unknown"],
      ["Version", n.version],
      ["Address", n.address],
    ] as [string, string][];
  };
  return (
    <article class="node" aria-label={`Node ${props.node.name}`}>
      <div class="row">
        <h3>{props.node.name}</h3>
        <span class={["state", props.node.state]}>{STATES[props.node.state]}</span>
      </div>
      <For each={props.node.faults}>{f => <p class="bad">{f}</p>}</For>
      <Show when={props.node.seen_at_ms} fallback={<p class="quiet">{`Added ${dateTime(props.node.created_at_ms)}. It has not connected since this server started.`}</p>}>
        <p class="rate"><b>{isHere() ? rate(props.node.queries_per_second) : "0"}</b> queries a second</p>
        <Spark values={props.node.history} top={props.busiest} label={`Queries to ${props.node.name} in each minute of the last hour, at most ${Math.max(0, ...props.node.history)}`} />
        <dl><For each={entries()} keyed={e => e[0]}>{e => <div><dt>{e()[0]}</dt><dd>{e()[1]}</dd></div>}</For></dl>
      </Show>
      <Show when={props.editable}><p class="end"><Action danger label={`Remove node ${props.node.name}`} onClick={() => props.onRemove()}>Remove</Action></p></Show>
    </article>
  );
}

function NodeForm(props: { onClose: () => void; onMade: (made: NewNode) => void }) {
  const [message, setMessage] = createSignal("");
  const [busy, run] = createBusy();
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget as HTMLFormElement).get("name")).trim();
    void run(async () => {
      try { props.onMade(await post<NewNode>("/api/new-node", { name })); } catch (e) { setMessage(`Not added: ${(e as Error).message}`); }
    });
  };
  return (
    <section class="editor" aria-label="Add a node">
      <form onSubmit={submit}>
        <label class="data">Name of the node<input name="name" required autocomplete="off" spellcheck={false} placeholder="ns1" ref={autofocus()} /></label>
        <button class="main" disabled={busy()}>Make key</button>
        <button type="button" onClick={() => props.onClose()}>Cancel</button>
      </form>
      <Message text={message()} />
    </section>
  );
}
