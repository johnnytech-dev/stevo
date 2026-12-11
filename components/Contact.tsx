import { Mail } from "lucide-react";
import { profile } from "@/data/profile";
import { hasCv } from "@/lib/cv";
import { ButtonLink } from "./ButtonLink";
import { ContactForm } from "./ContactForm";
import { CvButton } from "./CvButton";
import { GitHubIcon, LinkedInIcon } from "./icons/BrandIcons";
import { Reveal } from "./Reveal";
import { Section } from "./Section";

export function Contact() {
  return (
    <Section id="contact" title="Contact">
      <Reveal>
        <p className="text-2xl font-semibold tracking-tight text-slate-50">Let&apos;s build something together.</p>
        <p className="mt-3 leading-relaxed text-slate-400">
          Open to opportunities and collaborations. Whether it&apos;s a role, a project or a community event, I&apos;d
          like to hear from you.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href={`mailto:${profile.email}`}>
            <Mail className="size-4" aria-hidden="true" />
            Email me
          </ButtonLink>
          <ButtonLink href={profile.links.github} external variant="secondary">
            <GitHubIcon className="size-4" />
            GitHub
            <span className="sr-only"> (opens in a new tab)</span>
          </ButtonLink>
          <ButtonLink href={profile.links.linkedin} external variant="secondary">
            <LinkedInIcon className="size-4" />
            LinkedIn
            <span className="sr-only"> (opens in a new tab)</span>
          </ButtonLink>
          <CvButton available={hasCv()} />
        </div>
        <p className="mt-4 text-sm text-slate-400">
          {profile.email} · Also on GitHub as{" "}
          <a
            href={profile.links.githubSecondary}
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-200 underline decoration-slate-600 underline-offset-4 hover:text-cyan-300"
          >
            onyangojohnsteven-ship-it
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </p>
      </Reveal>

      <Reveal delay={0.1} className="mt-10">
        <ContactForm />
      </Reveal>
    </Section>
  );
}
