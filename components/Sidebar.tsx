import { ArrowRight, Box, Mail, MapPin } from "lucide-react";
import Link from "next/link";
import { profile } from "@/data/profile";
import { ButtonLink } from "./ButtonLink";
import { SectionNav } from "./SectionNav";
import { SocialLinks } from "./SocialLinks";

/** Intro column: static on mobile, sticky full-height on large screens. */
export function Sidebar() {
  return (
    <header className="pt-12 sm:pt-16 lg:sticky lg:top-0 lg:flex lg:max-h-screen lg:w-[44%] lg:flex-col lg:justify-between lg:py-24">
      <div>
        <p className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs text-emerald-200">
          <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
          Open to opportunities and collaborations
        </p>

        <h1 className="mt-6 text-4xl font-bold tracking-tight text-slate-50 sm:text-5xl">
          <a href="#top">{profile.name}</a>
        </h1>
        <p className="mt-3 text-lg font-medium text-cyan-300 sm:text-xl">{profile.headline[0]}</p>
        <p className="mt-1 text-sm text-slate-300">{profile.headline.slice(1).join(" · ")}</p>
        <p className="mt-4 max-w-sm leading-relaxed text-slate-400">{profile.tagline}</p>
        <p className="mt-3 inline-flex items-center gap-2 text-sm text-slate-400">
          <MapPin className="size-4" aria-hidden="true" />
          {profile.location}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href="#projects">
            View Projects
            <ArrowRight className="size-4" aria-hidden="true" />
          </ButtonLink>
          <ButtonLink href="#contact" variant="secondary">
            <Mail className="size-4" aria-hidden="true" />
            Get in Touch
          </ButtonLink>
        </div>
        <Link
          href="/explore"
          className="group mt-4 inline-flex items-center gap-2 text-sm font-medium text-slate-300 hover:text-cyan-300"
        >
          <Box className="size-4 text-cyan-300" aria-hidden="true" />
          Explore in 3D: drive around my portfolio
          <ArrowRight
            className="size-4 transition-transform group-hover:translate-x-1 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </Link>

        <SectionNav />
      </div>

      <SocialLinks className="mt-8 -ml-2" />
    </header>
  );
}
