export interface Profile {
  name: string;
  /** Names people also know him by. */
  alternateNames: string[];
  initials: string;
  location: string;
  /** Headline, split into its three parts. */
  headline: string[];
  bio: string;
  /** Short hero line, paraphrased from the bio. */
  tagline: string;
  focusAreas: string[];
  currentRole: { title: string; organization: string };
  education: { degree: string; institution: string; institutionShort: string; status: string };
  email: string;
  links: {
    github: string;
    githubSecondary: string;
    linkedin: string;
  };
  /**
   * Path to a profile photo in /public (for example "/avatar.jpg").
   * TODO: add a photo to /public and set this path. While it is null, an initials monogram is shown.
   */
  avatar: string | null;
  /**
   * Path to a résumé PDF in /public (for example "/resume.pdf").
   * TODO: add your CV to /public and set this path. The "View Full Résumé" link is hidden while null.
   */
  resumeUrl: string | null;
}

export const profile: Profile = {
  name: "Onyango John Steven",
  alternateNames: ["Steven", "Johnny"],
  initials: "OJS",
  location: "Kampala, Uganda",
  headline: ["Software Engineer", "AI & Voice-First Systems Builder", "Cloud & Full-Stack Developer"],
  bio: "BSc. Software Engineering student at Cavendish University Uganda (CUU) and Software Engineer at RENOA, focused on building voice-first AI applications, local-language speech interfaces, agentic AI workflows (Model Context Protocol), and full-stack web platforms. Active community builder leading cloud and engineering initiatives across Kampala.",
  tagline:
    "I build voice-first AI applications, local-language speech interfaces, agentic AI workflows and full-stack web platforms.",
  focusAreas: [
    "Voice-first AI applications",
    "Local-language speech interfaces",
    "Agentic AI workflows (Model Context Protocol)",
    "Full-stack web platforms",
  ],
  currentRole: { title: "Software Engineer", organization: "RENOA" },
  education: {
    degree: "BSc. Software Engineering",
    institution: "Cavendish University Uganda",
    institutionShort: "CUU",
    status: "Student",
  },
  email: "onyangojohnsteven@gmail.com",
  links: {
    github: "https://github.com/johnnytech-dev",
    githubSecondary: "https://github.com/onyangojohnsteven-ship-it",
    linkedin: "https://www.linkedin.com/in/onyango-john-steven-9794a1376",
  },
  avatar: null,
  resumeUrl: null,
};
