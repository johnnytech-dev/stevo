import { skillGroups } from "@/data/skills";
import { Reveal } from "./Reveal";
import { Section } from "./Section";

export function TechStack() {
  return (
    <Section id="stack" title="Tech Stack">
      <div className="grid gap-4 sm:grid-cols-2">
        {skillGroups.map((group, index) => (
          <Reveal key={group.category} delay={index * 0.05}>
            <div className="h-full rounded-xl border border-slate-800 bg-slate-900/50 p-5">
              <h3 className="text-xs font-bold tracking-widest text-slate-100 uppercase">{group.category}</h3>
              <ul className="mt-3 flex flex-wrap gap-2">
                {group.skills.map((skill) => (
                  <li
                    key={skill}
                    className="rounded-full bg-cyan-400/10 px-3 py-1 text-xs leading-5 font-medium text-cyan-200"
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
