export const verificationStorageBucket = "tasker-verification";
export const maxVerificationDocumentBytes = 8 * 1024 * 1024;

export const verificationImageTypes = ["image/jpeg", "image/png", "image/webp"] as const;
export type VerificationImageType = (typeof verificationImageTypes)[number];
export type VerificationImageFormat = "jpg" | "png" | "webp";

export function normalizeVerificationImageType(value: unknown): VerificationImageType | null {
  if (value === "image/jpg") return "image/jpeg";
  return verificationImageTypes.includes(value as VerificationImageType)
    ? (value as VerificationImageType)
    : null;
}

export function verificationImageFormat(bytes: Uint8Array): VerificationImageFormat | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (bytes.subarray(0, 8).join(",") === "137,80,78,71,13,10,26,10") return "png";
  if (bytes.length >= 12 && new TextDecoder().decode(bytes.subarray(0, 4)) === "RIFF" && new TextDecoder().decode(bytes.subarray(8, 12)) === "WEBP") return "webp";
  return null;
}
