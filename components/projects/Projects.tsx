"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useRef, useState } from "react";
import { PROJECT_CATEGORIES, projects, type Project, type ProjectCategory } from "@/data/projects";
import { cn } from "@/lib/cn";
import { Section } from "../Section";
import { ProjectCard } from "./ProjectCard";
import { ProjectModal } from "./ProjectModal";

type Filter = "All" | ProjectCategory;
const FILTERS: Filter[] = ["All", ...PROJECT_CATEGORIES];

export function Projects() {
  const [filter, setFilter] = useState<Filter>("All");
  const [selected, setSelected] = useState<Project | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const visible = filter === "All" ? projects : projects.filter((p) => p.categories.includes(filter));

  const open = useCallback((project: Project, trigger: HTMLElement) => {
    triggerRef.current = trigger;
    setSelected(project);
  }, []);

  const close = useCallback(() => {
    setSelected(null);
    triggerRef.current?.focus();
  }, []);

  return (
    <Section
      id="projects"
      eyebrow="02. Projects"
      title="Featured projects"
      description="AI and voice platforms, full-stack web apps and systems work. Select a project for details."
    >
      <div role="group" aria-label="Filter projects by category" className="flex flex-wrap gap-2">
        {FILTERS.map((item) => {
          const isActive = filter === item;
          return (
            <button
              key={item}
              type="button"
              aria-pressed={isActive}
              onClick={() => setFilter(item)}
              className={cn(
                "rounded-full border px-4 py-1.5 text-sm transition-colors",
                isActive
                  ? "border-cyan-400 bg-cyan-400 text-slate-950"
                  : "border-slate-700 text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200",
              )}
            >
              {item}
            </button>
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite">
        Showing {visible.length} {visible.length === 1 ? "project" : "projects"}
      </p>

      <motion.ul layout className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout" initial={false}>
          {visible.map((project) => (
            <motion.li
              key={project.slug}
              layout
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.2 }}
            >
              <ProjectCard project={project} onOpen={open} />
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>

      <ProjectModal project={selected} onClose={close} />
    </Section>
  );
}
