import { skillGroups } from "@/data/skills";
import { Reveal } from "./Reveal";
import { Section } from "./Section";

export function TechStack() {
  return (
    <Section
      id="stack"
      eyebrow="04. Tech Stack"
      title="Tools & technologies"
      description="What I use across AI, cloud and full-stack work."
    >
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {skillGroups.map((group, index) => (
          <Reveal key={group.category} delay={index * 0.05}>
            <div className="h-full rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
              <h3 className="text-sm font-semibold tracking-wide text-slate-100 uppercase">{group.category}</h3>
              <ul className="mt-4 flex flex-wrap gap-2">
                {group.skills.map((skill) => (
                  <li
                    key={skill}
                    className="rounded-md border border-slate-700 bg-slate-950/60 px-3 py-1.5 text-sm text-slate-200"
                  >
                    {skill}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}
