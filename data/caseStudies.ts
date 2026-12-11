import { projects, type Project } from "./projects";

/**
 * Case studies, one per project. TEMPLATE: fill in the TODO fields yourself.
 *
 * A case study is shown (in the Projects pad, on mobile and on /classic) only when
 * EVERY field below is filled in. Until then, the normal project view is shown.
 *
 * Only facts that already exist in data/projects.ts are pre-filled, and they are read
 * from there rather than copied. Nothing here has been invented: every `null` is a TODO
 * for you to complete. Do not add numbers, employers or results you can't stand behind.
 */
export interface CaseStudy {
  /** Matches Project.slug in data/projects.ts. */
  slug: string;
  /** The problem the project solves, and for whom. */
  problem: string | null;
  /** What you did on it (solo build, team lead, backend, ...). */
  role: string | null;
  /** Technologies used. */
  stack: string[] | null;
  /** The main things you built. */
  built: string[] | null;
  /** Outcomes: users, awards, submissions, lessons. Only real ones. */
  result: string[] | null;
}

function project(slug: string): Project | undefined {
  return projects.find((p) => p.slug === slug);
}

/** Facts reused from data/projects.ts (null when the project has none). */
const highlightsOf = (slug: string) => project(slug)?.highlights ?? null;
const includesOf = (slug: string) => project(slug)?.includes ?? null;
const builtWithOf = (slug: string) => project(slug)?.builtWith ?? null;

export const caseStudies: CaseStudy[] = [
  {
    slug: "sautika",
    problem: null, // TODO(owner): what problem does Sautika solve, and for whom?
    role: null, // TODO(owner): your role on Sautika.
    stack: builtWithOf("sautika"), // TODO(owner): add `builtWith` to the project, or list the stack here.
    built: null, // TODO(owner): the main features you built.
    result: highlightsOf("sautika"), // From the project's highlights (challenge submissions). Review.
  },
  {
    slug: "campus-curb",
    problem: null, // TODO(owner)
    role: null, // TODO(owner)
    stack: builtWithOf("campus-curb"), // TODO(owner)
    built: null, // TODO(owner)
    result: highlightsOf("campus-curb"), // TODO(owner): no results recorded yet.
  },
  {
    slug: "amcfood",
    problem: null, // TODO(owner)
    role: null, // TODO(owner)
    stack: builtWithOf("amcfood"), // TODO(owner)
    built: null, // TODO(owner): e.g. the menu, cart and checkout flows you built (in your words).
    result: highlightsOf("amcfood"), // TODO(owner)
  },
  {
    slug: "students-management-system",
    problem: null, // TODO(owner)
    role: null, // TODO(owner)
    stack: builtWithOf("students-management-system"), // TODO(owner)
    built: null, // TODO(owner)
    result: highlightsOf("students-management-system"), // TODO(owner)
  },
  {
    slug: "yep-activity-management-system",
    problem: null, // TODO(owner)
    role: null, // TODO(owner)
    stack: builtWithOf("yep-activity-management-system"), // TODO(owner)
    built: null, // TODO(owner)
    result: highlightsOf("yep-activity-management-system"), // TODO(owner)
  },
  {
    slug: "academic-systems-engineering-suite",
    problem: null, // TODO(owner)
    role: null, // TODO(owner)
    stack: builtWithOf("academic-systems-engineering-suite"), // TODO(owner)
    built: includesOf("academic-systems-engineering-suite"), // From the project's "includes" list.
    result: highlightsOf("academic-systems-engineering-suite"), // TODO(owner)
  },
];

/** A case study whose every field is filled in. */
export type CompleteCaseStudy = { [K in keyof CaseStudy]: NonNullable<CaseStudy[K]> };

function filled(value: string | string[] | null): boolean {
  if (value === null) return false;
  if (Array.isArray(value)) return value.length > 0 && value.every((v) => v.trim().length > 0);
  return value.trim().length > 0;
}

export function isComplete(study: CaseStudy): study is CompleteCaseStudy {
  return filled(study.problem) && filled(study.role) && filled(study.stack) && filled(study.built) && filled(study.result);
}

/** The case study for a project, only when it is complete; otherwise null (show the normal view). */
export function getCaseStudy(slug: string): CompleteCaseStudy | null {
  const study = caseStudies.find((c) => c.slug === slug);
  return study && isComplete(study) ? study : null;
}
