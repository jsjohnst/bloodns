import type { OverviewPage } from "../props";
import TrafficCharts from "../components/TrafficCharts";
import { For, Show } from "solid-js";
import { Link } from "blood-solidjs";
import { Facts, Problems, Section, Table, Title } from "../components/ui";
import { delay, duration, number, rate, STATES } from "../lib/format";
import { useLive } from "../lib/live";

export default function Overview(props: OverviewPage) {
  const { data, look } = useLive(props);
  const facts = () => {
    const t = data.totals;
    return [
      { label: "Queries", value: number(t.udp + t.tcp) },
      { label: "UDP", value: number(t.udp) },
      { label: "TCP", value: number(t.tcp) },
      { label: "Truncated", value: number(t.truncated) },
      { label: "Ignored packets", value: number(t.ignored) },
      { label: "Rate limited", value: number(t.limited), tone: t.limited ? "warn" : "" },
      { label: "Zones", value: number(data.summary.zones) },
      { label: "Records", value: number(data.summary.records) },
      { label: "Zones not loaded", value: number(data.summary.broken), tone: data.summary.broken ? "bad" : "" },
      { label: "Reloads", value: t.failed_reloads ? `${number(t.reloads)}, ${number(t.failed_reloads)} failed` : number(t.reloads) },
      { label: "Uptime", value: duration(data.shell.now_ms - data.started_at_ms) },
    ];
  };
  return (
    <main>
      <Title text="Overview" />
      <h1>Overview</h1>
      <Problems problems={data.problems} />
      <section aria-label="Totals"><Facts entries={facts()} /></section>
      <Show when={data.nodes.length}>
        <Section title="Nodes" actions={<Link href="/fleet">More about the nodes</Link>}>
          <Table label="Nodes" isEmpty={false} empty="" columns={[{ title: "Node" }, { title: "State" }, { title: "Queries a second", right: true }, { title: "Last change served after", right: true }, { title: "Zones", right: true }, { title: "Running for", right: true }]}>
            <For each={data.nodes}>
              {n => {
                const isHere = () => n.state === "synced" || n.state === "syncing";
                return (
                  <tr>
                    <td>{n.name}</td><td><span class={["state", n.state]}>{STATES[n.state]}</span></td>
                    <td class="n">{isHere() ? rate(n.queries_per_second) : ""}</td><td class="n">{n.delay_ms < 0 ? "" : delay(n.delay_ms)}</td>
                    <td class="n">{number(n.summary.zones)}</td><td class="n">{isHere() ? duration(data.shell.now_ms - n.started_at_ms) : ""}</td>
                  </tr>
                );
              }}
            </For>
          </Table>
        </Section>
      </Show>
      <TrafficCharts traffic={data.traffic} minutes={data.minutes} onRange={minutes => void look(minutes === 60 ? "/" : `/?minutes=${minutes}`)} />
    </main>
  );
}
