import { ArrowRight, Mail, MapPin } from "lucide-react";
import { profile } from "@/data/profile";
import { ButtonLink } from "./ButtonLink";
import { GitHubIcon, LinkedInIcon } from "./icons/BrandIcons";
import { Reveal } from "./Reveal";

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <div aria-hidden="true" className="bg-grid pointer-events-none absolute inset-0" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[720px] -translate-x-1/2 rounded-full bg-cyan-500/15 blur-3xl"
      />

      <div className="relative mx-auto grid max-w-6xl gap-12 px-4 pt-20 pb-24 sm:px-6 sm:pt-28 lg:grid-cols-[1.25fr_1fr] lg:items-center lg:px-8 lg:pb-32">
        <Reveal>
          <p className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs text-emerald-200">
            <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            Open to opportunities and collaborations
          </p>

          <h1 id="hero-title" className="mt-6 text-4xl font-semibold tracking-tight text-slate-50 sm:text-5xl lg:text-6xl">
            {profile.name}
          </h1>

          <p className="mt-4 text-lg font-medium text-cyan-300 sm:text-xl">{profile.headline.join(" | ")}</p>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">{profile.tagline}</p>

          <p className="mt-4 inline-flex items-center gap-2 text-sm text-slate-400">
            <MapPin className="size-4" aria-hidden="true" />
            {profile.location}
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="#projects">
              View Projects
              <ArrowRight className="size-4" aria-hidden="true" />
            </ButtonLink>
            <ButtonLink href="#contact" variant="secondary">
              <Mail className="size-4" aria-hidden="true" />
              Get in Touch
            </ButtonLink>
          </div>

          <ul className="mt-8 flex items-center gap-2" aria-label="Profiles">
            <li>
              <a
                href={profile.links.github}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub profile (opens in a new tab)"
                className="inline-flex size-10 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-cyan-300"
              >
                <GitHubIcon className="size-5" />
              </a>
            </li>
            <li>
              <a
                href={profile.links.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn profile (opens in a new tab)"
                className="inline-flex size-10 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-cyan-300"
              >
                <LinkedInIcon className="size-5" />
              </a>
            </li>
            <li>
              <a
                href={`mailto:${profile.email}`}
                aria-label={`Email ${profile.email}`}
                className="inline-flex size-10 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-cyan-300"
              >
                <Mail className="size-5" aria-hidden="true" />
              </a>
            </li>
          </ul>
        </Reveal>

        <Reveal delay={0.1}>
          {/* Decorative summary; the same facts are in the About section. */}
          <div
            aria-hidden="true"
            className="rounded-2xl border border-slate-800 bg-slate-900/70 shadow-2xl shadow-cyan-950/40 backdrop-blur"
          >
            <div className="flex items-center gap-1.5 border-b border-slate-800 px-4 py-3">
              <span className="size-3 rounded-full bg-slate-700" />
              <span className="size-3 rounded-full bg-slate-700" />
              <span className="size-3 rounded-full bg-slate-700" />
              <span className="ml-3 font-mono text-xs text-slate-400">steven.ts</span>
            </div>
            <pre className="overflow-x-auto p-5 font-mono text-[13px] leading-6 text-slate-300">
              <code>
                <span className="text-violet-300">const</span> <span className="text-cyan-300">steven</span> = {"{\n"}
                {"  "}role: <span className="text-emerald-300">&quot;{profile.currentRole.title} @ {profile.currentRole.organization}&quot;</span>,{"\n"}
                {"  "}studying: <span className="text-emerald-300">&quot;{profile.education.degree}, {profile.education.institutionShort}&quot;</span>,{"\n"}
                {"  "}focus: [{"\n"}
                <span className="text-emerald-300">{"    "}&quot;Voice-first AI&quot;</span>,{"\n"}
                <span className="text-emerald-300">{"    "}&quot;Local-language speech&quot;</span>,{"\n"}
                <span className="text-emerald-300">{"    "}&quot;Agentic AI (MCP)&quot;</span>,{"\n"}
                <span className="text-emerald-300">{"    "}&quot;Full-stack web&quot;</span>,{"\n"}
                {"  "}],{"\n"}
                {"  "}based: <span className="text-emerald-300">&quot;{profile.location}&quot;</span>,{"\n"}
                {"};"}
              </code>
            </pre>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
