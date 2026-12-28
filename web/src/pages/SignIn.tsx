import { navigate } from "blood-solidjs";
import SignInForm from "../components/SignInForm";
import { Title } from "../components/ui";
import { setSignedOut } from "../lib/session";

/** Shown at whatever address was asked for, which then shows its own page. */
export default function SignIn() {
  return (
    <>
      <Title text="Sign in" />
      <SignInForm hasEnded={false} onSignedIn={() => { setSignedOut(false); return navigate(location.href, { replace: true }); }} />
    </>
  );
}
