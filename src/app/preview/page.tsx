import { AppShell } from "@/components/layout/app-shell";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { ApplicantList } from "@/components/viewer/applicant-list";
import { GateNotice } from "@/components/viewer/gate-notice";
import { ProfileChecklist } from "@/components/viewer/profile-checklist";
import { StatePreview } from "@/components/viewer/state-preview";
import { demoViewers } from "@/lib/viewer/demo";
import { notFound } from "next/navigation";

const gateCodes = [
  "sign_in_required",
  "profile_incomplete",
] as const;

export default function PreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <AppShell
      title="State preview"
      description="Guest gates and profile states, rendered without a backend session."
    >
      <Card>
        <CardContent className="p-5 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
          <p className="font-bold text-zinc-950 dark:text-zinc-50">Prototype preview</p>
          <p className="mt-2">
            This page renders sample account states without changing an account. The state selector only affects this preview page and never authorizes actions.
          </p>
          <p className="mt-2">
            To preview a participant, add <code className="rounded bg-zinc-100 px-1 py-0.5 text-xs dark:bg-zinc-800">?as=participant</code>{" "}
            on this page. The preview identity is ignored everywhere else. Nothing is stored server-side.
          </p>
          <Link className="mt-4 inline-flex min-h-9 items-center rounded-lg border border-zinc-300 bg-white px-3 text-sm font-semibold text-zinc-900 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800" href="/preview/chats?as=verified">
            Preview conversations
          </Link>
          <div className="mt-4 max-w-xs">
            <StatePreview />
          </div>
        </CardContent>
      </Card>

      <section className="mt-8">
        <h2 className="text-xl font-bold tracking-tight">Guest and profile gates</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {gateCodes.map((code) => (
            <GateNotice code={code} key={code} />
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-bold tracking-tight">Basic profile</h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          A signed-in account that has verified email but still needs the 18+ attestation.
        </p>
        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          <ProfileChecklist viewer={demoViewers.incomplete} />
          <ProfileChecklist viewer={demoViewers.participant} />
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-bold tracking-tight">Poster view of applicants</h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Posters can compare submitted applications.
        </p>
        <div className="mt-4 max-w-2xl">
          <ApplicantList />
        </div>
      </section>
    </AppShell>
  );
}
