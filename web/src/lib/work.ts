/** Things that more than one page does. */
import type { OverviewPage } from "../props";
import { attempt, post } from "./api";
import { ask, notify } from "./session";

export async function reloadServer(): Promise<void> {
  try {
    const s = await post<OverviewPage["summary"]>("/api/reload");
    if (s.broken) notify(`Reloaded ${s.zones} zones. Zones that did not load: ${s.broken}, listed under Zones.`, "warn");
    else notify(`Reloaded ${s.zones} zones with ${s.records} records.`, "good");
  } catch (e) { notify(`Not everything was reloaded: ${(e as Error).message}. What was loaded before stays in use.`, "bad"); }
}

export async function stopSigning(zone: string): Promise<void> {
  if (!(await ask({
    title: `Stop signing ${zone}?`, yes: "Stop signing", danger: true,
    text: "Its key is lost. If the registrar still has the DS record, the domain stops working for many people: remove it there first, and wait a day or two.",
  }))) return;
  await attempt(async () => { await post("/api/stop-signing", { name: zone }); return `${zone} is no longer signed`; }, "Not done");
}
