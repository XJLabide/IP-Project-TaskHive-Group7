"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Mail, UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/field";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { GateNotice } from "@/components/viewer/gate-notice";
import { ProfileChecklist } from "@/components/viewer/profile-checklist";
import { AgeAttestationForm } from "@/components/viewer/age-attestation-form";
import { ProfilePictureForm } from "@/components/viewer/profile-picture-form";
import { ProfileNameForm } from "@/components/viewer/profile-name-form";
import { useViewer } from "@/components/viewer/viewer-provider";

export default function ProfilePage() {
  const { viewer, isPreview } = useViewer();

  if (!viewer.signedIn) {
    return (
      <AppShell title="Profile" description="Your profile and marketplace eligibility.">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <GateNotice code="sign_in_required" />
          <Card>
            <CardContent className="grid gap-3 p-5 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
              <p className="font-bold text-zinc-950 dark:text-zinc-50">Why this page is private</p>
              <p>
                Account pages hold private profile details. Guests can browse public tasks, but
                TaskHive does not render account data until you sign in.
              </p>
            </CardContent>
          </Card>
        </div>
      </AppShell>
    );
  }

  const emailDone = viewer.emailVerified;
  const renderNameRow = (avatar?: React.ReactNode) => (
    <ContactRow
      avatar={avatar}
      done={viewer.displayName !== null}
      icon={<UserRound className="h-4 w-4" />}
      label="Name"
      value={viewer.displayName ?? "Not added"}
    />
  );

  return (
    <AppShell title="Profile" description="Your profile and marketplace eligibility.">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid gap-6">
          <ProfileChecklist viewer={viewer} />
          {viewer.missingProfileFields.includes("18+ attestation") ? <AgeAttestationForm /> : null}
        </div>

        <aside className="grid content-start gap-4">
          <Card id="contact-details">
            <CardContent className="grid gap-4 p-5 sm:p-6">
              <h2 className="text-xs font-semibold uppercase tracking-[0.15em] text-[#D19300] dark:text-[#FFD50D]">
                Contact details
              </h2>
              {isPreview ? renderNameRow() : (
                <ProfilePictureForm image={viewer.profileImage} renderNameRow={renderNameRow} />
              )}
              {!isPreview && viewer.displayName ? <EditName displayName={viewer.displayName} /> : null}
              <ContactRow
                done={emailDone}
                icon={<Mail className="h-4 w-4" />}
                label="Email"
                value={emailDone ? "Verified" : "Verification needed"}
              />
              {!viewer.displayName ? <ProfileNameForm /> : null}
              {!emailDone ? (
                <Button asChild className="w-full" size="sm" variant="outline">
                  <Link href="/verify-email">Verify email</Link>
                </Button>
              ) : null}
              <p className="text-xs leading-5 text-zinc-500 dark:text-zinc-400">
                Posting and applying unlock when your name, verified email, and 18+ attestation are
                complete.
              </p>
            </CardContent>
          </Card>

        </aside>
      </div>
    </AppShell>
  );
}

function EditName({ displayName }: { displayName: string | null }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setError("Enter a name with at least two characters.");
      return;
    }

    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/users/me", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: trimmedName }),
      });
      if (!response.ok) {
        setError("Could not save your name. Please try again.");
        return;
      }
      setEditing(false);
      router.refresh();
    } catch {
      setError("Could not save your name. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  if (!editing) {
    return (
      <Button
        className="w-fit"
        onClick={() => {
          setName(displayName ?? "");
          setError("");
          setEditing(true);
        }}
        size="sm"
        type="button"
        variant="outline"
      >
        Edit name
      </Button>
    );
  }

  return (
    <form aria-busy={pending} className="grid gap-2" onSubmit={saveName}>
      <label className="grid gap-1 text-sm font-medium">
        Full name
        <input
          aria-describedby={error ? "profile-name-error" : undefined}
          aria-invalid={error ? true : undefined}
          autoComplete="name"
          className={fieldClass}
          disabled={pending}
          onChange={(event) => setName(event.target.value)}
          required
          value={name}
        />
      </label>
      {error ? (
        <p className="text-sm text-[#a01a26] dark:text-[#F04452]" id="profile-name-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button disabled={pending} size="sm" type="submit">
          {pending ? "Saving…" : "Save name"}
        </Button>
        <Button disabled={pending} onClick={() => setEditing(false)} size="sm" type="button" variant="outline">
          Cancel
        </Button>
      </div>
    </form>
  );
}

function ContactRow({
  avatar,
  done,
  icon,
  label,
  value,
}: {
  avatar?: React.ReactNode;
  done: boolean;
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3">
      {avatar ?? (
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
          {icon}
        </span>
      )}
      <div className="min-w-0">
        <p className="text-xs text-zinc-400">{label}</p>
        <p className="truncate text-sm font-semibold">{value}</p>
      </div>
      {done ? (
        <Badge className="ml-auto border-[#75D333]/40 bg-[#75D333]/15 text-[#2f6b12] dark:text-[#75D333]">
          <Check className="mr-1 h-3 w-3" /> Done
        </Badge>
      ) : (
        <Badge className="ml-auto">Needed</Badge>
      )}
    </div>
  );
}
