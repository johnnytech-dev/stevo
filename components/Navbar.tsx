"use client";

import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { profile } from "@/data/profile";
import { cn } from "@/lib/cn";
import { navItems, sectionIds } from "@/lib/site";
import { useActiveSection } from "@/lib/useActiveSection";

/** Sticky top bar with a menu for small and medium screens. Large screens use the sidebar nav. */
export function Navbar() {
  const active = useActiveSection(sectionIds);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md lg:hidden">
      <nav aria-label="Primary" className="flex h-14 items-center justify-between px-6 md:px-12">
        <a href="#top" className="font-mono text-sm font-semibold text-slate-100 hover:text-cyan-300">
          <span aria-hidden="true" className="text-cyan-400">&lt;</span>
          {profile.initials}
          <span aria-hidden="true" className="text-cyan-400"> /&gt;</span>
          <span className="sr-only"> {profile.name}, back to top</span>
        </a>

        <button
          type="button"
          className="inline-flex size-10 items-center justify-center rounded-md text-slate-200 hover:bg-slate-800"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
        </button>
      </nav>

      <div id="mobile-nav" hidden={!open} className="border-t border-slate-800">
        <ul className="flex flex-col gap-1 px-6 py-3 md:px-12">
          {navItems.map((item) => {
            const isActive = active === item.id;
            return (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  aria-current={isActive ? "true" : undefined}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "block rounded-md px-3 py-3 text-base",
                    isActive ? "bg-cyan-400/10 text-cyan-300" : "text-slate-200 hover:bg-slate-800",
                  )}
                >
                  {item.label}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
