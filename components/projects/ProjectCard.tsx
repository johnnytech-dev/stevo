"use client";

import { ArrowUpRight } from "lucide-react";
import { hasLinks, type Project } from "@/data/projects";
import { cn } from "@/lib/cn";
import { Tag } from "../Tag";
import { ProjectLinks } from "./ProjectLinks";

interface ProjectCardProps {
  project: Project;
  onOpen: (project: Project, trigger: HTMLElement) => void;
}

export function ProjectCard({ project, onOpen }: ProjectCardProps) {
  const interactive = hasLinks(project);

  return (
    <article
      className={cn(
        "relative flex h-full flex-col rounded-2xl border border-slate-800 bg-slate-900/50 p-6 transition-colors",
        interactive && "group hover:border-cyan-400/40 hover:bg-slate-900",
      )}
    >
      <div className="flex flex-wrap gap-2">
        {project.categories.map((category) => (
          <Tag key={category}>{category}</Tag>
        ))}
      </div>

      <h3 className="mt-4 text-lg font-semibold text-slate-50">
        {interactive ? (
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={(event) => onOpen(project, event.currentTarget)}
            className="text-left after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-cyan-400"
          >
            {project.title}
            <span className="sr-only">: view details</span>
          </button>
        ) : (
          project.title
        )}
      </h3>

      <p className="mt-2 text-sm leading-relaxed text-slate-400">{project.description}</p>

      {project.includes ? (
        <ul className="mt-4 space-y-2 text-sm text-slate-300">
          {project.includes.map((item) => (
            <li key={item} className="flex gap-2">
              <span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-cyan-400" />
              {item}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-auto flex items-center justify-between gap-2 pt-6">
        {/* Links sit above the stretched button so they stay clickable. */}
        <ProjectLinks project={project} className="relative z-10 -ml-2" />
        {interactive ? (
          <span
            aria-hidden="true"
            className="inline-flex items-center gap-1 text-xs text-slate-400 transition-colors group-hover:text-cyan-300"
          >
            Details
            <ArrowUpRight className="size-3.5" />
          </span>
        ) : null}
      </div>
    </article>
  );
}
