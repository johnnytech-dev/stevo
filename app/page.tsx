import Link from "next/link";
import { ExploreWorld } from "@/components/explore/ExploreWorld";
import { profile } from "@/data/profile";
import { getLibraryCredits } from "@/lib/credits";
import { hasCv } from "@/lib/cv";

// Title, description and canonical URL come from the root layout.

export default function HomePage() {
  return (
    <main id="main" tabIndex={-1} className="focus:outline-none">
      <ExploreWorld libraries={getLibraryCredits()} cvAvailable={hasCv()} />
      {/* Plain-text summary for search engines and screen readers. */}
      <div className="sr-only">
        <p>{profile.bio}</p>
        <Link href="/classic">Read the portfolio as a regular page</Link>
      </div>
    </main>
  );
}
