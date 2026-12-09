import { Mail } from "lucide-react";
import { profile } from "@/data/profile";
import { ButtonLink } from "./ButtonLink";
import { ContactForm } from "./ContactForm";
import { GitHubIcon, LinkedInIcon } from "./icons/BrandIcons";
import { Reveal } from "./Reveal";
import { Section } from "./Section";

export function Contact() {
  return (
    <Section
      id="contact"
      eyebrow="05. Contact"
      title="Let's build something together"
      description="Open to opportunities and collaborations. Whether it's a role, a project or a community event, I'd like to hear from you."
    >
      <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
        <Reveal>
          <div className="flex flex-col gap-3">
            <ButtonLink href={`mailto:${profile.email}`} className="justify-start">
              <Mail className="size-4" aria-hidden="true" />
              {profile.email}
            </ButtonLink>
            <ButtonLink href={profile.links.github} external variant="secondary" className="justify-start">
              <GitHubIcon className="size-4" />
              GitHub: johnnytech-dev
              <span className="sr-only"> (opens in a new tab)</span>
            </ButtonLink>
            <ButtonLink href={profile.links.linkedin} external variant="secondary" className="justify-start">
              <LinkedInIcon className="size-4" />
              LinkedIn
              <span className="sr-only"> (opens in a new tab)</span>
            </ButtonLink>
            <ButtonLink href={profile.links.githubSecondary} external variant="ghost" className="justify-start px-0">
              <GitHubIcon className="size-4" />
              Also on GitHub: onyangojohnsteven-ship-it
              <span className="sr-only"> (opens in a new tab)</span>
            </ButtonLink>
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <ContactForm />
        </Reveal>
      </div>
    </Section>
  );
}
