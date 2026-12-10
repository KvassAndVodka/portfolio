"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { FaXmark } from "react-icons/fa6";

type UnsavedChangesDialogProps = Readonly<{
  saving: boolean;
  onSaveAndLeave: () => void;
  onDiscard: () => void;
  onStay: () => void;
}>;

/**
 * Confirmation modal shown when navigating away from the post editor with unsaved edits.
 */
export default function UnsavedChangesDialog({ saving, onSaveAndLeave, onDiscard, onStay }: UnsavedChangesDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleBackdropClick = (event: MouseEvent) => {
      if (event.target === dialog && !saving) onStay();
    };
    dialog.addEventListener("click", handleBackdropClick);
    return () => dialog.removeEventListener("click", handleBackdropClick);
  }, [saving, onStay]);

  return (
    <dialog
      ref={dialogRef}
      className="admin-modal media-sheet flex w-[min(100%-2rem,30rem)] flex-col overflow-hidden"
      aria-labelledby="unsaved-changes-title"
      aria-describedby="unsaved-changes-description"
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onStay();
      }}
    >
      <header className="flex items-start justify-between gap-4 px-6 pt-6">
        <div>
          <p className="admin-label text-[var(--postcard-rust)]">Unsaved changes</p>
          <h3 id="unsaved-changes-title" className="mt-2 text-[1.75rem] font-[620] leading-none tracking-[-0.035em]">
            Save before leaving<span className="text-[var(--postcard-orange)]">.</span>
          </h3>
        </div>
        <button
          type="button"
          onClick={onStay}
          disabled={saving}
          className="admin-icon-button -mr-2 -mt-2 disabled:opacity-60"
          aria-label="Keep editing"
        >
          <FaXmark aria-hidden="true" />
        </button>
      </header>

      <p id="unsaved-changes-description" className="px-6 py-5 text-sm leading-[1.65] text-[var(--postcard-muted)]">
        You have edits that haven&apos;t been saved yet. Save them before switching pages, or discard them to leave right away.
      </p>

      <footer className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--line)] px-6 py-5">
        <button
          type="button"
          onClick={onDiscard}
          disabled={saving}
          className="admin-button-secondary mr-auto !border-[var(--admin-danger)] !text-[var(--admin-danger)] disabled:opacity-60"
        >
          Discard changes
        </button>
        <button
          type="button"
          onClick={onStay}
          disabled={saving}
          className="admin-button-secondary disabled:opacity-60"
        >
          Keep editing
        </button>
        <button
          type="button"
          onClick={onSaveAndLeave}
          disabled={saving}
          aria-busy={saving}
          className="admin-button-primary disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save & leave"}
        </button>
      </footer>
    </dialog>
  );
}
