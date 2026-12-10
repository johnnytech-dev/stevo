import type { Metadata } from "next";
import { ExploreWorld } from "@/components/explore/ExploreWorld";
import { profile } from "@/data/profile";

export const metadata: Metadata = {
  title: "Explore in 3D",
  description: `Drive around a 3D island to explore ${profile.name}'s projects, experience and skills.`,
  alternates: { canonical: "/explore" },
};

export default function ExplorePage() {
  return (
    <main id="main" tabIndex={-1} className="focus:outline-none">
      <ExploreWorld />
    </main>
  );
}
