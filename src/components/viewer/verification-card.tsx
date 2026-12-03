"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { BadgeCheck, FileWarning, ShieldCheck, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { prepareIdImageForUpload } from "@/lib/verification/prepare-id-image";
import { verificationSummary, type VerificationTone } from "@/lib/viewer/presentation";
import type { ViewerSnapshot } from "@/lib/viewer/presentation";

const toneClass: Record<VerificationTone, string> = {
  positive: "border-[#75D333]/40 bg-[#75D333]/15 text-[#2f6b12] dark:text-[#75D333]",
  pending: "border-[#FFC800]/40 bg-[#FFD50D]/25 text-zinc-800 dark:bg-[#FFC800]/15 dark:text-zinc-100",
  negative: "border-[#F04452]/40 bg-[#F04452]/10 text-[#a01a26] dark:text-[#F04452]",
  neutral: "",
};

type VerificationCardProps = {
  viewer: ViewerSnapshot;
  interactive?: boolean;
  onStartVerification?: (file: File) => void | Promise<boolean | string>;
  onSubmitAppeal?: (note: string) => void | Promise<boolean>;
};

/** The single verification surface: state, consequence, and the one available next step. */
export function VerificationCard({
  viewer,
  interactive = true,
  onStartVerification,
  onSubmitAppeal,
}: VerificationCardProps) {
  const summary = verificationSummary({
    status: viewer.verification,
    appealCount: viewer.appealCount,
  });
  const [note, setNote] = useState("");
  const [idImage, setIdImage] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const idImageInputRef = useRef<HTMLInputElement>(null);

  function selectIdImage(event: ChangeEvent<HTMLInputElement>) {
    setIdImage(event.currentTarget.files?.[0] ?? null);
    setConsent(false);
    setError("");
  }

  function removeIdImage() {
    setIdImage(null);
    setConsent(false);
    setError("");
    if (idImageInputRef.current) idImageInputRef.current.value = "";
  }

  async function handleStart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!idImage) {
      setError("Choose one clear photo of a valid, unexpired government-issued ID.");
      return;
    }
    if (!consent) {
      setError("Consent is required to submit your ID for Admin review.");
      return;
    }
    setError("");
    setUploading(true);
    try {
      const uploadImage = await prepareIdImageForUpload(idImage);
      const result = await onStartVerification?.(uploadImage);
      if (typeof result === "string") {
        setError(result);
      } else if (result === false) {
        setError("Could not submit your ID. Check your connection and try again.");
      }
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Could not submit your ID. Check your connection and try again.");
    } finally {
      setUploading(false);
    }
  }

  async function handleAppeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!interactive) return;
    if (note.trim().length < 10) {
      setError("Describe what the Admin should review in at least 10 characters.");
      return;
    }
    setError("");
    setSubmitted(true);
    const ok = await onSubmitAppeal?.(note.trim());
    if (ok === false) {
      setSubmitted(false);
      setError("Could not submit the appeal. Check your connection and try again.");
    }
  }

  return (
    <Card id="verification">
      <CardContent className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#D19300] dark:text-[#FFD50D]">
              Tasker verification
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-tight">Identity check</h2>
          </div>
          <Badge className={toneClass[summary.tone]}>{summary.label}</Badge>
        </div>

        <p className="mt-4 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
          {summary.description}
        </p>

        {viewer.verification === "not_started" ? (
          <form className="mt-4 grid gap-3" onSubmit={(event) => void handleStart(event)}>
            <label className="grid gap-2 text-sm font-medium">
              Upload one photo of a valid, unexpired government-issued ID
              <input
                accept="image/jpeg,image/jpg,.jpg,.jpeg,image/png,.png,image/webp,.webp"
                className="block w-full cursor-pointer rounded-lg border border-zinc-300 bg-white p-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-zinc-100 file:px-3 file:py-2 file:text-sm file:font-semibold dark:border-zinc-700 dark:bg-zinc-950 dark:file:bg-zinc-800"
                disabled={!interactive || uploading}
                onChange={selectIdImage}
                required
                ref={idImageInputRef}
                type="file"
              />
              <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">JPG, PNG, or WebP · up to 8 MB. Larger images are optimized on your device before upload.</span>
            </label>
            {idImage ? (
              <div className="flex min-w-0 items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-900">
                <p className="min-w-0 flex-1 truncate text-xs text-zinc-600 dark:text-zinc-300" title={idImage.name}>
                  {idImage.name}
                </p>
                <Button
                  aria-label="Remove attached ID image"
                  className="shrink-0"
                  disabled={uploading}
                  onClick={removeIdImage}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  <X aria-hidden="true" className="h-4 w-4" />
                </Button>
              </div>
            ) : null}
            <label className="flex items-start gap-2 text-xs leading-5 text-zinc-600 dark:text-zinc-300">
              <input checked={consent} className="mt-1 accent-[#D19300]" disabled={!interactive || uploading} onChange={(event) => setConsent(event.target.checked)} type="checkbox" />
              <span>I consent to TaskHive storing this ID image for verification review and showing it to authorized Admins. The image will be deleted after an Admin decides.</span>
            </label>
            <Button className="w-fit" disabled={!interactive || uploading} size="sm" type="submit">
              <BadgeCheck className="h-4 w-4" />{uploading ? "Submitting ID…" : "Submit for verification"}
            </Button>
          </form>
        ) : null}

        {error && !viewer.canAppeal ? (
          <p className="mt-2 text-sm font-semibold text-[#a01a26] dark:text-[#F04452]" role="alert">
            {error}
          </p>
        ) : null}

        {viewer.canAppeal ? (
          <form className="mt-5 grid gap-3" id="appeal" onSubmit={handleAppeal}>
            <label className="grid gap-2 text-sm font-semibold">
              Appeal to Admin
              <textarea
                aria-describedby="appeal-help"
                className="min-h-28 rounded-xl border border-zinc-200 bg-white p-3 text-sm font-normal outline-none focus-visible:border-[#D19300] focus-visible:ring-2 focus-visible:ring-[#FFD50D] dark:border-zinc-700 dark:bg-zinc-900 dark:focus-visible:border-[#FFD50D]"
                onChange={(event) => setNote(event.target.value)}
                placeholder="Explain why the rejection should be reviewed."
                readOnly={!interactive}
                value={note}
              />
            </label>
            <p className="text-xs text-zinc-500 dark:text-zinc-400" id="appeal-help">
              You get one appeal. An Admin reviews it within two business days.
            </p>
            {error ? (
              <p className="text-sm font-semibold text-[#a01a26] dark:text-[#F04452]" role="alert">
                {error}
              </p>
            ) : null}
            <Button className="w-fit" disabled={!interactive} size="sm" type="submit">
              Submit appeal
            </Button>
          </form>
        ) : null}

        {submitted || (viewer.verification === "rejected" && viewer.appealCount > 0) ? (
          <p className="mt-4 rounded-xl bg-zinc-50 p-3 text-sm text-zinc-600 dark:bg-zinc-800/60 dark:text-zinc-300">
            {submitted
              ? "Appeal submitted. You can keep browsing while an Admin reviews it."
              : "Your one appeal is with an Admin. Bidding and assignment stay closed until it is decided."}
          </p>
        ) : null}

        <div className="mt-5 flex gap-3 rounded-xl border border-zinc-200 p-3 text-sm leading-6 text-zinc-600 dark:border-zinc-800 dark:text-zinc-300">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#D19300] dark:text-[#FFD50D]" />
          <div>
            <p className="font-semibold">Your ID is private to verification review.</p>
            <p className="mt-1">
              Only authorized Admins can open the image. TaskHive deletes it after a decision and
              stores the verification result and any appeal you write here.
            </p>
          </div>
        </div>

        {viewer.verification === "rejected" && viewer.appealCount > 0 ? (
          <p className="mt-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">
            <FileWarning className="h-3.5 w-3.5" /> Browse-only until the appeal is decided
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
