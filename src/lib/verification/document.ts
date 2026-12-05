import "server-only";

import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { v2 as cloudinary } from "cloudinary";
import {
  maxVerificationDocumentBytes,
  normalizeVerificationImageType,
  verificationImageFormat,
  verificationStorageBucket,
  type VerificationImageFormat,
} from "./storage-config";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const supabaseDocumentPrefix = "supabase:";
let supabaseStorageClient: SupabaseClient | null = null;

export class SupabaseStorageNotConfiguredError extends Error {
  constructor() {
    super("Supabase Storage is not configured for this deployment.");
    this.name = "SupabaseStorageNotConfiguredError";
  }
}

function getSupabaseStorageClient(): SupabaseClient {
  if (supabaseStorageClient) return supabaseStorageClient;

  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) throw new SupabaseStorageNotConfiguredError();

  supabaseStorageClient = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return supabaseStorageClient;
}

function extensionForImageType(contentType: ReturnType<typeof normalizeVerificationImageType>) {
  if (contentType === "image/jpeg") return "jpg";
  if (contentType === "image/png") return "png";
  if (contentType === "image/webp") return "webp";
  return null;
}

export function isOwnedVerificationUploadPath(userId: string, path: string): boolean {
  const [ownerId, filename, ...extraSegments] = path.split("/");
  return ownerId === userId
    && extraSegments.length === 0
    && /^[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(filename ?? "");
}

export function supabaseVerificationDocumentId(path: string): string {
  return `${supabaseDocumentPrefix}${path}`;
}

export async function createSignedVerificationUpload(
  userId: string,
  rawContentType: unknown,
): Promise<{ path: string; token: string; contentType: string }> {
  const contentType = normalizeVerificationImageType(rawContentType);
  const extension = extensionForImageType(contentType);
  if (!contentType || !extension) throw new Error("Upload a valid JPG, PNG, or WebP image.");

  const path = `${userId}/${randomUUID()}.${extension}`;
  const { data, error } = await getSupabaseStorageClient()
    .storage
    .from(verificationStorageBucket)
    .createSignedUploadUrl(path, { upsert: false });

  if (error || !data?.token) throw error ?? new Error("Could not create a signed upload URL.");
  return { path, token: data.token, contentType };
}

export async function verifySupabaseVerificationUpload(
  userId: string,
  path: string,
): Promise<{ publicId: string; format: VerificationImageFormat; uploadedAt: Date } | null> {
  if (!isOwnedVerificationUploadPath(userId, path)) return null;

  const { data, error } = await getSupabaseStorageClient()
    .storage
    .from(verificationStorageBucket)
    .download(path);
  if (error || !data) return null;

  const bytes = new Uint8Array(await data.arrayBuffer());
  if (bytes.length === 0 || bytes.length > maxVerificationDocumentBytes) return null;

  const format = verificationImageFormat(bytes);
  if (!format || path.split(".").at(-1)?.toLowerCase() !== format) return null;

  return {
    publicId: supabaseVerificationDocumentId(path),
    format,
    uploadedAt: new Date(),
  };
}

export async function verificationDocumentUrl(publicId: string, format: string): Promise<string> {
  if (publicId.startsWith(supabaseDocumentPrefix)) {
    const path = publicId.slice(supabaseDocumentPrefix.length);
    const { data, error } = await getSupabaseStorageClient()
      .storage
      .from(verificationStorageBucket)
      .createSignedUrl(path, 60);
    if (error || !data?.signedUrl) throw error ?? new Error("Could not create a private document URL.");
    return data.signedUrl;
  }

  // Keep legacy Cloudinary documents readable while existing records remain.
  return cloudinary.utils.private_download_url(publicId, format, {
    type: "authenticated",
    resource_type: "image",
    expires_at: Math.floor(Date.now() / 1000) + 60,
  });
}

export async function deleteVerificationDocument(publicId: string) {
  if (publicId.startsWith(supabaseDocumentPrefix)) {
    const path = publicId.slice(supabaseDocumentPrefix.length);
    const { error } = await getSupabaseStorageClient()
      .storage
      .from(verificationStorageBucket)
      .remove([path]);
    if (error) throw error;
    return true;
  }

  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: "image",
    type: "authenticated",
    invalidate: true,
  });
  return result.result === "ok" || result.result === "not found";
}
