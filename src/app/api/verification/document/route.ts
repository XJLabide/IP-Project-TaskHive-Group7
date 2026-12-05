import { NextResponse } from "next/server";
import { requireCapability } from "@/lib/api/response";
import { prisma } from "@/lib/prisma";
import { applyVerificationEvent } from "@/lib/verification/service";
import {
  deleteVerificationDocument,
  isOwnedVerificationUploadPath,
  SupabaseStorageNotConfiguredError,
  supabaseVerificationDocumentId,
  verifySupabaseVerificationUpload,
} from "@/lib/verification/document";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const gate = await requireCapability(request, "start_verification");
  if (gate.response) return gate.response;

  const body = await request.json().catch(() => null) as { consent?: unknown; path?: unknown } | null;
  if (!body || typeof body.path !== "string") {
    return NextResponse.json({ error: "Upload the ID image before submitting verification." }, { status: 400 });
  }
  if (body.consent !== true) {
    return NextResponse.json({ error: "Consent is required to submit your ID for review." }, { status: 422 });
  }
  if (!isOwnedVerificationUploadPath(gate.actor.id, body.path)) {
    return NextResponse.json({ error: "The uploaded image does not belong to this account." }, { status: 403 });
  }

  let document: Awaited<ReturnType<typeof verifySupabaseVerificationUpload>>;
  try {
    document = await verifySupabaseVerificationUpload(gate.actor.id, body.path);
  } catch (error) {
    return NextResponse.json({
      error: error instanceof SupabaseStorageNotConfiguredError
        ? "Secure ID storage is not configured for this deployment."
        : "Secure ID storage is unavailable. Try again later.",
    }, { status: 503 });
  }
  if (!document) return NextResponse.json({ error: "Upload a valid JPG, PNG, or WebP image no larger than 8 MB." }, { status: 415 });

  const result = await applyVerificationEvent(gate.actor.id, { type: "submitted" }, {
    document: { ...document, consentedAt: new Date() },
  });
  if (!result.ok) {
    await deleteVerificationDocument(document.publicId).catch(() => false);
    return NextResponse.json({ error: result.reason, code: result.code }, { status: 409 });
  }

  return NextResponse.json({ data: result.state }, {
    status: 202,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function DELETE(request: Request) {
  const gate = await requireCapability(request, "start_verification");
  if (gate.response) return gate.response;

  const body = await request.json().catch(() => null) as { path?: unknown } | null;
  if (!body || typeof body.path !== "string" || !isOwnedVerificationUploadPath(gate.actor.id, body.path)) {
    return NextResponse.json({ error: "Invalid upload path." }, { status: 400 });
  }

  const publicId = supabaseVerificationDocumentId(body.path);
  const existing = await prisma.taskerVerification.findUnique({
    where: { userId: gate.actor.id },
    select: { idDocumentPublicId: true },
  });
  if (existing?.idDocumentPublicId === publicId) {
    return NextResponse.json({ error: "A submitted verification document cannot be removed this way." }, { status: 409 });
  }

  try {
    await deleteVerificationDocument(publicId);
  } catch {
    return NextResponse.json({ error: "Could not remove the unsubmitted ID image." }, { status: 503 });
  }

  return NextResponse.json({ data: { deleted: true } }, { status: 200 });
}
