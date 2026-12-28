import { navigate } from "blood-solidjs";
import type { OverviewPage } from "../props";
import TrafficCharts from "../components/TrafficCharts";
import { Facts, Problems, Title } from "../components/ui";
import { duration, number } from "../lib/format";
import { useLive } from "../lib/live";

export default function Overview(props: OverviewPage) {
  const { data } = useLive(props);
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
      <Problems problems={data.shell.problems} />
      <section aria-label="Totals"><Facts entries={facts()} /></section>
      <TrafficCharts traffic={data.traffic} minutes={data.minutes} onRange={minutes => void navigate(minutes === 60 ? "/" : `/?minutes=${minutes}`, { replace: true, keepScroll: true })} />
    </main>
  );
}
