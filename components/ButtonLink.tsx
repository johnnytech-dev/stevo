import type { AnchorHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost";

interface ButtonLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: Variant;
  external?: boolean;
  children: ReactNode;
}

const variants: Record<Variant, string> = {
  primary: "bg-cyan-400 text-slate-950 hover:bg-cyan-300 shadow-[0_0_24px_-6px] shadow-cyan-400/60",
  secondary: "border border-slate-700 bg-slate-900/60 text-slate-100 hover:border-cyan-400/50 hover:text-cyan-200",
  ghost: "text-slate-300 hover:text-cyan-300",
};

export function ButtonLink({ variant = "primary", external = false, className, children, ...rest }: ButtonLinkProps) {
  return (
    <a
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      {...rest}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium transition-colors",
        variants[variant],
        className,
      )}
    >
      {children}
    </a>
  );
}
