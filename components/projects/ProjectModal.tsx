"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { getCaseStudy } from "@/data/caseStudies";
import type { Project } from "@/data/projects";
import { Tag } from "../Tag";
import { CaseStudyView } from "./CaseStudy";
import { ProjectLinks } from "./ProjectLinks";

interface ProjectModalProps {
  project: Project | null;
  onClose: () => void;
}

/**
 * Uses the native <dialog> element: showModal() makes the rest of the page inert
 * (focus stays inside) and Esc closes it via the `close` event.
 */
export function ProjectModal({ project, onClose }: ProjectModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const study = project ? getCaseStudy(project.slug) : null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (project && !dialog.open) dialog.showModal();
    if (!project && dialog.open) dialog.close();
  }, [project]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="project-modal-title"
      onClose={onClose}
      onClick={(event) => {
        // A click on the dialog element itself (not its content) is a backdrop click.
        if (event.target === dialogRef.current) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 p-0 text-slate-200 shadow-2xl shadow-black/60"
    >
      {project ? (
        <div className="motion-safe:animate-dialog-in max-h-[85vh] overflow-y-auto p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {project.categories.map((category) => (
                <Tag key={category}>{category}</Tag>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close project details"
              className="-mt-1 -mr-1 inline-flex size-9 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>

          <h2 id="project-modal-title" className="mt-4 text-2xl font-semibold text-slate-50">
            {project.title}
          </h2>
          <p className="mt-3 leading-relaxed text-slate-300">{project.details ?? project.description}</p>

          {/* A complete case study replaces the lists below; otherwise the view is unchanged. */}
          {study ? <CaseStudyView study={study} className="mt-6" /> : null}

          {!study && project.includes ? (
            <>
              <h3 className="mt-6 text-sm font-semibold tracking-wide text-slate-100 uppercase">Includes</h3>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-slate-300 marker:text-cyan-400">
                {project.includes.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </>
          ) : null}

          {!study && project.highlights && project.highlights.length > 0 ? (
            <>
              <h3 className="mt-6 text-sm font-semibold tracking-wide text-slate-100 uppercase">Highlights</h3>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-slate-300 marker:text-cyan-400">
                {project.highlights.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </>
          ) : null}

          <ProjectLinks project={project} size="md" className="mt-8" />
        </div>
      ) : null}
    </dialog>
  );
}
