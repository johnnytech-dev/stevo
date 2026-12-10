"use client";

import { cn } from "@/lib/cn";
import { navItems, sectionIds } from "@/lib/site";
import { useActiveSection } from "@/lib/useActiveSection";

/** Desktop in-page nav: a line indicator grows for the hovered and active section. */
export function SectionNav() {
  const active = useActiveSection(sectionIds);

  return (
    <nav aria-label="Sections" className="hidden lg:block">
      <ul className="mt-14 w-max">
        {navItems.map((item) => {
          const isActive = active === item.id;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                aria-current={isActive ? "true" : undefined}
                className="group flex items-center py-3 focus-visible:outline-none"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "mr-4 h-px transition-all duration-200 motion-reduce:transition-none",
                    "group-hover:w-16 group-hover:bg-slate-100 group-focus-visible:w-16 group-focus-visible:bg-cyan-300",
                    isActive ? "w-16 bg-cyan-300" : "w-8 bg-slate-500",
                  )}
                />
                <span
                  className={cn(
                    "text-xs font-bold tracking-widest uppercase transition-colors",
                    "group-hover:text-slate-100 group-focus-visible:text-cyan-300 group-focus-visible:underline",
                    isActive ? "text-slate-100" : "text-slate-400",
                  )}
                >
                  {item.label}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
