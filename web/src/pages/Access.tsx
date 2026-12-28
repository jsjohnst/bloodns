import { createEffect, createSignal, For, Show } from "solid-js";
import type { AccessPage, NewHost, NewKey } from "../props";
import type { Host, Key } from "../lib/types";
import { Action, autofocus, Message, Section, Table, Title } from "../components/ui";
import { attempt, createBusy, post } from "../lib/api";
import { dateTime, splitNames } from "../lib/format";
import { useLive } from "../lib/live";
import { ask, isSignedOut, notify } from "../lib/session";

/** Something with a secret in it that the server shows only once. */
interface Made { title: string; text: string }

export default function Access(props: AccessPage) {
  const { data, refresh } = useLive(props);
  /** The key whose permissions the form changes, `null` for a new one, or nothing when the form is closed. */
  const [editing, setEditing] = createSignal<Key | null | undefined>(undefined);
  const [keyFile, setKeyFile] = createSignal<Made | null>(null);
  const [isAdding, setAdding] = createSignal(false);
  const [setup, setSetup] = createSignal<Made | null>(null);
  // Whoever sits here after the session ended must not find a secret.
  createEffect(isSignedOut, isOut => { if (isOut) { setKeyFile(null); setSetup(null); } });
  const revoke = async (key: Key) => {
    if (!(await ask({ title: `Revoke the key ${key.name}?`, text: "Clients that use it can no longer send updates or copy zones, and it cannot be brought back.", yes: "Revoke key", danger: true }))) return;
    await attempt(async () => { await post("/api/revoke-update-key", { name: key.name }); return `Revoked the key ${key.name}`; }, "Not revoked");
    await refresh();
  };
  const removeHost = async (host: Host) => {
    if (!(await ask({ title: `Remove ${host.name}?`, text: "Its password stops working. The records it has now stay.", yes: "Remove host", danger: true }))) return;
    await attempt(async () => { await post("/api/remove-dynamic-host", { name: host.name }); return `Removed the host ${host.name}`; }, "Not removed");
    await refresh();
  };
  const madeHost = (made: NewHost) => {
    const host = made.name.replace(/\.$/, ""), port = data.dyndns_address.split(":").pop() || "PORT";
    setSetup({ title: host, text: `Host name:  ${host}\nUser name:  ${host} (any name works)\nPassword:   ${made.password}\nUpdate URL: http://${location.hostname}:${port}/nic/update?hostname=${host}&myip=<ipaddr>` });
    setAdding(false);
    void refresh();
  };
  return (
    <main>
      <Title text="Access" />
      <h1>Access</h1>
      <Section title="Keys"
        note={data.shell.has_database ? "With a TSIG key, a program can change records, another server can copy zones from this one, or this one can copy zones from another." : "Keys come from the file that --update-keys names. Start the server with --db to make keys here."}
        actions={<Show when={data.shell.editable}><button type="button" onClick={() => { setKeyFile(null); setEditing(null); }}>Add key</button></Show>}>
        <Show when={editing() !== undefined}>
          <Show when={{ key: editing() ?? null }} keyed>
            {shown => <KeyForm key={shown.key} onClose={() => setEditing(undefined)} onMade={made => { setKeyFile(made); setEditing(undefined); void refresh(); }} />}
          </Show>
        </Show>
        <Show when={keyFile()}>{made => <Secret made={made()} note="Save this as a file on the client. The secret is shown only now." onClose={() => setKeyFile(null)} />}</Show>
        <Table label="Keys" isEmpty={!data.keys.length} empty="No keys, so programs cannot change records and other servers cannot copy zones"
          columns={[{ title: "Key" }, { title: "May change" }, { title: "May copy" }, { title: "Algorithm" }, { title: "Made" }, { title: "Last used" }, { title: "" }]}>
          <For each={data.keys}>
            {k => (
              <tr>
                <td>{k.name}</td><td class={{ quiet: !k.allowed.length }}>{k.allowed.join(" ") || "nothing"}</td><td class={{ quiet: !k.transfers.length }}>{k.transfers.join(" ") || "nothing"}</td>
                <td>{k.algorithm}</td><td>{k.is_from_file ? "in the key file" : dateTime(k.created_at_ms)}</td><td>{k.used_at_ms ? dateTime(k.used_at_ms) : "not since the start"}</td>
                <td class="actions">
                  <Show when={data.shell.editable && !k.is_from_file}>
                    <Action label={`Change what key ${k.name} may do`} onClick={() => { setKeyFile(null); setEditing(JSON.parse(JSON.stringify(k))); }}>Change</Action>
                    <Action danger label={`Revoke key ${k.name}`} onClick={() => void revoke(k)}>Revoke</Action>
                  </Show>
                </td>
              </tr>
            )}
          </For>
        </Table>
      </Section>
      <Show when={data.shell.has_database}>
        <Section title="Router hosts"
          note={data.dyndns_address ? `Routers report their addresses to ${data.dyndns_address}, each with a password for its one name.` : "Off. Start the server with --dyndns to let routers report their addresses."}
          actions={<Show when={data.shell.editable}><button type="button" onClick={() => { setSetup(null); setAdding(true); }}>Add host</button></Show>}>
          <Show when={isAdding()}><HostForm onClose={() => setAdding(false)} onMade={madeHost} /></Show>
          <Show when={setup()}>{made => <Secret made={made()} note="Put these into the Dynamic DNS page of the router. The password is shown only now." onClose={() => setSetup(null)} />}</Show>
          <Table label="Router hosts" isEmpty={!data.hosts.length} empty="No hosts" columns={[{ title: "Host" }, { title: "Added" }, { title: "Last update" }, { title: "Address sent" }, { title: "" }]}>
            <For each={data.hosts}>
              {h => (
                <tr>
                  <td>{h.name}</td><td>{dateTime(h.created_at_ms)}</td><td>{h.seen_at_ms ? dateTime(h.seen_at_ms) : "not since the start"}</td><td>{h.addresses}</td>
                  <td class="actions"><Show when={data.shell.editable}><Action danger label={`Remove host ${h.name}`} onClick={() => void removeHost(h)}>Remove</Action></Show></td>
                </tr>
              )}
            </For>
          </Table>
        </Section>
      </Show>
    </main>
  );
}

function Secret(props: { made: Made; note: string; onClose: () => void }) {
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
    </div>
  );
}

function KeyForm(props: { key: Key | null; onClose: () => void; onMade: (made: Made | null) => void }) {
  const [message, setMessage] = createSignal("");
  const [busy, run] = createBusy();
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget as HTMLFormElement);
    const text = (name: string) => String(values.get(name) ?? "").trim();
    const may = { allowed: splitNames(text("allowed")), transfers: splitNames(text("transfers")) };
    void run(async () => {
      try {
        if (props.key) {
          await post("/api/limit-update-key", { name: props.key.name, ...may });
          notify(`Changed what key ${props.key.name} may do`, "good");
          props.onMade(null);
          return;
        }
        const secret = text("secret");
        const made = await post<NewKey>("/api/new-update-key", { name: text("name"), algorithm: text("algorithm"), ...may, ...(secret ? { secret } : {}) });
        if (secret) notify(`Added the key ${made.name}`, "good");
        props.onMade(secret ? null : { title: `${made.name}.key`, text: made.key_file });
      } catch (e) { setMessage(`Not saved: ${(e as Error).message}`); }
    });
  };
  return (
    <section class="editor" aria-label={props.key ? `Change key ${props.key.name}` : "Add a key"} id="key-form">
      <form onSubmit={submit}>
        <label class="name">Name<input name="name" required autocomplete="off" spellcheck={false} placeholder="laptop" defaultValue={props.key?.name ?? ""} disabled={!!props.key} ref={autofocus(() => !props.key)} /></label>
        <label class="data">Names it may change, each with all below it<input name="allowed" autocomplete="off" spellcheck={false} placeholder="laptop.example.com" defaultValue={props.key?.allowed.join(" ") ?? ""} ref={autofocus(() => !!props.key)} /></label>
        <label class="data">Zones it may copy<input name="transfers" autocomplete="off" spellcheck={false} placeholder="example.com" defaultValue={props.key?.transfers.join(" ") ?? ""} /></label>
        <Show when={!props.key}>
          <label>Algorithm<select name="algorithm"><option>hmac-sha256</option><option>hmac-sha384</option><option>hmac-sha512</option></select></label>
          <label class="data">Secret, if another server made the key<input name="secret" autocomplete="off" spellcheck={false} placeholder="empty: make a new one" /></label>
        </Show>
        <button class="main" disabled={busy()}>{props.key ? "Save" : "Add key"}</button>
        <button type="button" onClick={() => props.onClose()}>Cancel</button>
      </form>
      <Message text={message()} />
    </section>
  );
}

function HostForm(props: { onClose: () => void; onMade: (made: NewHost) => void }) {
  const [message, setMessage] = createSignal("");
  const [busy, run] = createBusy();
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget as HTMLFormElement).get("name")).trim();
    void run(async () => {
      try { props.onMade(await post<NewHost>("/api/new-dynamic-host", { name })); } catch (e) { setMessage(`Not added: ${(e as Error).message}`); }
    });
  };
  return (
    <section class="editor" aria-label="Add a router host">
      <form onSubmit={submit}>
        <label class="data">Name whose address the router sets<input name="name" required autocomplete="off" spellcheck={false} placeholder="home.example.com" ref={autofocus()} /></label>
        <button class="main" disabled={busy()}>Make password</button>
        <button type="button" onClick={() => props.onClose()}>Cancel</button>
      </form>
      <Message text={message()} />
    </section>
  );
}
