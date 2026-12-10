import type { StaticImageData } from "next/image";

export const PROJECT_CATEGORIES = ["AI & Voice", "Full-Stack", "Systems"] as const;

export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number];

export interface Project {
  slug: string;
  title: string;
  categories: ProjectCategory[];
  /** Short description shown on the card. */
  description: string;
  /**
   * Optional longer write-up shown in the details modal. Falls back to `description`.
   * TODO: add a fuller description for any project you want to expand on.
   */
  details?: string;
  /** Component pieces of a project (used for collections such as the academic suite). */
  includes?: string[];
  /** Notable outcomes. Leave out when there are none: the section is hidden. */
  highlights?: string[];
  links: {
    live?: string;
    repo?: string;
  };
  /**
   * Optional screenshot. Put it in public/images/projects/, import it at the top of this file and set
   * `image: { src, alt }`. Without one, a lettered tile is shown.
   * TODO: add screenshots of your projects.
   */
  image?: { src: StaticImageData; alt: string };
  /** TODO: year built. The archive page shows a Year column once any project has one. */
  year?: number;
  /** TODO: technologies used. The archive page shows a "Built with" column once any project has them. */
  builtWith?: string[];
}

/** A project with no live or repo link renders as a static, non-clickable card. */
export function hasLinks(project: Project): boolean {
  return Boolean(project.links.live || project.links.repo);
}

export const projects: Project[] = [
  {
    slug: "sautika",
    title: "Sautika",
    categories: ["AI & Voice", "Full-Stack"],
    description:
      "A voice-first AI web platform for accessible, local-language speech interfaces and intelligent conversational workflows.",
    highlights: [
      "Submitted to the Brahmam Global Innovation Grand Challenge 2026.",
      "Submitted to Applied Machine Learning Days (AMLD) Africa 2027.",
    ],
    links: { live: "https://sautika.vercel.app" },
  },
  {
    slug: "campus-curb",
    title: "CAMPUS-CURB",
    categories: ["Full-Stack"],
    description:
      "An e-commerce platform for buying and selling IT hardware and computing accessories across university campuses.",
    links: { live: "https://onyangojohnsteven-ship-it.github.io/CAMPUS-CURB/" },
  },
  {
    slug: "amcfood",
    title: "AMCFOOD",
    categories: ["Full-Stack"],
    description:
      "A full-stack food and seafood ordering app with menu browsing, cart management, checkout flows, and relational database integration.",
    links: { repo: "https://github.com/johnnytech-dev/AMCFOOD" },
  },
  {
    slug: "students-management-system",
    title: "Students Management System",
    categories: ["Full-Stack", "Systems"],
    description:
      "A web-based academic administration platform for student records, enrollment workflows, and reporting, deployed on Vercel.",
    // TODO: add the Vercel deployment URL as `live` if you want a live link.
    links: { repo: "https://github.com/johnnytech-dev/STUDENTS-MANAGEMENT-SYSTEM" },
  },
  {
    slug: "yep-activity-management-system",
    title: "YEP Activity Management System",
    categories: ["Full-Stack", "Systems"],
    description:
      "A web prototype for tracking, organizing, and managing youth engagement activities and operational workflows.",
    links: { live: "https://loquacious-treacle-76da89.netlify.app" },
  },
  {
    slug: "academic-systems-engineering-suite",
    title: "Academic & Systems Engineering Suite",
    categories: ["Systems"],
    description: "Core computer science and software engineering work.",
    includes: [
      "Python OOP Campus Library Resource Management System",
      "University Organizational Structure Tree Explorer",
      "Industrial Training Management System (ITMS) MySQL schema",
      "University Course Registration System (UCRS) redesign",
    ],
    links: {},
  },
];
