import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { experience } from "@/data/experience";
import { profile } from "@/data/profile";
import { hasCv } from "@/lib/cv";
import { CvButton } from "./CvButton";
import { HoverCard } from "./HoverCard";
import { Reveal } from "./Reveal";
import { Section } from "./Section";

export function Experience() {
  return (
    <Section id="experience" title="Experience & Leadership">
      <ol className="group/list space-y-12">
        {experience.map((item, index) => (
          <li key={`${item.organization}-${item.role}`}>
            <Reveal delay={index * 0.05}>
              <HoverCard>
                {/* Dates when provided, otherwise the kind of role. */}
                <p className="z-10 mt-1 text-xs font-semibold tracking-wide text-slate-400 uppercase sm:col-span-2">
                  {item.period ?? item.kind}
                </p>
                <div className="z-10 sm:col-span-6">
                  <h3 className="leading-snug font-medium text-slate-100">
                    {item.role} <span className="text-cyan-300">· {item.organization}</span>
                  </h3>
                  {item.summary ? <p className="mt-2 text-sm leading-relaxed text-slate-400">{item.summary}</p> : null}
                  {item.points ? (
                    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-400 marker:text-cyan-400">
                      {item.points.map((point) => (
                        <li key={point}>{point}</li>
                      ))}
                    </ul>
                  ) : null}
                  {item.image ? (
                    <figure className="mt-4">
                      <Image
                        src={item.image.src}
                        alt={item.image.alt}
                        placeholder="blur"
                        sizes="(min-width: 1024px) 460px, 100vw"
                        className="w-full rounded-lg border border-slate-800 object-cover"
                      />
                      {item.image.caption ? (
                        <figcaption className="mt-2 text-xs text-slate-400">{item.image.caption}</figcaption>
                      ) : null}
                    </figure>
                  ) : null}
                </div>
              </HoverCard>
            </Reveal>
          </li>
        ))}
      </ol>

      {profile.resumeUrl ? (
        <a
          href={profile.resumeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group mt-12 inline-flex items-center gap-1 font-semibold text-slate-100 hover:text-cyan-300"
        >
          View Full Résumé
          <ArrowUpRight
            className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none"
            aria-hidden="true"
          />
          <span className="sr-only"> (PDF, opens in a new tab)</span>
        </a>
      ) : null}

      <div className="mt-8">
        <CvButton available={hasCv()} />
      </div>
    </Section>
  );
}
