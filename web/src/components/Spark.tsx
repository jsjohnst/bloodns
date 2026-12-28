import { createMemo } from "solid-js";

const W = 240, H = 44;

/** A small line without axes. `top` is the same for all that stand beside each other, so that they can be compared. */
export default function Spark(props: { values: number[]; top: number; label: string }) {
  const line = createMemo(() => {
    const step = W / Math.max(props.values.length - 1, 1);
    return props.values.map((v, i) => `${(i * step).toFixed(1)},${(2 + (1 - v / props.top) * (H - 3)).toFixed(1)}`).join("L");
  });
  return (
    <svg class="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={props.label}>
      <path class="wash" d={`M0,${H}L${line()}L${W},${H}Z`} />
      <path class="data" d={`M${line()}`} />
    </svg>
  );
}
