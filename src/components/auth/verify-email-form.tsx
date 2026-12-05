"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check } from "lucide-react";
import { applyActionCode, onAuthStateChanged, reload, sendEmailVerification, type User } from "firebase/auth";
import { establishServerSession } from "@/lib/auth/client";
import { getFirebaseClientAuth, isFirebaseClientConfigured } from "@/lib/auth/firebase-client";
import { describeAuthError } from "@/lib/auth/messages";
import { Button } from "@/components/ui/button";

export function VerifyEmailForm() {
  const searchParams = useSearchParams();
  const mode = searchParams.get("mode");
  const actionCodeFromUrl = searchParams.get("oobCode") ?? "";
  const verificationCompleteFromLink = searchParams.get("verificationComplete") === "1";
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [pending, setPending] = useState(Boolean(actionCodeFromUrl) || verificationCompleteFromLink);
  const [verificationInProgress, setVerificationInProgress] = useState(Boolean(actionCodeFromUrl) || verificationCompleteFromLink);
  const [sent, setSent] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");
  const [sessionRefreshError, setSessionRefreshError] = useState("");
  const handledVerification = useRef(false);

  useEffect(() => {
    if (!isFirebaseClientConfigured()) return;
    const auth = getFirebaseClientAuth();
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const hasActionCode = mode === "verifyEmail" && Boolean(actionCodeFromUrl);
    if (!isFirebaseClientConfigured() || !authReady) return;
    if (!hasActionCode && !verificationCompleteFromLink) return;
    if (handledVerification.current) return;

    handledVerification.current = true;
    let active = true;

    void (async () => {
      let actionWasApplied = false;
      try {
        if (hasActionCode) {
          await applyActionCode(getFirebaseClientAuth(), actionCodeFromUrl);
          actionWasApplied = true;
        }
        if (!active) return;

        const currentUser = getFirebaseClientAuth().currentUser;
        let emailIsVerified = actionWasApplied;

        if (currentUser) {
          try {
            await reload(currentUser);
            emailIsVerified = emailIsVerified || currentUser.emailVerified;
            if (currentUser.emailVerified) {
              await establishServerSession(currentUser, true);
              if (!active) return;
              setUser(currentUser);
              setSessionRefreshError("");
            } else if (actionWasApplied) {
              setSessionRefreshError("Your email is verified, but TaskHive couldn't refresh your account yet. Return to the dashboard and reload to see the update.");
            }
          } catch {
            if (!emailIsVerified) throw new Error("We couldn't confirm that your email is verified in this browser.");
            if (!active) return;
            setSessionRefreshError("Your email is verified, but TaskHive couldn't refresh your session. Return to the dashboard and reload to see the update.");
          }
        }

        if (!active) return;
        setPending(false);
        setVerificationInProgress(false);
        if (!emailIsVerified) {
          setError("We couldn't confirm that your email is verified in this browser. Return to TaskHive and refresh your verification status.");
          return;
        }
        setVerified(true);
        setError("");
      } catch (verificationError: unknown) {
        if (!active) return;
        setPending(false);
        setVerificationInProgress(false);
        setError(describeAuthError(verificationError as { code?: string; message?: string }, "email"));
      } finally {
        if (active) window.history.replaceState(null, "", window.location.pathname);
      }
    })();

    return () => {
      active = false;
    };
  }, [actionCodeFromUrl, authReady, mode, verificationCompleteFromLink]);

  async function handleResend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!user) {
      setError("Sign in to resend the verification email.");
      return;
    }

    setPending(true);
    try {
      await sendEmailVerification(user, {
        url: `${window.location.origin}/verify-email?verificationComplete=1`,
        handleCodeInApp: false,
      });
      setSent(true);
    } catch (sendError) {
      setError(describeAuthError(sendError as { code?: string; message?: string }, "email"));
    } finally {
      setPending(false);
    }
  }

  if (!isFirebaseClientConfigured()) {
    return <p className="text-sm text-zinc-600 dark:text-zinc-400">Firebase Authentication is not configured for this deployment.</p>;
  }

  if (!authReady) {
    return <p className="text-sm text-zinc-500" role="status">Checking your account…</p>;
  }

  if (verified) {
    return (
      <VerificationSuccessModal sessionRefreshError={sessionRefreshError} />
    );
  }

  if (pending && verificationInProgress) {
    return <p className="text-sm text-zinc-500" role="status">Verifying your email…</p>;
  }

  if (!user) {
    return (
      <div className="grid gap-3">
        {error ? <p className="rounded-lg bg-[#F04452]/10 p-3 text-sm text-[#a01a26] dark:text-[#F04452]" role="alert">{error}</p> : null}
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Sign in first, then resend the verification email from this page.</p>
        <Button asChild><Link href="/login">Sign in</Link></Button>
      </div>
    );
  }

  if (sent) {
    return (
      <div className="grid gap-3" role="status">
        <p className="rounded-lg bg-[#75D333]/15 p-3 text-sm text-zinc-700 dark:text-zinc-200">
          Verification link sent to <strong>{user.email}</strong>. Open it to verify your address.
        </p>
        <Button onClick={() => setSent(false)} type="button" variant="outline">Send again</Button>
      </div>
    );
  }

  return (
    <form className="grid gap-4" method="post" onSubmit={handleResend}>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">Send a new verification link to <strong>{user.email}</strong>.</p>
      {error ? <p className="rounded-lg bg-[#F04452]/10 p-3 text-sm text-[#a01a26] dark:text-[#F04452]" role="alert">{error}</p> : null}
      <Button disabled={pending} type="submit">{pending ? "Sending…" : "Send verification link"}</Button>
    </form>
  );
}

function VerificationSuccessModal({ sessionRefreshError }: { sessionRefreshError: string }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dismissed && dialog && !dialog.open) dialog.showModal();
  }, [dismissed]);

  return (
    <>
      <div className="grid gap-3" role="status">
        <p className="rounded-lg bg-[#75D333]/15 p-3 text-sm text-zinc-700 dark:text-zinc-200">
          Your email is verified.
        </p>
        {sessionRefreshError ? (
          <p className="rounded-lg border border-[#F04452]/40 bg-[#F04452]/10 p-3 text-sm font-medium text-[#a01a26] dark:text-[#F04452]" role="alert">
            {sessionRefreshError}
          </p>
        ) : null}
      </div>

      <dialog
        aria-labelledby="verification-success-title"
        aria-modal="true"
        className="fixed inset-0 z-50 m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-zinc-200 bg-white p-0 text-zinc-950 shadow-2xl backdrop:bg-zinc-950/60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
        onClose={() => {
          setDismissed(true);
          router.replace("/dashboard");
        }}
        ref={dialogRef}
      >
        <div className="grid gap-4 p-6">
          <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-full bg-[#75D333]/15 text-[#2f6b12] dark:text-[#75D333]">
            <Check className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-semibold" id="verification-success-title">Email verified</h2>
            <p className="mt-1 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
              {sessionRefreshError ? "Your email is verified." : "Your email is verified and your account status is updated."}
            </p>
          </div>
          {sessionRefreshError ? (
            <p className="rounded-lg border border-[#F04452]/40 bg-[#F04452]/10 p-3 text-sm font-medium text-[#a01a26] dark:text-[#F04452]" role="alert">
              {sessionRefreshError}
            </p>
          ) : null}
          <Button autoFocus className="w-full" onClick={() => dialogRef.current?.close()} type="button">
            Done
          </Button>
        </div>
      </dialog>
    </>
  );
}
