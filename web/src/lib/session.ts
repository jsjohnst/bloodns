/**
 * What the whole app shares: the message on show, how the connection is, and whether to sign in. These are
 * signals outside of components, because these pages are never rendered on the server.
 */
import { createSignal } from "solid-js";
import type { Shell } from "./types";

export type Tone = "" | "good" | "warn" | "bad";
export interface Notice {
  text: string;
  tone: Tone;
  /** Whether it is about the page that comes next, and so stays when the page changes. */
  keep: boolean;
}

export const [notice, setNotice] = createSignal<Notice | null>(null);
export function notify(text: string, tone: Tone = "", keep = false): void {
  setNotice(text ? { text, tone, keep } : null);
}

export type Connection = "live" | "lost";
export const [connection, setConnection] = createSignal<Connection>("live");
/** Whether the server now runs another build, whose pages this one may not fit. */
export const [isOutdated, setOutdated] = createSignal(false);
/** Whether the session ended while a page was open. The page stays below the sign-in form. */
export const [isSignedOut, setSignedOut] = createSignal(false);

const tabs = new BroadcastChannel("bloodns");
/** Starts afresh, so that nothing of the last user stays behind in the page. */
function forget(): void {
  for (const form of document.forms) form.reset();
  location.reload();
}
tabs.onmessage = forget;
export function signedOutHere(): void {
  tabs.postMessage("signed out");
  forget();
}

export interface Question {
  title: string;
  text: string;
  /** What the button that goes ahead says. */
  yes: string;
  danger?: boolean;
}
export const [question, setQuestion] = createSignal<(Question & { answer: (yes: boolean) => void }) | null>(null);
/** Asks before something that is hard to take back. */
export function ask(q: Question): Promise<boolean> {
  question()?.answer(false);
  return new Promise(resolve => setQuestion({ ...q, answer: yes => { setQuestion(null); resolve(yes); } }));
}

/** The part of the latest page that all pages have. */
export const [shell, setShell] = createSignal<Shell | null>(null);
