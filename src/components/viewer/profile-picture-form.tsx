"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { Pencil, UserRound } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { fieldClass } from "@/components/ui/field";

const supportedTypes = ["image/jpeg", "image/png", "image/webp"];
const maxFileSize = 5 * 1024 * 1024;

async function preparePicture(file: File) {
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;

    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image preparation failed");

    const side = Math.min(image.width, image.height);
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(
      image,
      (image.width - side) / 2,
      (image.height - side) / 2,
      side,
      side,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    image.close();
  }
}

export function ProfilePictureForm({ image, renderNameRow }: {
  image: string | null;
  renderNameRow: (avatar: ReactNode) => ReactNode;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const picture = preview ?? image;

  async function chooseFile(file: File | undefined) {
    setError("");
    setPreview(null);
    if (!file) return;
    if (!supportedTypes.includes(file.type) || file.size > maxFileSize) {
      setError("Choose a JPG, PNG, or WebP image up to 5 MB.");
      return;
    }

    setPending(true);
    try {
      setPreview(await preparePicture(file));
    } catch {
      setError("Could not open that image. Try another file.");
    } finally {
      setPending(false);
    }
  }

  async function savePicture(nextImage: string | null) {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/users/me", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ image: nextImage }),
      });
      if (!response.ok) throw new Error("Profile picture update failed");
      setPreview(null);
      setEditing(false);
      router.refresh();
    } catch {
      setError("Could not save your profile picture. Please try again.");
    } finally {
      setPending(false);
    }
  }

  const avatar = (
    <div className="relative h-14 w-14 shrink-0">
      {picture ? (
        <Image alt="Profile picture" className="h-full w-full rounded-full object-cover" height={56} src={picture} unoptimized width={56} />
      ) : (
        <div aria-hidden="true" className="grid h-full w-full place-items-center rounded-full bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
          <UserRound className="h-6 w-6" />
        </div>
      )}
      <Button
        aria-expanded={editing}
        aria-label="Edit profile picture"
        className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full p-0 shadow-sm"
        disabled={pending}
        onClick={() => {
          setPreview(null);
          setError("");
          setEditing(!editing);
        }}
        size="sm"
        type="button"
        variant="outline"
      >
        <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
      </Button>
    </div>
  );

  return (
    <div className="grid min-w-0 gap-4">
      {renderNameRow(avatar)}
      {editing ? (
        <form aria-busy={pending} className="grid gap-3" onSubmit={(event) => {
          event.preventDefault();
          if (preview && !pending) void savePicture(preview);
        }}>
          <label className="grid min-w-0 gap-1 text-sm font-medium">
            Choose an image
            <input
              accept={supportedTypes.join(",")}
              className={fieldClass}
              disabled={pending}
              onChange={(event) => void chooseFile(event.target.files?.[0])}
              type="file"
            />
            <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">JPG, PNG, or WebP up to 5 MB</span>
          </label>
          {error ? <p className="text-sm text-red-700 dark:text-red-400" role="alert">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button disabled={!preview || pending} size="sm" type="submit">Save picture</Button>
            <Button disabled={pending} onClick={() => {
              setPreview(null);
              setError("");
              setEditing(false);
            }} size="sm" type="button" variant="outline">Cancel</Button>
            {image ? (
              <Button disabled={pending} onClick={() => void savePicture(null)} size="sm" type="button" variant="ghost">Remove picture</Button>
            ) : null}
          </div>
        </form>
      ) : null}
    </div>
  );
}
