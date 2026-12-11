import { About } from "@/components/About";
import { BirdsCredit } from "@/components/birds/BirdsCredit";
import { BirdsLayer } from "@/components/birds/BirdsLayer";
import { Contact } from "@/components/Contact";
import { Experience } from "@/components/Experience";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { Projects } from "@/components/projects/Projects";
import { Sidebar } from "@/components/Sidebar";
import { TechStack } from "@/components/TechStack";
import type { Metadata } from "next";
import { siteDescription, siteTitle } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: `${siteTitle} (classic view)` },
  description: siteDescription,
  alternates: { canonical: "/classic" },
};

/** The regular, scrollable portfolio (the homepage is the 3D world). */
export default function ClassicPage() {
  return (
    <div id="top">
      <Navbar />
      <div aria-hidden="true" className="bg-grid pointer-events-none absolute inset-x-0 top-0 -z-10 h-[640px]" />
      <div className="mx-auto min-h-screen max-w-7xl px-6 md:px-12 lg:px-24">
        <div className="lg:flex lg:justify-between lg:gap-8">
          <Sidebar />
          <main id="main" tabIndex={-1} className="pt-20 focus:outline-none lg:w-[52%] lg:py-24">
            <About />
            <Projects />
            <Experience />
            <TechStack />
            <Contact />
            <Footer />
            <BirdsCredit />
          </main>
        </div>
      </div>
      <BirdsLayer />
    </div>
  );
}
