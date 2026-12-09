import { ExternalLink } from "lucide-react";
import type { Project } from "@/data/projects";
import { cn } from "@/lib/cn";
import { GitHubIcon } from "../icons/BrandIcons";

interface ProjectLinksProps {
  project: Project;
  size?: "sm" | "md";
  className?: string;
}

export function ProjectLinks({ project, size = "sm", className }: ProjectLinksProps) {
  const { live, repo } = project.links;
  if (!live && !repo) return null;

  const base =
    size === "sm"
      ? "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-slate-300 hover:bg-slate-800 hover:text-cyan-300"
      : "inline-flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-100 hover:border-cyan-400/60 hover:text-cyan-200";

  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {live ? (
        <a
          href={live}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${project.title} live site (opens in a new tab)`}
          className={base}
        >
          <ExternalLink className="size-4" aria-hidden="true" />
          Live site
        </a>
      ) : null}
      {repo ? (
        <a
          href={repo}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${project.title} source code on GitHub (opens in a new tab)`}
          className={base}
        >
          <GitHubIcon className="size-4" />
          Source
        </a>
      ) : null}
    </div>
  );
}
