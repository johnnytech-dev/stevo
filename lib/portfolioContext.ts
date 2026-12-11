import { getCaseStudy } from "@/data/caseStudies";
import { experience } from "@/data/experience";
import { profile } from "@/data/profile";
import { projects } from "@/data/projects";
import { skillGroups } from "@/data/skills";

/**
 * Availability line, quoted word for word from the existing site copy
 * (the 3D start screen, the Contact pad and the classic Contact section).
 */
const AVAILABILITY = "Open to opportunities and collaborations.";

/**
 * Plain-text summary of the portfolio data, built from the same data/*.ts files the pads use.
 * This is the ONLY knowledge the AI guide is given.
 */
export function buildPortfolioContext(cvAvailable: boolean): string {
  const lines: string[] = [];
  const push = (s = "") => lines.push(s);

  push("## Profile");
  push(`Name: ${profile.name} (also known as ${profile.alternateNames.join(", ")})`);
  push(`Location: ${profile.location}`);
  push(`Headline: ${profile.headline.join(" · ")}`);
  push(`Bio: ${profile.bio}`);
  push(`Current role: ${profile.currentRole.title} at ${profile.currentRole.organization}`);
  push(`Education: ${profile.education.degree}, ${profile.education.institution} (${profile.education.institutionShort}), ${profile.education.status}`);
  push(`Focus areas: ${profile.focusAreas.join("; ")}`);
  push(`Availability (from the site copy): ${AVAILABILITY}`);
  push(`Email: ${profile.email}`);
  push(`GitHub: ${profile.links.github} and ${profile.links.githubSecondary}`);
  push(`LinkedIn: ${profile.links.linkedin}`);
  push(`CV download: ${cvAvailable ? "available on the Experience and Contact pads" : "not uploaded yet"}`);
  push();

  push("## Projects (Projects pad)");
  for (const p of projects) {
    push(`### ${p.title}`);
    push(`Categories: ${p.categories.join(", ")}`);
    push(`Description: ${p.description}`);
    if (p.details) push(`Details: ${p.details}`);
    if (p.includes?.length) push(`Includes: ${p.includes.join("; ")}`);
    if (p.highlights?.length) push(`Highlights: ${p.highlights.join("; ")}`);
    if (p.builtWith?.length) push(`Built with: ${p.builtWith.join(", ")}`);
    if (p.year) push(`Year: ${p.year}`);
    if (p.links.live) push(`Live: ${p.links.live}`);
    if (p.links.repo) push(`Code: ${p.links.repo}`);
    const study = getCaseStudy(p.slug);
    if (study) {
      push(`Case study. Problem: ${study.problem} Role: ${study.role} Stack: ${study.stack.join(", ")}.`);
      push(`Built: ${study.built.join("; ")}. Result: ${study.result.join("; ")}`);
    }
  }
  push();

  push("## Experience and leadership (Experience pad)");
  for (const e of experience) {
    push(`### ${e.role}, ${e.organization} (${e.kind}${e.period ? `, ${e.period}` : ""})`);
    if (e.summary) push(e.summary);
    for (const point of e.points ?? []) push(`- ${point}`);
  }
  push();

  push("## Tech stack (Tech Stack pad)");
  for (const g of skillGroups) push(`${g.category}: ${g.skills.join(", ")}`);

  return lines.join("\n");
}
