import { Briefcase, GraduationCap, MapPin, Users } from "lucide-react";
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
  { icon: MapPin, label: "Based in", value: profile.location },
];

export function About() {
  return (
    <Section id="about" eyebrow="01. About" title="Building voice-first, AI-native software">
      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <Reveal>
          <div className="flex items-start gap-5">
            <Avatar size={88} />
            <div>
              <p className="text-lg font-medium text-slate-100">{profile.name}</p>
              <p className="text-sm text-slate-400">Also known as {profile.alternateNames.join(" / ")}</p>
            </div>
          </div>
          <p className="mt-6 text-base leading-relaxed text-slate-300 sm:text-lg">{profile.bio}</p>

          <h3 className="mt-8 text-sm font-semibold tracking-wide text-slate-100 uppercase">Focus areas</h3>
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
        </Reveal>

        <Reveal delay={0.1}>
          <dl className="divide-y divide-slate-800 rounded-2xl border border-slate-800 bg-slate-900/50">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex gap-4 p-5">
                <Icon className="mt-0.5 size-5 shrink-0 text-cyan-300" aria-hidden="true" />
                <div>
                  <dt className="text-xs tracking-wide text-slate-400 uppercase">{label}</dt>
                  <dd className="mt-1 text-sm text-slate-200">{value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </Section>
  );
}
