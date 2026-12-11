import { Mail, MapPin } from "lucide-react";
import { getCaseStudy } from "@/data/caseStudies";
import { experience } from "@/data/experience";
import { profile } from "@/data/profile";
import { projects, type Project } from "@/data/projects";
import { skillGroups } from "@/data/skills";
import { CvButton } from "../CvButton";
import { GitHubIcon, LinkedInIcon } from "../icons/BrandIcons";
import { CaseStudyView } from "../projects/CaseStudy";
import { ProjectLinks } from "../projects/ProjectLinks";
import { Tag } from "../Tag";
import type { ZoneId } from "./scene";

const heading = "text-xs font-bold tracking-widest text-slate-100 uppercase";

function About() {
  return (
    <>
      <p className="text-cyan-300">{profile.headline.join(" · ")}</p>
      <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-slate-400">
        <MapPin className="size-4" aria-hidden="true" />
        {profile.location}
      </p>
      <p className="mt-4 text-sm leading-relaxed text-slate-300">{profile.bio}</p>
      <h3 className={`mt-6 ${heading}`}>Focus areas</h3>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-300 marker:text-cyan-400">
        {profile.focusAreas.map((area) => (
          <li key={area}>{area}</li>
        ))}
      </ul>
    </>
  );
}

/** The short project view (unchanged), shown when a project has no complete case study. */
function ProjectSummary({ project }: { project: Project }) {
  return (
    <>
      <p className="mt-2 text-sm leading-relaxed text-slate-400">{project.description}</p>
      {project.includes ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300 marker:text-cyan-400">
          {project.includes.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}
      {project.highlights ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300 marker:text-emerald-400">
          {project.highlights.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

function Projects() {
  return (
    <ul className="space-y-6">
      {projects.map((project) => {
        const study = getCaseStudy(project.slug);
        return (
          <li key={project.slug}>
            <h3 className="font-semibold text-slate-100">{project.title}</h3>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {project.categories.map((c) => (
                <Tag key={c}>{c}</Tag>
              ))}
            </div>
            {study ? (
              <CaseStudyView study={study} size="compact" className="mt-3" />
            ) : (
              <ProjectSummary project={project} />
            )}
            <ProjectLinks project={project} className="mt-2 -ml-2" />
          </li>
        );
      })}
    </ul>
  );
}

function Experience({ cvAvailable }: { cvAvailable: boolean }) {
  return (
    <>
      <ul className="space-y-6">
        {experience.map((item) => (
          <li key={`${item.organization}-${item.role}`}>
            <p className="text-xs font-semibold tracking-wide text-slate-400 uppercase">{item.period ?? item.kind}</p>
            <h3 className="mt-1 font-semibold text-slate-100">
              {item.role} <span className="text-cyan-300">· {item.organization}</span>
            </h3>
            {item.summary ? <p className="mt-1.5 text-sm text-slate-400">{item.summary}</p> : null}
            {item.points ? (
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-slate-400 marker:text-cyan-400">
                {item.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
      <CvButton available={cvAvailable} className="mt-6 w-full" />
    </>
  );
}

function Stack() {
  return (
    <div className="space-y-5">
      {skillGroups.map((group) => (
        <div key={group.category}>
          <h3 className={heading}>{group.category}</h3>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {group.skills.map((skill) => (
              <li key={skill} className="rounded-full bg-cyan-400/10 px-3 py-1 text-xs font-medium text-cyan-200">
                {skill}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

const button =
  "inline-flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-100 hover:border-cyan-400/60 hover:text-cyan-200";

function Contact({ cvAvailable }: { cvAvailable: boolean }) {
  return (
    <>
      <p className="text-sm leading-relaxed text-slate-300">Open to opportunities and collaborations.</p>
      <div className="mt-4 flex flex-col gap-2">
        <a href={`mailto:${profile.email}`} className={`${button} border-cyan-400 bg-cyan-400 text-slate-950 hover:text-slate-950`}>
          <Mail className="size-4" aria-hidden="true" />
          {profile.email}
        </a>
        <a href={profile.links.github} target="_blank" rel="noopener noreferrer" className={button}>
          <GitHubIcon className="size-4" />
          GitHub: johnnytech-dev
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        <a href={profile.links.linkedin} target="_blank" rel="noopener noreferrer" className={button}>
          <LinkedInIcon className="size-4" />
          LinkedIn
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        <a href={profile.links.githubSecondary} target="_blank" rel="noopener noreferrer" className={button}>
          <GitHubIcon className="size-4" />
          GitHub: onyangojohnsteven-ship-it
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        <CvButton available={cvAvailable} />
      </div>
    </>
  );
}

export function ZoneContent({ zone, cvAvailable = false }: { zone: ZoneId; cvAvailable?: boolean }) {
  switch (zone) {
    case "about":
      return <About />;
    case "projects":
      return <Projects />;
    case "experience":
      return <Experience cvAvailable={cvAvailable} />;
    case "stack":
      return <Stack />;
    case "contact":
      return <Contact cvAvailable={cvAvailable} />;
  }
}
