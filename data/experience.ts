import type { StaticImageData } from "next/image";
import awsCommunitySession from "@/public/images/aws-community-session.png";

export interface ExperienceItem {
  role: string;
  organization: string;
  /** TODO: add dates (e.g. "2025 – Present") for each entry. Hidden while undefined. */
  period?: string;
  summary?: string;
  points?: string[];
  kind: "Work" | "Community" | "Leadership";
  /** Optional photo. Import it statically so next/image knows its size and adds a blur placeholder. */
  image?: { src: StaticImageData; alt: string; caption?: string };
}

export const experience: ExperienceItem[] = [
  {
    role: "Software Engineer",
    organization: "RENOA",
    kind: "Work",
    summary: "Systems analysis, full-stack web development, and software architecture.",
  },
  {
    role: "Core Team Member & Workshop Leader",
    organization: "AWS Student Builder Group (CUU)",
    kind: "Community",
    points: [
      "Co-organized and led technical sessions, including Introduction to AWS at Cavendish University Uganda.",
      "Participated in AWS Student Community Days at MUBS and UTAMU.",
    ],
    image: {
      src: awsCommunitySession,
      alt: "Students seated at desks with laptops and phones during a tech community session, several wearing AWS Builder Center T-shirts.",
      // TODO: name the specific event and venue if you want them in the caption.
      caption: "AWS student builder community session",
    },
  },
  {
    role: "Organizing Committee Member",
    // TODO: replace with the full institution / branch name, e.g. "IEEE Student Branch, <institution>".
    organization: "IEEE Student Branch",
    kind: "Leadership",
    // TODO: add role details and a short description of your contributions.
  },
];
