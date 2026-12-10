import type { ReactNode } from "react";

interface SectionProps {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
}

/**
 * Content section. On small screens the heading sticks below the top bar while the section scrolls;
 * on large screens it is visually hidden because the sidebar nav labels the sections.
 */
export function Section({ id, title, description, children }: SectionProps) {
  const titleId = `${id}-title`;
  return (
    <section id={id} aria-labelledby={titleId} className="mb-20 md:mb-28 lg:mb-36">
      <div className="sticky top-14 z-20 -mx-6 mb-6 bg-slate-950/80 px-6 py-4 backdrop-blur md:-mx-12 md:px-12 lg:sr-only">
        <h2 id={titleId} className="text-sm font-bold tracking-widest text-slate-100 uppercase">
          {title}
        </h2>
      </div>
      {description ? <p className="mb-8 text-slate-400">{description}</p> : null}
      {children}
    </section>
  );
}
