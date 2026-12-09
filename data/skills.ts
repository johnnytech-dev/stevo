export interface SkillGroup {
  category: string;
  skills: string[];
}

/**
 * Only technologies evidenced by the profile and projects are listed here.
 * Each comment notes where the evidence comes from.
 *
 * TODO: add your confirmed skills (languages, frameworks, tools) to the right groups.
 * Nothing has been added that you have not confirmed.
 */
export const skillGroups: SkillGroup[] = [
  {
    category: "Languages",
    skills: [
      "Python", // Campus Library Resource Management System (Python OOP)
      "SQL", // ITMS MySQL schema, AMCFOOD relational database
    ],
  },
  {
    category: "Backend & Databases",
    skills: [
      "MySQL", // ITMS schema
      "Relational database design", // AMCFOOD, ITMS
    ],
  },
  {
    category: "Cloud & Deployment",
    skills: [
      "AWS", // AWS Student Builder Group workshops
      "Vercel", // Sautika, Students Management System
      "Netlify", // YEP Activity Management System
      "GitHub Pages", // CAMPUS-CURB
    ],
  },
  {
    category: "AI & Voice",
    skills: [
      "Model Context Protocol (MCP)",
      "Agentic AI workflows",
      "Voice-first interfaces",
      "Local-language speech interfaces",
    ],
  },
  {
    category: "Engineering Practice",
    skills: [
      "Full-stack web development",
      "Systems analysis",
      "Software architecture",
      "Object-oriented programming",
    ],
  },
];
