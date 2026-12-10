import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Row used inside a `group/list` list. On large screens the hovered row gets a raised background
 * and the other rows dim. The surrounding list needs the `group/list` class.
 */
export function HoverCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "group relative grid gap-4 pb-1 transition-all motion-reduce:transition-none sm:grid-cols-8 sm:gap-6 md:gap-8",
        "lg:group-hover/list:opacity-50 lg:hover:opacity-100!",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="absolute -inset-x-4 -inset-y-4 z-0 hidden rounded-xl transition motion-reduce:transition-none lg:-inset-x-6 lg:block lg:group-hover:bg-slate-800/50 lg:group-hover:shadow-[inset_0_1px_0_0_rgb(148_163_184/0.1)] lg:group-hover:drop-shadow-lg"
      />
      {children}
    </div>
  );
}
