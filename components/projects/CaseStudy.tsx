import type { CompleteCaseStudy } from "@/data/caseStudies";
import { cn } from "@/lib/cn";

interface CaseStudyViewProps {
  study: CompleteCaseStudy;
  /** "compact" for the 3D pad panel, "full" for the classic project dialog. */
  size?: "compact" | "full";
  className?: string;
}

/** Problem, role, stack, what was built and the result. Only rendered for complete case studies. */
export function CaseStudyView({ study, size = "full", className }: CaseStudyViewProps) {
  const heading = cn(
    "font-semibold tracking-wide text-slate-100 uppercase",
    size === "compact" ? "text-[11px]" : "text-sm",
  );
  const body = size === "compact" ? "text-sm text-slate-300" : "text-slate-300";
  const list = cn("mt-1.5 list-disc space-y-1 pl-5 marker:text-cyan-400", body);

  return (
    <dl className={cn(size === "compact" ? "space-y-3" : "space-y-5", className)}>
      <div>
        <dt className={heading}>Problem</dt>
        <dd className={cn("mt-1.5 leading-relaxed", body)}>{study.problem}</dd>
      </div>
      <div>
        <dt className={heading}>My role</dt>
        <dd className={cn("mt-1.5 leading-relaxed", body)}>{study.role}</dd>
      </div>
      <div>
        <dt className={heading}>Stack</dt>
        <dd className="mt-1.5">
          <ul className="flex flex-wrap gap-1.5">
            {study.stack.map((s) => (
              <li key={s} className="rounded-full bg-cyan-400/10 px-2.5 py-0.5 text-xs font-medium text-cyan-200">
                {s}
              </li>
            ))}
          </ul>
        </dd>
      </div>
      <div>
        <dt className={heading}>What I built</dt>
        <dd>
          <ul className={list}>
            {study.built.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </dd>
      </div>
      <div>
        <dt className={heading}>Result</dt>
        <dd>
          <ul className={cn(list, "marker:text-emerald-400")}>
            {study.result.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </dd>
      </div>
    </dl>
  );
}
