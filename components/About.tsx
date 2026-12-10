import { Briefcase, GraduationCap, Users } from "lucide-react";
import { profile } from "@/data/profile";
import { Avatar } from "./Avatar";
import { Reveal } from "./Reveal";
import { Section } from "./Section";

const facts = [
  { icon: Briefcase, label: "Currently", value: `${profile.currentRole.title} at ${profile.currentRole.organization}` },
  {
    icon: GraduationCap,
    label: "Studying",
    value: `${profile.education.degree}, ${profile.education.institution} (${profile.education.institutionShort})`,
  },
  { icon: Users, label: "Community", value: "AWS Student Builder Group (CUU), IEEE Student Branch" },
];

export function About() {
  return (
    <Section id="about" title="About">
      <Reveal>
        <div className="flex items-center gap-4">
          <Avatar size={64} />
          <p className="text-sm text-slate-400">
            Also known as <span className="text-slate-200">{profile.alternateNames.join(" / ")}</span>
          </p>
        </div>
        <p className="mt-6 leading-relaxed text-slate-300">{profile.bio}</p>

        <h3 className="mt-10 text-xs font-bold tracking-widest text-slate-100 uppercase">Focus areas</h3>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {profile.focusAreas.map((area) => (
            <li
              key={area}
              className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-900/50 px-4 py-3 text-sm text-slate-300"
            >
              <span aria-hidden="true" className="mt-1.5 size-1.5 shrink-0 rounded-full bg-cyan-400" />
              {area}
            </li>
          ))}
        </ul>

        <dl className="mt-8 space-y-4">
          {facts.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex gap-3">
              <Icon className="mt-0.5 size-4 shrink-0 text-cyan-300" aria-hidden="true" />
              <div className="text-sm">
                <dt className="inline text-slate-400">{label}: </dt>
                <dd className="inline text-slate-200">{value}</dd>
              </div>
            </div>
          ))}
        </dl>
      </Reveal>
    </Section>
  );
}
