import { NextResponse } from "next/server";
import { requireCapability } from "@/lib/api/response";
import {
  createSignedVerificationUpload,
  SupabaseStorageNotConfiguredError,
} from "@/lib/verification/document";
import {
  maxVerificationDocumentBytes,
  normalizeVerificationImageType,
} from "@/lib/verification/storage-config";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const gate = await requireCapability(request, "start_verification");
  if (gate.response) return gate.response;

  const body = await request.json().catch(() => null) as {
    consent?: unknown;
    contentType?: unknown;
    size?: unknown;
  } | null;
  if (!body) return NextResponse.json({ error: "Invalid upload request." }, { status: 400 });
  if (body.consent !== true) {
    return NextResponse.json({ error: "Consent is required to submit your ID for review." }, { status: 422 });
  }

  const contentType = normalizeVerificationImageType(body.contentType);
  if (!contentType) return NextResponse.json({ error: "Upload a valid JPG, PNG, or WebP image." }, { status: 415 });
  if (typeof body.size !== "number" || !Number.isInteger(body.size) || body.size < 1 || body.size > maxVerificationDocumentBytes) {
    return NextResponse.json({ error: "The ID image must be between 1 byte and 8 MB." }, { status: 413 });
  }

  try {
    const upload = await createSignedVerificationUpload(gate.actor.id, contentType);
    return NextResponse.json({ data: upload }, {
      status: 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof SupabaseStorageNotConfiguredError
        ? "Secure ID storage is not configured for this deployment."
        : "Could not prepare secure ID upload. Try again later.",
    }, { status: 503 });
  }
}
