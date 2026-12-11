"use client";

import { Flag, Gamepad2, Info, Mail, MapIcon, Settings, Trophy, type LucideIcon } from "lucide-react";
import { profile } from "@/data/profile";
import { GitHubIcon, LinkedInIcon } from "../icons/BrandIcons";
import { INTRO_TEXT } from "./intro";
import type { PanelId } from "./OptionsMenu";

const ENTRIES: Array<{ id: PanelId; label: string; icon: LucideIcon }> = [
  { id: "options", label: "Options", icon: Settings },
  { id: "controls", label: "Controls", icon: Gamepad2 },
  { id: "map", label: "Map", icon: MapIcon },
  { id: "achievements", label: "Achievements", icon: Trophy },
  { id: "circuit", label: "Circuit", icon: Flag },
  { id: "credits", label: "Behind the scene", icon: Info },
];

/**
 * Community links, read from data/profile.ts (nothing is added here).
 * TODO(owner): WhatsApp is not in your profile data. Add it to data/profile.ts if you want it listed.
 */
const COMMUNITY = [
  { href: profile.links.github, label: "GitHub: johnnytech-dev", icon: GitHubIcon, external: true },
  { href: profile.links.githubSecondary, label: "GitHub: onyangojohnsteven-ship-it", icon: GitHubIcon, external: true },
  { href: profile.links.linkedin, label: "LinkedIn", icon: LinkedInIcon, external: true },
  { href: `mailto:${profile.email}`, label: "Email", icon: Mail, external: false },
];

export function HomePanel({ onOpen }: { onOpen: (id: PanelId) => void }) {
  return (
    <div>
      <p className="text-sm text-cyan-300">{profile.headline.join(" · ")}</p>
      <p className="mt-3 text-sm leading-relaxed text-slate-300">{INTRO_TEXT}</p>

      <ul className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {ENTRIES.map(({ id, label, icon: Icon }) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => onOpen(id)}
              className="flex min-h-20 w-full flex-col items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950/40 p-3 text-sm text-slate-200 hover:border-cyan-400/60 hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-cyan-400"
            >
              <Icon className="size-6" aria-hidden="true" />
              {label}
            </button>
          </li>
        ))}
      </ul>

      <section className="mt-6">
        <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">Find me</h3>
        <ul className="mt-2 flex flex-wrap gap-2">
          {COMMUNITY.map(({ href, label, icon: Icon, external }) => (
            <li key={href}>
              <a
                href={href}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-700 px-3 text-sm text-slate-200 hover:border-cyan-400/60 hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-cyan-400"
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
                {external ? <span className="sr-only"> (opens in a new tab)</span> : null}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
