import { createSignal } from "solid-js";
import { notify, setSignedOut, type Tone } from "./session";

export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

interface Problem { message?: string; detail?: string; lines?: { at: string; message: string }[] }

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  let reply: Response;
  try { reply = await fetch(path, options); } catch { throw new ApiError("the server does not respond", 0); }
  const text = await reply.text();
  let body: unknown = null;
  try { body = JSON.parse(text); } catch { /* an error page, reported by its status */ }
  if (reply.ok) return body as T;
  const problem = body as Problem | null;
  if (reply.status === 401) setSignedOut(true);
  const lines = (problem?.lines ?? []).map(l => `\n${l.at.replace(/^line:/, "Line ")}: ${l.message}`).join("");
  throw new ApiError((problem?.message ?? problem?.detail ?? `the server answered ${reply.status}`) + lines, reply.status);
}

export const get = <T>(path: string) => request<T>(path);
/** The header tells the server that this is no form on some other website. */
export const post = <T = unknown>(path: string, value: unknown = {}) =>
  request<T>(path, { method: "POST", headers: { "X-Requested-By": "admin-page", "Content-Type": "application/json" }, body: JSON.stringify(value) });

/** Runs one thing at a time: a second press while the first is under way does nothing. */
export function createBusy(): [() => boolean, (work: () => Promise<unknown>) => Promise<void>] {
  const [busy, setBusy] = createSignal(false);
  let isRunning = false;
  return [busy, async work => {
    if (isRunning) return;
    isRunning = true;
    setBusy(true);
    try { await work(); } finally { isRunning = false; setBusy(false); }
  }];
}

/** Does something and says how it went: `work` gives the words, and their tone unless it is good news. */
export async function attempt(work: () => Promise<string | [string, Tone]>, failed: string): Promise<boolean> {
  try {
    const said = await work();
    if (typeof said === "string") notify(said, "good"); else notify(...said);
    return true;
  } catch (e) { notify(`${failed}: ${(e as Error).message}`, "bad"); return false; }
}
