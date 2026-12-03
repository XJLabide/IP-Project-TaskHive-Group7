import { normalizeVerificationImageType } from "./storage-config";

const maxSourceImageBytes = 8 * 1024 * 1024;

export function prepareIdImageForUpload(file: File): File {
  if (file.size === 0) throw new Error("Choose a non-empty ID image.");
  if (file.size > maxSourceImageBytes) throw new Error("ID image must be 8 MB or smaller.");

  const contentType = normalizeVerificationImageType(file.type) ?? normalizeImageTypeFromName(file.name);
  if (!contentType) throw new Error("Choose a JPG, PNG, or WebP image.");
  if (file.type === contentType) return file;

  return new File([file], file.name, { type: contentType, lastModified: file.lastModified });
}

function normalizeImageTypeFromName(name: string) {
  const extension = name.split(".").pop()?.toLowerCase();
  if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
  if (extension === "png") return "image/png";
  if (extension === "webp") return "image/webp";
  return null;
}
