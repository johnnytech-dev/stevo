import { Briefcase, Megaphone, Users } from "lucide-react";
import Image from "next/image";
import { experience, type ExperienceItem } from "@/data/experience";
import { Reveal } from "./Reveal";
import { Section } from "./Section";

const kindIcon: Record<ExperienceItem["kind"], typeof Briefcase> = {
  Work: Briefcase,
  Community: Users,
  Leadership: Megaphone,
};

export function Experience() {
  return (
    <Section
      id="experience"
      eyebrow="03. Experience & Leadership"
      title="Experience, leadership & community"
      description="Engineering work, plus the cloud and engineering communities I help run in Kampala."
    >
      <ol className="relative space-y-8 border-l border-slate-800 pl-8 sm:pl-10">
        {experience.map((item, index) => {
          const Icon = kindIcon[item.kind];
          return (
            <li key={`${item.organization}-${item.role}`} className="relative">
              <span
                aria-hidden="true"
                className="absolute top-1 -left-[49px] grid size-8 place-items-center rounded-full border border-cyan-400/40 bg-slate-950 text-cyan-300 sm:-left-[57px]"
              >
                <Icon className="size-4" />
              </span>
              <Reveal delay={index * 0.05}>
                <article className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <h3 className="text-lg font-semibold text-slate-50">
                      {item.role}
                      <span className="text-cyan-300">, {item.organization}</span>
                    </h3>
                    {item.period ? <p className="font-mono text-xs text-slate-400">{item.period}</p> : null}
                  </div>
                  <p className="mt-1 text-xs tracking-wide text-slate-400 uppercase">{item.kind}</p>
                  {item.summary ? <p className="mt-3 text-slate-300">{item.summary}</p> : null}
                  {item.points ? (
                    <ul className="mt-3 list-disc space-y-1.5 pl-5 text-slate-300 marker:text-cyan-400">
                      {item.points.map((point) => (
                        <li key={point}>{point}</li>
                      ))}
                    </ul>
                  ) : null}
                  {item.image ? (
                    <figure className="mt-5">
                      <Image
                        src={item.image.src}
                        alt={item.image.alt}
                        placeholder="blur"
                        sizes="(min-width: 1024px) 680px, 100vw"
                        className="w-full max-w-2xl rounded-xl border border-slate-800 object-cover"
                      />
                      {item.image.caption ? (
                        <figcaption className="mt-2 text-xs text-slate-400">{item.image.caption}</figcaption>
                      ) : null}
                    </figure>
                  ) : null}
                </article>
              </Reveal>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}
