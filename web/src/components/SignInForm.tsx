import { createSignal } from "solid-js";
import { createBusy, post } from "../lib/api";
import { autofocus, Message } from "./ui";

export default function SignInForm(props: { hasEnded: boolean; onSignedIn: () => Promise<unknown> }) {
  const [message, setMessage] = createSignal<string>(() => (props.hasEnded ? "Your session has ended. Sign in to go on; what you typed is still there." : ""));
  const [busy, run] = createBusy();
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const values = new FormData(form);
    void run(async () => {
      try { await post("/api/sign-in", { user: String(values.get("user")).trim(), password: values.get("password") }); }
      catch (e) { setMessage(`Not signed in: ${(e as Error).message}`); return; }
      finally { (form.elements.namedItem("password") as HTMLInputElement).value = ""; }
      setMessage("");
      await props.onSignedIn();
    });
  };
  return (
    <main class="sign-in">
      <h1>Sign in</h1>
      <form onSubmit={submit}>
        <label>User name<input name="user" defaultValue="admin" required autocomplete="username" spellcheck={false} /></label>
        <label>Password<input name="password" type="password" required autocomplete="current-password" ref={autofocus()} /></label>
        <button class="main" disabled={busy()}>Sign in</button>
      </form>
      <Message text={message()} />
    </main>
  );
}
