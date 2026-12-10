"use client";

import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { hasLinks, type Project } from "@/data/projects";
import { HoverCard } from "../HoverCard";
import { Tag } from "../Tag";
import { ProjectLinks } from "./ProjectLinks";

interface ProjectCardProps {
  project: Project;
  onOpen: (project: Project, trigger: HTMLElement) => void;
}

function initialsOf(title: string): string {
  return title
    .split(/[\s-]+/)
    .filter((word) => /^[A-Za-z]/.test(word))
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}

export function ProjectCard({ project, onOpen }: ProjectCardProps) {
  const interactive = hasLinks(project);

  return (
    <HoverCard>
      <div className="z-10 order-2 sm:order-1 sm:col-span-2 sm:translate-y-1">
        {project.image ? (
          <Image
            src={project.image.src}
            alt={project.image.alt}
            placeholder="blur"
            sizes="(min-width: 640px) 160px, 200px"
            className="w-48 rounded-md border-2 border-slate-800 transition group-hover:border-slate-600 sm:w-full"
          />
        ) : (
          <div
            aria-hidden="true"
            className="grid aspect-video w-48 place-items-center rounded-md border-2 border-slate-800 bg-gradient-to-br from-cyan-400/15 via-slate-900 to-emerald-400/15 font-mono text-lg font-semibold text-cyan-200 transition group-hover:border-slate-600 sm:w-full"
          >
            {initialsOf(project.title)}
          </div>
        )}
      </div>

      <div className="z-10 order-1 sm:order-2 sm:col-span-6">
        <h3 className="leading-snug font-medium text-slate-100">
          {interactive ? (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={(event) => onOpen(project, event.currentTarget)}
              className="inline-flex items-baseline text-left group-hover:text-cyan-300 after:absolute after:-inset-x-4 after:-inset-y-4 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-cyan-400 lg:after:-inset-x-6"
            >
              {project.title}
              <ArrowUpRight
                aria-hidden="true"
                className="ml-1 size-4 shrink-0 translate-y-0.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0 motion-reduce:transition-none"
              />
              <span className="sr-only">: view details</span>
            </button>
          ) : (
            project.title
          )}
        </h3>

        <p className="mt-2 text-sm leading-relaxed text-slate-400">{project.description}</p>

        {project.includes ? (
          <ul className="mt-3 space-y-1.5 text-sm text-slate-300">
            {project.includes.map((item) => (
              <li key={item} className="flex gap-2">
                <span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-cyan-400" />
                {item}
              </li>
            ))}
          </ul>
        ) : null}

        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Categories">
          {project.categories.map((category) => (
            <li key={category}>
              <Tag>{category}</Tag>
            </li>
          ))}
        </ul>

        {/* Links sit above the stretched button so they stay clickable. */}
        <ProjectLinks project={project} className="relative z-20 mt-3 -ml-2" />
      </div>
    </HoverCard>
  );
}
