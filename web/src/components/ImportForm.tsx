import { createSignal, For } from "solid-js";
import type { EditSummary } from "../props";
import { createBusy, post } from "../lib/api";
import { outcome } from "../lib/format";
import { ask, type Tone } from "../lib/session";
import { autofocus } from "./ui";

/** Puts a zone file into a zone, or checks what it would do. `origin` is the zone of the page, if it has one. */
export default function ImportForm(props: { origin?: string; zones: string[]; refresh: () => Promise<void>; onClose: () => void }) {
  const [message, setMessage] = createSignal<{ text: string; tone: Tone }>({ text: "", tone: "" });
  const [busy, run] = createBusy();
  let form!: HTMLFormElement;
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const load = async (file: File | undefined) => {
    if (!file) return;
    field("text").value = await file.text();
    if (!field("origin").value && file.name.endsWith(".zone")) field("origin").value = file.name.slice(0, -5);
  };
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const isCheck = (event.submitter as HTMLButtonElement | null)?.value === "check";
    void run(async () => {
      const values = new FormData(form);
      const origin = String(values.get("origin")).trim(), isReplacing = values.get("mode") === "replace";
      if (!isCheck && isReplacing && !(await ask({
        title: `Make this text the whole of ${origin}?`, text: "If the zone exists, its records that are not in this text are deleted.", yes: "Replace the zone", danger: true,
      }))) return;
      try {
        const s = await post<EditSummary>("/api/import", { origin, text: String(values.get("text")), replace: isReplacing, dry_run: isCheck });
        setMessage({ text: outcome(s, isCheck ? "No mistakes. Importing would put" : "Imported:"), tone: s.warnings.length ? "warn" : "good" });
        if (!isCheck) await props.refresh();
      } catch (e) { setMessage({ text: (e as Error).message, tone: "bad" }); }
    });
  };
  return (
    <section class="editor" aria-labelledby="import-title">
      <div class="row"><h2 id="import-title">Import records</h2><span class="grow" /><button type="button" onClick={() => props.onClose()}>Close</button></div>
      <form ref={el => (form = el)} onSubmit={submit}>
        <label class="data">Zone<input name="origin" defaultValue={props.origin ?? ""} placeholder="example.com" list="zone-names" required autocomplete="off" spellcheck={false} ref={autofocus(() => !props.origin)} /></label>
        <label class="data">Zone file to load into the box<input name="file" type="file" onChange={e => void load(e.currentTarget.files?.[0])} /></label>
        <label class="whole">Records in zone file format
          <textarea name="text" required spellcheck={false} placeholder={"$TTL 1h\nwww   A      192.0.2.80\nmail  A      192.0.2.25\n@     MX 10  mail"} ref={autofocus(() => !!props.origin)} />
        </label>
        <fieldset>
          <label><input type="radio" name="mode" value="add" defaultChecked /> Add to the zone</label>
          <label><input type="radio" name="mode" value="replace" /> Replace the whole zone, or create it if it is new</label>
        </fieldset>
        <span class="grow" />
        <button type="submit" value="check" disabled={busy()}>Check only</button>
        <button type="submit" value="import" class="main" disabled={busy()}>Import</button>
      </form>
      <datalist id="zone-names"><For each={props.zones}>{z => <option value={z} />}</For></datalist>
      <p class={["message", message().tone]} role="status">{message().text}</p>
    </section>
  );
}
