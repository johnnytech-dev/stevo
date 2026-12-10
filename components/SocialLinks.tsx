import { Mail } from "lucide-react";
import { profile } from "@/data/profile";
import { cn } from "@/lib/cn";
import { GitHubIcon, LinkedInIcon } from "./icons/BrandIcons";

const linkClass =
  "inline-flex size-10 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-cyan-300";

export function SocialLinks({ className }: { className?: string }) {
  return (
    <ul className={cn("flex items-center gap-1", className)} aria-label="Profiles and email">
      <li>
        <a
          href={profile.links.github}
          target="_blank"
          rel="noopener noreferrer"
          title="GitHub"
          aria-label="GitHub profile (opens in a new tab)"
          className={linkClass}
        >
          <GitHubIcon className="size-5" />
        </a>
      </li>
      <li>
        <a
          href={profile.links.linkedin}
          target="_blank"
          rel="noopener noreferrer"
          title="LinkedIn"
          aria-label="LinkedIn profile (opens in a new tab)"
          className={linkClass}
        >
          <LinkedInIcon className="size-5" />
        </a>
      </li>
      <li>
        <a href={`mailto:${profile.email}`} title="Email" aria-label={`Email ${profile.email}`} className={linkClass}>
          <Mail className="size-5" aria-hidden="true" />
        </a>
      </li>
    </ul>
  );
}
