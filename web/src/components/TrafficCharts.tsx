import { createMemo, For, Show } from "solid-js";
import type { Traffic } from "../lib/types";
import { number } from "../lib/format";
import Chart, { clock, MEASURES } from "./Chart";
import { Table } from "./ui";

const RANGES: [number, string][] = [[60, "Last hour"], [360, "Last 6 hours"], [1440, "Last day"], [10080, "Last week"]];

export default function TrafficCharts(props: { traffic: Traffic; minutes: number; onRange: (minutes: number) => void }) {
  // The latest point is still being counted, and would look like a drop.
  const points = createMemo(() => props.traffic.points.slice(0, -1));
  const step = () => (props.traffic.step_minutes === 1 ? "a minute" : `${props.traffic.step_minutes} minutes`);
  return (
    <section>
      <div class="row">
        <h2>Traffic</h2>
        <select aria-label="Time shown" value={String(props.minutes)} onChange={e => props.onRange(Number(e.currentTarget.value))}>
          <For each={RANGES}>{([minutes, title]) => <option value={String(minutes)} selected={minutes === props.minutes}>{title}</option>}</For>
        </select>
        <span class="quiet">{points().length ? `One point covers ${step()}. Counted since the server started.` : `The first point follows after ${step()}.`}</span>
      </div>
      <Show when={points().length}>
        <div class="charts"><For each={MEASURES}>{([measure, title]) => <Chart measure={measure} title={title} traffic={props.traffic} points={points()} />}</For></div>
      </Show>
      <details>
        <summary>Show as a table</summary>
        <Table label="Traffic" tall isEmpty={!points().length} empty="Nothing counted yet." columns={[{ title: "From" }, ...MEASURES.map(([, title]) => ({ title, right: true }))]}>
          <For each={[...points()].reverse()} keyed={p => p.at_ms}>
            {p => <tr><td>{clock(p().at_ms, props.traffic)}</td><For each={MEASURES}>{([measure]) => <td class="n">{number(p()[measure])}</td>}</For></tr>}
          </For>
        </Table>
      </details>
    </section>
  );
}
