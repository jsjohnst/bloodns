import { createEffect, createStore, onSettled, reconcile, type Store } from "solid-js";
import { usePage } from "blood-solidjs";
import { setConnection, setOutdated, setShell, setSignedOut } from "./session";
import type { Shell } from "./types";

const EVERY_MS = 2000;
const TIMEOUT_MS = 8000;

/** What tells one item of a list from another, so that a row keeps its elements, and the focus, when it moves. */
function identity(item: Record<string, any>): unknown {
  if ("micros" in item) return undefined;
  if ("id" in item) return item.id;
  if ("record_type" in item && "data" in item) return `${item.name} ${item.ttl} ${item.record_type} ${item.data}`;
  if ("status" in item && "signed" in item) return `${item.status.file} ${item.status.origin}`;
  return item.target ?? item.text ?? ("shell" in item ? undefined : item.name ?? item.zone);
}

let build: string | undefined;
function firstBuild(): string {
  return build ??= JSON.parse(document.getElementById("blood-solid-page")!.textContent!).version;
}

export interface Live<P> {
  data: Store<P>;
  /** Asks now instead of at the next turn. */
  refresh: () => Promise<void>;
}

/**
 * The page's props, kept up to date by asking for the same page again every two seconds. `reload` from
 * blood-solidjs would load the document when the server does not answer, and lose what is typed.
 */
export function useLive<P extends { shell: Shell }>(props: P): Live<P> {
  const page = usePage();
  const [data, setData] = createStore<P>(() => JSON.parse(JSON.stringify(props)) as P, {} as any, { key: identity });
  createEffect(() => JSON.stringify(data.shell), text => { setShell(JSON.parse(text)); });
  let turn = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const refresh = async (): Promise<void> => {
    const mine = ++turn;
    clearTimeout(timer);
    const url = page().url;
    const headers: Record<string, string> = { Accept: "application/json", "X-Blood-Solid": "true" };
    const revision = (data as { revision?: string }).revision;
    if (revision !== undefined) headers["X-Bloodns-Known"] = revision;
    try {
      const reply = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
      // Something newer has been asked for, or another page is on show.
      const isStale = () => mine !== turn || page().url !== url;
      if (reply.status === 204) { if (!isStale()) setConnection("live"); return; }
      if (reply.headers.get("X-Blood-Solid") !== "true") throw new Error(`the server answered ${reply.status}`);
      const next = await reply.json() as { component: string; props: P; version: string };
      if (isStale()) return;
      setConnection("live");
      if (next.version !== firstBuild()) { setOutdated(true); return; }
      if (next.component === "SignIn") { setSignedOut(true); return; }
      if (next.component === page().component) { setSignedOut(false); setData(draft => { reconcile(next.props, identity)(draft); }); }
    } catch {
      if (mine === turn) setConnection("lost");
    } finally {
      if (mine === turn) timer = setTimeout(tick, EVERY_MS);
    }
  };
  const tick = () => { if (document.visibilityState === "visible") void refresh(); };
  onSettled(() => {
    timer = setTimeout(tick, EVERY_MS);
    document.addEventListener("visibilitychange", tick);
    return () => { turn++; clearTimeout(timer); document.removeEventListener("visibilitychange", tick); };
  });
  return { data, refresh };
}
