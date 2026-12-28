import { createEffect, createMemo, For, onSettled, Show, untrack, type ParentProps } from "solid-js";
import { Link, usePage, usePending } from "blood-solidjs";
import SignInForm from "./components/SignInForm";
import { ConfirmDialog } from "./components/ui";
import { post } from "./lib/api";
import { connection, isOutdated, isSignedOut, notice, notify, question, setNotice, setSignedOut, shell, signedOutHere } from "./lib/session";
import "./app.css";

/** The menu: an address, its title, and the pages that belong to it. */
const TABS: [string, string, string[]][] = [
  ["/", "Overview", ["Overview"]],
  ["/zones", "Zones", ["Zones", "Zone"]],
  ["/queries", "Queries", ["Queries"]],
  ["/fleet", "Fleet", ["Fleet"]],
  ["/access", "Access", ["Access"]],
  ["/server", "Server", ["Server"]],
];
const GOOD_NEWS_MS = 8000;

export default function Layout(props: ParentProps) {
  const page = usePage();
  const pending = usePending();
  const isIn = createMemo(() => page().component !== "SignIn" && !isSignedOut());
  /** What the page is about. A filter or a time range is not another page. */
  const subject = createMemo(() => `${page().component} ${new URLSearchParams(page().url.split("?")[1]).get("origin")}`);
  // News about one page means nothing on the next.
  createEffect(subject, () => {
    untrack(question)?.answer(false);
    setNotice(n => (n?.keep ? { ...n, keep: false } : null));
    // Where a new document would start for a keyboard or a screen reader.
    document.getElementById("content")?.focus({ preventScroll: true });
  }, { defer: true });
  createEffect(notice, n => {
    if (n?.tone !== "good") return;
    const timer = setTimeout(() => setNotice(null), GOOD_NEWS_MS);
    return () => clearTimeout(timer);
  });
  // The browser's own error page would take the place of this one, with all that is typed in it.
  onSettled(() => {
    const stay = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.("a");
      if (connection() === "live" || !link || link.origin !== location.origin || link.hash || event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      notify("The server does not respond, so this page stays open.", "bad");
    };
    document.addEventListener("click", stay, true);
    return () => document.removeEventListener("click", stay, true);
  });
  const tabs = () => TABS.filter(([href]) => (href !== "/access" || shell()?.has_access) && (href !== "/fleet" || shell()?.mode === "fleet"));
  const isBehind = () => (shell()?.synced_nodes ?? 0) < (shell()?.nodes ?? 0);
  const signOut = async () => {
    try { await post("/api/sign-out"); signedOutHere(); } catch (e) { notify(`Not signed out: ${(e as Error).message}`, "bad"); }
  };
  return (
    <>
      <a class="skip" href="#content">Skip to the content</a>
      <header class="top" aria-busy={pending() ? "true" : "false"}>
        <div class="wide">
          <Link class="name" href="/">bloodns</Link>
          <Show when={isIn()}>
            <nav aria-label="Pages">
              <For each={tabs()}>{([href, title, names]) => <Link href={href} aria-current={names.includes(page().component) ? "page" : undefined}>{title}</Link>}</For>
            </nav>
            <span class="grow" />
            <Show when={shell()?.nodes}>
              <Link class={["link-state", { lost: isBehind() }]} href="/fleet">{`${shell()?.synced_nodes} of ${shell()?.nodes} nodes in sync`}</Link>
            </Show>
            <span class={["link-state", connection()]} role="status">{connection() === "live" ? "Connected" : "Not responding"}</span>
            <Show when={shell()?.login}><button type="button" onClick={signOut}>Sign out</button></Show>
          </Show>
        </div>
      </header>
      <Show when={isOutdated()}>
        <div class="banner" role="status">The server was updated. <button type="button" onClick={() => location.reload()}>Reload the page</button></div>
      </Show>
      <Show when={isSignedOut() && page().component !== "SignIn"}>
        <SignInForm hasEnded onSignedIn={async () => setSignedOut(false)} />
      </Show>
      <div id="content" tabindex="-1" hidden={isSignedOut() && page().component !== "SignIn"}>
        <Show when={isIn() && shell()?.faults.length}>
          <div class="faults" role="alert"><For each={shell()?.faults}>{text => <p>{text}</p>}</For></div>
        </Show>
        {props.children}
      </div>
      <div class="notices" role="status" aria-live="polite">
        <Show when={isIn() && notice()}>
          {n => <div class={["notice", n().tone]} role={n().tone === "bad" ? "alert" : undefined}><p>{n().text}</p><button type="button" class="close" aria-label="Close this message" onClick={() => setNotice(null)}>×</button></div>}
        </Show>
      </div>
      <ConfirmDialog />
    </>
  );
}
