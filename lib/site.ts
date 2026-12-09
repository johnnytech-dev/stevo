import { profile } from "@/data/profile";

/**
 * Canonical site URL, used for metadata, the sitemap and JSON-LD.
 * TODO: set NEXT_PUBLIC_SITE_URL in Vercel (or edit the fallback) once you know your domain.
 */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://onyango-john-steven.vercel.app").replace(
  /\/$/,
  "",
);

export const siteTitle = `${profile.name} | Software Engineer`;

export const siteDescription =
  "Software engineer in Kampala, Uganda building voice-first AI applications, local-language speech interfaces, agentic AI workflows (MCP) and full-stack web platforms.";

export const navItems = [
  { id: "about", label: "About" },
  { id: "projects", label: "Projects" },
  { id: "experience", label: "Experience & Leadership" },
  { id: "stack", label: "Tech Stack" },
  { id: "contact", label: "Contact" },
] as const;

export const sectionIds: readonly string[] = navItems.map((item) => item.id);
