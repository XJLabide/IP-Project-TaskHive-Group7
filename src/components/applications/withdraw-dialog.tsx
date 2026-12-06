"use client";

import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";

/**
 * `showModal`/`close` are not implemented in every test environment, so fall
 * back to toggling the `open` attribute when the methods are unavailable.
 */
function openDialog(dialog: HTMLDialogElement) {
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
}

function closeDialog(dialog: HTMLDialogElement) {
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
}

export function WithdrawDialog({
  open,
  taskTitle,
  busy,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  taskTitle: string | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) openDialog(dialog);
    else if (!open && dialog.open) closeDialog(dialog);
  }, [open]);

  return (
    <dialog
      aria-describedby={descriptionId}
      aria-labelledby={titleId}
      aria-modal="true"
      className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-zinc-200 bg-white p-0 text-zinc-950 shadow-2xl backdrop:bg-black/60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
      ref={dialogRef}
    >
      <div className="grid gap-5 p-6">
        <div className="grid gap-2">
          <h2 className="text-lg font-semibold" id={titleId}>
            Withdraw this application?
          </h2>
          <p
            className="text-sm leading-6 text-zinc-600 dark:text-zinc-300"
            id={descriptionId}
          >
            {taskTitle
              ? `Your application to “${taskTitle}” will be withdrawn.`
              : "Your application will be withdrawn."}{" "}
            You can apply again while the task is still open.
          </p>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            autoFocus
            disabled={busy}
            onClick={onCancel}
            type="button"
            variant="outline"
          >
            Keep application
          </Button>
          <Button disabled={busy} onClick={onConfirm} type="button">
            {busy ? "Withdrawing…" : "Withdraw application"}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
