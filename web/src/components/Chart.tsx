import { createMemo, createSignal, For, onSettled, Show } from "solid-js";
import type { Point, Traffic } from "../lib/types";

export type Measure = "queries" | "not_found" | "errors" | "limited";
export const MEASURES: [Measure, string][] = [["queries", "Queries"], ["not_found", "Names not found"], ["errors", "Errors"], ["limited", "Rate limited replies"]];

const H = 130, LEFT = 40, RIGHT = 6, TOP = 8, BOTTOM = 20;
const compact = (n: number) => (n < 10000 ? n.toLocaleString() : new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(n));

/** A time on the axis, with its day if the axis covers more than one. */
export function clock(ms: number, traffic: Traffic): string {
  const isLong = traffic.step_minutes * traffic.points.length > 1440 || new Date(ms).toDateString() !== new Date().toDateString();
  return new Date(ms).toLocaleString(undefined, isLong ? { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" } : { hour: "2-digit", minute: "2-digit" });
}

/** The top of the axis: 2, 4, 10, 20, 40, 100 and so on, so that half of it is a round number too. */
function axisTop(max: number): number {
  for (let unit = 1; ; unit *= 10) for (const n of [2, 4, 10]) if (n * unit >= max) return n * unit;
}

/** One measure over time. The pointer or the arrow keys read single points. */
export default function Chart(props: { measure: Measure; title: string; traffic: Traffic; points: Point[] }) {
  let box!: HTMLDivElement;
  const [width, setWidth] = createSignal(400);
  const [at, setAt] = createSignal<number | null>(null);
  onSettled(() => {
    const watcher = new ResizeObserver(() => setWidth(Math.max(box.clientWidth - 30, 200)));
    watcher.observe(box);
    return () => watcher.disconnect();
  });
  const values = createMemo(() => props.points.map(p => p[props.measure]));
  const total = createMemo(() => values().reduce((sum, v) => sum + v, 0));
  const highest = createMemo(() => axisTop(Math.max(...values(), 0)));
  const x = (i: number) => LEFT + (i * (width() - LEFT - RIGHT)) / Math.max(values().length - 1, 1);
  const y = (v: number) => TOP + (1 - v / highest()) * (H - TOP - BOTTOM);
  const line = createMemo(() => values().map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("L"));
  const last = () => values().length - 1;
  const read = createMemo(() => (at() === null ? -1 : props.points.findIndex(p => p.at_ms === at())));
  const marked = () => (read() < 0 ? last() : read());
  const pick = (i: number) => { setAt(props.points[Math.min(Math.max(i, 0), last())]!.at_ms); };
  const onMove = (event: PointerEvent & { currentTarget: SVGSVGElement }) => {
    const r = event.currentTarget.getBoundingClientRect();
    pick(Math.round((((event.clientX - r.left) * width()) / r.width - LEFT) / ((width() - LEFT - RIGHT) / Math.max(last(), 1))));
  };
  const onKey = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    pick(read() < 0 ? last() : read() + step);
  };
  const tipPlace = () => (x(marked()) > width() / 2 ? { right: `${width() - x(marked()) + 28}px` } : { left: `${x(marked()) + 28}px` });
  return (
    <div class="chart" ref={el => (box = el)}>
      <h3>{props.title}</h3>
      <p>{total().toLocaleString()}</p>
      <svg
        viewBox={`0 0 ${width()} ${H}`} role="img" tabindex="0"
        aria-label={`${props.title}: ${total()} in all, at most ${Math.max(...values(), 0)} in ${props.traffic.step_minutes} min. Arrow keys read single points.`}
        onPointerMove={onMove} onPointerLeave={() => setAt(null)} onKeyDown={onKey} onBlur={() => setAt(null)}
      >
        <For each={[0, 0.5, 1]}>
          {part => (
            <>
              <line class="grid" x1={LEFT} x2={width() - RIGHT} y1={y(part * highest())} y2={y(part * highest())} />
              <text x={LEFT - 6} y={y(part * highest()) + 4} text-anchor="end">{compact(part * highest())}</text>
            </>
          )}
        </For>
        <text x={LEFT} y={H - 4}>{clock(props.points[0]!.at_ms, props.traffic)}</text>
        <Show when={last() > 0}><text x={width() - RIGHT} y={H - 4} text-anchor="end">{clock(props.points[last()]!.at_ms, props.traffic)}</text></Show>
        <path class="wash" d={`M${LEFT},${y(0)}L${line()}L${x(last())},${y(0)}Z`} />
        <path class="data" d={`M${line()}`} />
        <Show when={read() >= 0}><line class="cross" x1={x(read())} x2={x(read())} y1={TOP} y2={H - BOTTOM} /></Show>
        <circle class="dot" r="5" cx={x(marked())} cy={y(values()[marked()] ?? 0)} />
      </svg>
      <Show when={read() >= 0}>
        <div class="tip" style={tipPlace()} role="status"><b>{(values()[read()] ?? 0).toLocaleString()}</b><span class="quiet">{clock(props.points[read()]!.at_ms, props.traffic)}</span></div>
      </Show>
    </div>
  );
}
