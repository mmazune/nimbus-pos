import { useRouter } from "next/router";
import { useState, type FormEvent } from "react";

import { Banner, Button, Text } from "@/components/kit";
import { TextInput } from "@/components/kit/laptop";
import { apiRequest } from "@/lib/api/client";

/**
 * J1 (T15 section 6): forgot password. The API answers the same plain words for every email
 * (no account is confirmed or denied) and sends nothing: no mailer exists yet, and no link or
 * token is answered. So the page says only that, and the one way back in: the manager starts a
 * reset and the person types a new password on the till (complete-on-till).
 */
export function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await apiRequest("/api/auth/forgot-password", { method: "POST", body: { email: email.trim() } });
    } catch {
      // The same words whatever the answer: the page never says whether an account exists.
    } finally {
      setBusy(false);
      setAsked(true);
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-kit-canvas font-kit" data-forgot-password>
      <div className="bg-kit-primary px-kit-20 pb-kit-44 pt-kit-24">
        <Text variant="titleLg" tone="onPrimary" as="h1">Nimbus POS</Text>
        <Text variant="body" tone="onPrimaryMuted">Owner, manager and accountant</Text>
      </div>
      <form
        onSubmit={submit}
        className="mx-kit-16 -mt-kit-24 flex max-w-md flex-col gap-kit-16 self-stretch rounded-kit-card bg-kit-card p-kit-20 shadow-kit-raised sm:mx-auto sm:w-full"
      >
        <Text variant="h" as="h2">Forgot your password</Text>
        {asked ? (
          <div className="flex flex-col gap-kit-12" data-forgot-asked>
            <Banner tone="amber" title="Ask your manager at the till" />
            <Text variant="body">Nothing is sent by email. Your manager starts a password reset for you on Staff, then opens it on the till, and you type your new password there yourself. Nobody else sees it.</Text>
            <Button tone="filled" onClick={() => void router.push("/owner/sign-in")}>Back to sign in</Button>
          </div>
        ) : (
          <>
            <Text variant="body" tone="muted">Type the email you sign in with.</Text>
            <TextInput label="Email" type="email" inputMode="email" autoComplete="username" value={email} onChange={setEmail} size="touch" required />
            <Button tone="filled" type="submit" disabled={busy || !/^\S+@\S+\.\S+$/.test(email.trim())}>
              {busy ? "Sending…" : "Continue"}
            </Button>
            <Button tone="text" onClick={() => void router.push("/owner/sign-in")}>Back to sign in</Button>
          </>
        )}
      </form>
    </main>
  );
}
