export interface ExperienceItem {
  role: string;
  organization: string;
  /** TODO: add dates (e.g. "2025 – Present") for each entry. Hidden while undefined. */
  period?: string;
  summary?: string;
  points?: string[];
  kind: "Work" | "Community" | "Leadership";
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
  },
  {
    role: "Organizing Committee Member",
    // TODO: replace with the full institution / branch name, e.g. "IEEE Student Branch, <institution>".
    organization: "IEEE Student Branch",
    kind: "Leadership",
    // TODO: add role details and a short description of your contributions.
  },
];
