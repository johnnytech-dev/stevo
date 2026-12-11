import { profile } from "@/data/profile";
import { PrivacyNote } from "./PrivacyNote";

const linkClass = "font-medium text-slate-300 hover:text-cyan-300";

/** Credits line at the end of the content column. */
export function Footer() {
  return (
    <footer className="max-w-md pb-16 text-sm text-slate-400 sm:pb-0">
      <p>
        Designed and built by {profile.name}. Coded with{" "}
        <a href="https://nextjs.org/" target="_blank" rel="noopener noreferrer" className={linkClass}>
          Next.js
        </a>{" "}
        and{" "}
        <a href="https://tailwindcss.com/" target="_blank" rel="noopener noreferrer" className={linkClass}>
          Tailwind CSS
        </a>
        , deployed with{" "}
        <a href="https://vercel.com/" target="_blank" rel="noopener noreferrer" className={linkClass}>
          Vercel
        </a>
        . Text is set in Inter and JetBrains Mono.
      </p>
      <PrivacyNote className="mt-4 text-xs leading-relaxed text-slate-500" />
      <p className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <span>
          &copy; {new Date().getFullYear()} {profile.name}
        </span>
        <a href="#top" className="hover:text-cyan-300">
          Back to top ↑
        </a>
      </p>
    </footer>
  );
}
