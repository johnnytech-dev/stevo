import { Download } from "lucide-react";
import { cn } from "@/lib/cn";

/** Same value as CV_URL in lib/cv.ts (kept separate so this file has no server imports). */
const CV_HREF = "/cv.pdf";

interface CvButtonProps {
  /** Whether public/cv.pdf exists (checked on the server with hasCv()). */
  available: boolean;
  className?: string;
}

/**
 * "Download CV" button. While public/cv.pdf is missing it renders disabled.
 * TODO(owner): add your CV to /public/cv.pdf to enable it; nothing else needs to change.
 */
export function CvButton({ available, className }: CvButtonProps) {
  const base =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400";
  if (!available) {
    return (
      <button
        type="button"
        disabled
        title="CV coming soon"
        className={cn(base, "cursor-not-allowed border-slate-800 text-slate-500", className)}
      >
        <Download className="size-4" aria-hidden="true" />
        Download CV (coming soon)
      </button>
    );
  }
  return (
    <a
      href={CV_HREF}
      download
      data-track="cv-download"
      className={cn(base, "border-slate-700 text-slate-100 hover:border-cyan-400/60 hover:text-cyan-200", className)}
    >
      <Download className="size-4" aria-hidden="true" />
      Download CV
      <span className="sr-only"> (PDF)</span>
    </a>
  );
}
