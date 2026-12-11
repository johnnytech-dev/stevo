"use client";

import { ArrowLeft, X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

interface DialogProps {
  open: boolean;
  title: string;
  onClose: () => void;
  /** Shows a back arrow (e.g. Controls → Options). */
  onBack?: () => void;
  /** Accessible name of the back button, e.g. "Back to Options". */
  backLabel?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Modal panel built on the native <dialog>: the browser traps focus, Escape closes it,
 * and focus goes back to whatever opened it. Clicking the dimmed backdrop also closes it.
 */
export function Dialog({ open, title, onClose, onBack, backLabel = "Back", className, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
      return () => {
        if (dialog.open) dialog.close();
        // Only restore focus if it would otherwise be lost (another panel may have taken it).
        if (opener?.isConnected && (document.activeElement === document.body || !document.activeElement)) {
          opener.focus();
        }
      };
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onCloseRef.current();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onCloseRef.current();
      }}
      className={cn(
        "motion-safe:animate-dialog-in m-auto max-h-[min(88vh,720px)] w-[min(94vw,460px)] overflow-hidden rounded-2xl border border-slate-700 bg-slate-900/95 p-0 text-slate-200 shadow-2xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-[2px]",
        className,
      )}
    >
      <div className="flex max-h-[inherit] flex-col">
        <header className="flex items-center gap-2 border-b border-slate-800 px-4 py-3">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label={backLabel}
              className="inline-flex size-11 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-slate-50 focus-visible:outline-2 focus-visible:outline-cyan-400"
            >
              <ArrowLeft className="size-5" aria-hidden="true" />
            </button>
          ) : null}
          <h2 id={titleId} className="flex-1 text-lg font-semibold text-slate-50">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="inline-flex size-11 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-50 focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </dialog>
  );
}
