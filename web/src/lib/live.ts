import { createEffect, createStore, flush, onSettled, reconcile, untrack, type Store } from "solid-js";
import { usePage } from "blood-solidjs";
import { notify, setConnection, setOutdated, setShell, setSignedOut } from "./session";
import type { Shell } from "./types";

const USUALLY_EVERY_MS = 2000;
const TIMEOUT_MS = 8000;

/** What tells one item of a list from another, so that a row keeps its elements, and the focus, when it moves. */
function identity(item: Record<string, any>): unknown {
  if ("transport" in item) return undefined;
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
  /**
   * Shows this page with other parameters, such as a filter. `navigate` would load the document when the server
   * does not answer, and lose what is typed.
   */
  look: (url: string) => Promise<void>;
}

/** Keeps the focus on the page when the element that had it is gone, such as a row that was deleted. */
function keepFocus(change: () => void): void {
  const focused = document.activeElement;
  change();
  if (focused && focused !== document.body && !focused.isConnected) document.getElementById("content")?.focus({ preventScroll: true });
}

/**
 * The page's props, kept up to date by asking for the same page again every two seconds, or as often as it says. `reload` from
 * blood-solidjs would load the document when the server does not answer, and lose what is typed.
 */
export function useLive<P extends { shell: Shell }>(props: P, everyMs = USUALLY_EVERY_MS): Live<P> {
  const page = usePage();
  const [data, setData] = createStore<P>(() => JSON.parse(JSON.stringify(props)) as P, {} as any, { key: identity });
  createEffect(() => JSON.stringify(data.shell), text => { setShell(JSON.parse(text)); });
  let turn = 0;
  let isGone = false;
  /** The address of what is on show. */
  let shown = untrack(() => page().url);
  /** What `look` put in the place of the address that the router knows. */
  let looking: string | undefined;
  createEffect(() => page().url, () => { looking = undefined; }, { defer: true });
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** Whether the server answered with this page. */
  const load = async (): Promise<boolean> => {
    if (isGone) return false;
    const mine = ++turn;
    clearTimeout(timer);
    const base = page().url, url = looking ?? base;
    const headers: Record<string, string> = { Accept: "application/json", "X-Blood-Solid": "true" };
    const revision = (data as { revision?: string }).revision;
    // Under another address there may be something else to see.
    if (revision !== undefined && url === shown) headers["X-Bloodns-Known"] = revision;
    try {
      const reply = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
      // Something newer has been asked for, or another page is on show.
      const isStale = () => mine !== turn || page().url !== base;
      if (reply.status === 204) { if (!isStale()) setConnection("live"); return true; }
      if (reply.headers.get("X-Blood-Solid") !== "true") throw new Error(`the server answered ${reply.status}`);
      const next = await reply.json() as { component: string; props: P; version: string };
      if (isStale()) return true;
      setConnection("live");
      // First, because a new build comes with a restart, which ends all sessions, and secrets on show must go.
      if (next.component === "SignIn") { setSignedOut(true); return true; }
      if (next.version !== firstBuild()) { setOutdated(true); return true; }
      if (next.component === page().component) {
        setSignedOut(false);
        keepFocus(() => { setData(draft => { reconcile(next.props, identity)(draft); }); flush(); });
        shown = url;
      }
      return true;
    } catch {
      if (mine === turn) setConnection("lost");
      return mine !== turn;
    } finally {
      if (mine === turn && !isGone) timer = setTimeout(tick, everyMs);
    }
  };
  const refresh = async () => { await load(); };
  const look = async (url: string) => {
    looking = url;
    history.replaceState(history.state, "", url);
    if (!(await load())) notify("The server does not respond, so this shows what was there before.", "bad");
  };
  const tick = () => { if (document.visibilityState === "visible") void refresh(); };
  onSettled(() => {
    timer = setTimeout(tick, everyMs);
    document.addEventListener("visibilitychange", tick);
    return () => { isGone = true; turn++; clearTimeout(timer); document.removeEventListener("visibilitychange", tick); };
  });
  return { data, refresh, look };
}
