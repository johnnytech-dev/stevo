import { ArrowLeft, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { profile } from "@/data/profile";
import { projects, type Project } from "@/data/projects";

export const metadata: Metadata = {
  title: "Project Archive",
  description: `A list of projects built by ${profile.name}.`,
  alternates: { canonical: "/archive" },
};

/** Short label for a project's main link: the live site's host, or "GitHub". */
function linkLabel(project: Project): { href: string; label: string } | null {
  if (project.links.live) return { href: project.links.live, label: new URL(project.links.live).host };
  if (project.links.repo) return { href: project.links.repo, label: "GitHub" };
  return null;
}

export default function ArchivePage() {
  // Optional columns appear only once some project has that data.
  const showYear = projects.some((p) => p.year !== undefined);
  const showBuiltWith = projects.some((p) => p.builtWith && p.builtWith.length > 0);
  const rows = [...projects].sort((a, b) => (b.year ?? 0) - (a.year ?? 0));

  return (
    <div className="mx-auto min-h-screen max-w-7xl px-6 py-12 md:px-12 md:py-20 lg:px-24 lg:py-24">
      <Link href="/classic" className="group inline-flex items-center gap-2 font-semibold text-cyan-300 hover:text-cyan-200">
        <ArrowLeft
          className="size-4 transition-transform group-hover:-translate-x-1 motion-reduce:transition-none"
          aria-hidden="true"
        />
        {profile.name}
      </Link>
      <main id="main" tabIndex={-1} className="focus:outline-none">
        <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-50 sm:text-5xl">All Projects</h1>

        <table className="mt-12 w-full border-collapse text-left">
          <caption className="sr-only">All projects</caption>
          <thead className="sticky top-0 z-10 border-b border-slate-300/10 bg-slate-950/75 backdrop-blur">
            <tr>
              {showYear ? <th className="py-4 pr-8 text-sm font-semibold text-slate-200">Year</th> : null}
              <th className="py-4 pr-8 text-sm font-semibold text-slate-200">Project</th>
              <th className="hidden py-4 pr-8 text-sm font-semibold text-slate-200 lg:table-cell">Category</th>
              {showBuiltWith ? (
                <th className="hidden py-4 pr-8 text-sm font-semibold text-slate-200 lg:table-cell">Built with</th>
              ) : null}
              <th className="hidden py-4 pr-8 text-sm font-semibold text-slate-200 sm:table-cell">Link</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((project) => {
              const link = linkLabel(project);
              return (
                <tr key={project.slug} className="border-b border-slate-300/10 last:border-none">
                  {showYear ? (
                    <td className="py-4 pr-4 align-top text-sm text-slate-400">{project.year ?? ""}</td>
                  ) : null}
                  <td className="py-4 pr-4 align-top leading-snug font-semibold text-slate-100">
                    {link ? (
                      <>
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group inline-flex items-baseline hover:text-cyan-300 sm:hidden"
                        >
                          {project.title}
                          <ArrowUpRight className="ml-1 size-3.5 shrink-0" aria-hidden="true" />
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                        <span className="hidden sm:inline">{project.title}</span>
                      </>
                    ) : (
                      project.title
                    )}
                  </td>
                  <td className="hidden py-4 pr-4 align-top text-sm text-slate-400 lg:table-cell">
                    {project.categories.join(", ")}
                  </td>
                  {showBuiltWith ? (
                    <td className="hidden py-4 pr-4 align-top lg:table-cell">
                      <ul className="flex flex-wrap gap-1.5">
                        {(project.builtWith ?? []).map((tech) => (
                          <li
                            key={tech}
                            className="rounded-full bg-cyan-400/10 px-3 py-1 text-xs leading-5 font-medium text-cyan-200"
                          >
                            {tech}
                          </li>
                        ))}
                      </ul>
                    </td>
                  ) : null}
                  <td className="hidden py-4 align-top text-sm sm:table-cell">
                    {link ? (
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group inline-flex items-baseline text-slate-400 hover:text-cyan-300"
                      >
                        {link.label}
                        <ArrowUpRight
                          className="ml-1 size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none"
                          aria-hidden="true"
                        />
                        <span className="sr-only"> ({project.title}, opens in a new tab)</span>
                      </a>
                    ) : (
                      <>
                        <span className="text-slate-500" aria-hidden="true">
                          —
                        </span>
                        <span className="sr-only">No public link</span>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </main>
    </div>
  );
}
