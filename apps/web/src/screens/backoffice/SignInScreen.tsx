import { useRouter } from "next/router";
import { useState, type FormEvent } from "react";

import { Banner, Button, Text } from "@/components/kit";
import { TextInput } from "@/components/kit/laptop";
import { useAuth } from "@/lib/auth/AuthProvider";
import { backOfficeRole, TODAY_PATH } from "@/lib/backoffice/role";
import { boError } from "@/lib/backoffice/api";

/**
 * Sign-in for the back office on a laptop or a phone: the owner, the accountant
 * and the manager each land on their own Today. Touch roles are sent to the
 * terminal sign-in. (T10 decision 3: the terminal sign-in page is the touch screens' own.)
 */
export function SignInScreen() {
  const auth = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const me = await auth.loginWithPassword(email.trim(), password);
      const role = backOfficeRole(me);
      if (!role) {
        auth.clearSession();
        setError("Your screens are on the terminal. Sign in there with your PIN.");
        return;
      }
      window.location.replace(TODAY_PATH[role]);
    } catch (err) {
      setPassword("");
      setError(boError(err, "That email and password did not match. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-kit-canvas font-kit">
      <div className="bg-kit-primary px-kit-20 pb-kit-44 pt-kit-24">
        <Text variant="titleLg" tone="onPrimary" as="h1">Nimbus POS</Text>
        <Text variant="body" tone="onPrimaryMuted">Owner, manager and accountant</Text>
      </div>
      <form
        onSubmit={submit}
        className="mx-kit-16 -mt-kit-24 flex max-w-md flex-col gap-kit-16 self-stretch rounded-kit-card bg-kit-card p-kit-20 shadow-kit-raised sm:mx-auto sm:w-full"
      >
        <Text variant="h" as="h2">Sign in</Text>
        {error ? <Banner tone="red" title={error} /> : null}
        <TextInput label="Email" type="email" inputMode="email" autoComplete="username" value={email} onChange={setEmail} size="touch" required />
        <TextInput label="Password" type="password" autoComplete="current-password" value={password} onChange={setPassword} size="touch" required />
        <Button tone="filled" type="submit" disabled={busy || !email || !password}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
        <Button tone="text" onClick={() => void router.push("/owner/forgot-password")}>Forgot your password?</Button>
        <Button tone="text" onClick={() => void router.push("/login")}>Sign in on a terminal instead</Button>
      </form>
    </main>
  );
}

