import { createEffect, createMemo, createSignal, For, onSettled, Show, type ParentProps } from "solid-js";
import { useHead, type JSX } from "@solidjs/web";
import { Link } from "blood-solidjs";
import { isSignedOut, question } from "../lib/session";

/** Sets the title of the tab, and moves the focus to the heading as a new document would. */
export function Title(props: { text: string }) {
  useHead({ tag: "title", props: { get children() { return `${props.text} - bloodns`; } } });
  return null;
}

/** A button that looks like a link, for the actions in a row of a table. `label` says which row. */
export function Action(props: ParentProps<{ label: string; danger?: boolean; onClick: () => void }>) {
  return <button type="button" class={["link", { danger: props.danger }]} aria-label={props.label} onClick={() => props.onClick()}>{props.children}</button>;
}

/** A part of a page: its heading, with buttons beside it. */
export function Section(props: ParentProps<{ title: string; note?: string; actions?: JSX.Element }>) {
  return (
    <section>
      <div class="row"><h2>{props.title}</h2><span class="grow" />{props.actions}</div>
      <Show when={props.note}><p class="note">{props.note}</p></Show>
      {props.children}
    </section>
  );
}

export interface Column { title: string; right?: boolean }

/** A table that scrolls sideways when it has to, with a word for when it is empty. */
export function Table(props: { columns: Column[]; isEmpty: boolean; empty: string; tall?: boolean; label: string; children: JSX.Element }) {
  return (
    <div class={["scroll", { tall: props.tall }]} role="region" aria-label={props.label} tabindex="0">
      <table>
        <thead><tr><For each={props.columns}>{c => <th class={{ n: c.right }}>{c.title}</th>}</For></tr></thead>
        <tbody>
          <Show when={props.isEmpty}><tr><td class="quiet" colspan={props.columns.length}>{props.empty}</td></tr></Show>
          {props.children}
        </tbody>
      </table>
    </div>
  );
}

export interface Fact { label: string; value: string; tone?: string }
export function Facts(props: { entries: Fact[]; setup?: boolean }) {
  return (
    <dl class={["facts", { setup: props.setup }]}>
      <For each={props.entries} keyed={f => f.label}>{f => <div><dt>{f().label}</dt><dd class={f().tone ?? ""}>{f().value}</dd></div>}</For>
    </dl>
  );
}

/**
 * Puts the focus on an element when it appears: `ref={autofocus()}`. When it goes, as a form does that is closed, the
 * focus goes back to where it was, or to the first button of the page if that is gone too.
 */
export function autofocus(when = () => true): (el: HTMLElement) => void {
  let element: HTMLElement | undefined;
  onSettled(() => {
    if (!when()) return;
    const before = document.activeElement as HTMLElement | null;
    element?.focus();
    return () => {
      requestAnimationFrame(() => {
        if (document.activeElement && document.activeElement !== document.body) return;
        const next = before?.isConnected && before !== document.body ? before : document.querySelector<HTMLElement>("main button") ?? document.getElementById("content");
        next?.focus();
      });
    };
  });
  return el => { element = el; };
}

/** Something with a secret in it that the server shows only once, and what to do next. */
export interface Made { title: string; text: string; more?: string }

export function Secret(props: { made: Made; note: string; moreNote?: string; onClose: () => void }) {
  let text!: HTMLPreElement;
  const [isCopied, setCopied] = createSignal(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(props.made.text); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { getSelection()?.selectAllChildren(text); }
  };
  return (
    <div class="editor">
      <div class="row"><strong>{props.made.title}</strong><span class="grow" /><button type="button" onClick={copy}>{isCopied() ? "Copied" : "Copy"}</button><button type="button" onClick={() => props.onClose()}>Close</button></div>
      <p>{props.note}</p>
      <pre class="diff" ref={el => (text = el)}>{props.made.text}</pre>
      <Show when={props.made.more}><p>{props.moreNote}</p><pre class="diff">{props.made.more}</pre></Show>
    </div>
  );
}

export function Message(props: { text: string; tone?: string }) {
  return <p class={["message", props.tone ?? "bad"]} role="alert">{props.text}</p>;
}

export function Problems(props: { problems: { text: string; link: string }[] }) {
  return (
    <Show when={props.problems.length}>
      <section aria-labelledby="problems-title">
        <h2 id="problems-title">Needs attention</h2>
        <ul class="problems"><For each={props.problems}>{p => <li><Link href={p.link}>{p.text}</Link></li>}</For></ul>
      </section>
    </Show>
  );
}

/** The one question on show, over everything else. */
export function ConfirmDialog() {
  let dialog!: HTMLDialogElement;
  // The words stay while the dialog closes.
  const shown = createMemo(() => question());
  createEffect(() => [shown(), isSignedOut()] as const, ([q, isOut]) => {
    if (q && isOut) q.answer(false);
    else if (q && !dialog.open) dialog.showModal();
    else if (!q && dialog.open) dialog.close();
  });
  return (
    <dialog ref={el => (dialog = el)} aria-labelledby="ask-title" onClose={() => question()?.answer(false)}>
      <Show when={shown()}>
        {q => (
          <>
            <h2 id="ask-title">{q().title}</h2>
            <p>{q().text}</p>
            <div class="row end">
              <button type="button" onClick={() => q().answer(false)}>Cancel</button>
              <button type="button" class={["main", { danger: q().danger }]} onClick={() => q().answer(true)}>{q().yes}</button>
            </div>
          </>
        )}
      </Show>
    </dialog>
  );
}
