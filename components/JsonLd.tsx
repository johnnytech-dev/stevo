import { profile } from "@/data/profile";
import { siteUrl } from "@/lib/site";

export function JsonLd() {
  const person = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.name,
    alternateName: profile.alternateNames,
    url: siteUrl,
    email: `mailto:${profile.email}`,
    jobTitle: profile.currentRole.title,
    worksFor: { "@type": "Organization", name: profile.currentRole.organization },
    affiliation: { "@type": "CollegeOrUniversity", name: profile.education.institution },
    address: { "@type": "PostalAddress", addressLocality: "Kampala", addressCountry: "UG" },
    knowsAbout: profile.focusAreas,
    sameAs: [profile.links.github, profile.links.githubSecondary, profile.links.linkedin],
  };

  return (
    <script
      type="application/ld+json"
      // JSON.stringify output with "<" escaped is safe to inline.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(person).replace(/</g, "\\u003c") }}
    />
  );
}
