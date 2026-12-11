import { ExternalLink } from "lucide-react";
import type { LibraryCredit } from "@/lib/credits";
import { PrivacyNote } from "../PrivacyNote";

/**
 * TODO(owner): set REPO_URL to the public URL of this site's source repository.
 * Left empty on purpose: it is not filled in automatically and no URL is guessed.
 */
export const REPO_URL: string | null = null;

const link = "text-cyan-300 underline underline-offset-2 hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-cyan-400";

function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer noopener" className={link}>
      {children}
      <ExternalLink className="ml-0.5 inline size-3 align-baseline" aria-hidden="true" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

export function CreditsPanel({ libraries }: { libraries: LibraryCredit[] }) {
  const runtime = libraries.filter((l) => !l.dev);
  const tooling = libraries.filter((l) => l.dev);

  const list = (items: LibraryCredit[]) => (
    <ul className="mt-2 divide-y divide-slate-800 text-sm">
      {items.map((l) => {
        // Prefer the project's official website; fall back to its repository.
        const href = l.homepage ?? l.repository;
        return (
          <li key={l.name} className="flex flex-wrap items-baseline justify-between gap-x-3 py-1.5">
            <span>
              {href ? <ExtLink href={href}>{l.name}</ExtLink> : <span className="text-slate-100">{l.name}</span>}{" "}
              <span className="font-mono text-xs text-slate-500">{l.version}</span>
            </span>
            <span className="text-xs text-slate-400">{l.license || "TODO: licence not found"}</span>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="space-y-6 text-sm text-slate-300">
      <section>
        <h3 className="font-semibold text-slate-100">How it&apos;s built</h3>
        <p className="mt-2">
          A Next.js App Router site written in TypeScript. The island is drawn with three.js (WebGL), and the rover is a
          cannon-es raycast vehicle: real suspension, friction and collisions with the crates, trees and ramps. Interface panels
          use React and Tailwind CSS. The island is built from code at load time: no 3D model files.
        </p>
        <p className="mt-2">
          The island runs in your browser. Settings, achievements and your best lap are kept in this browser&apos;s local storage
          and never leave your device. The only server code is the small route that answers AI guide questions.
        </p>
        <PrivacyNote className="mt-2" />
      </section>

      <section>
        <h3 className="font-semibold text-slate-100">Libraries</h3>
        <p className="mt-1 text-xs text-slate-500">Read from package.json when the site was built.</p>
        {list(runtime)}
        <h4 className="mt-4 text-xs font-semibold tracking-wider text-slate-400 uppercase">Build tools</h4>
        {list(tooling)}
      </section>

      <section>
        <h3 className="font-semibold text-slate-100">Sound, fonts and assets</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            All sounds (engine, horn, thuds and chimes) are synthesised live with the Web Audio API. No audio files or
            third-party recordings are used.
          </li>
          <li>
            Fonts: Inter and JetBrains Mono, both under the SIL Open Font License, served by{" "}
            <code className="font-mono text-xs">next/font</code>.
          </li>
          <li>Icons: Lucide (ISC licence).</li>
          <li>Textures, signs and the sky are generated in code; there are no image or model assets in the 3D world.</li>
          <li>
            {/* TODO(owner): add the photographer and licence of public/images/aws-community-session.png. */}
            Photo of the AWS student builder community session (classic site, Experience): credit to be added.
          </li>
        </ul>
      </section>

      <section>
        <h3 className="font-semibold text-slate-100">Inspiration</h3>
        <p className="mt-2">
          Inspired by <ExtLink href="https://bruno-simon.com">Bruno Simon&apos;s portfolio</ExtLink>. The code, models, sounds
          and art here are original; nothing was copied from it.
        </p>
      </section>

      <section>
        <h3 className="font-semibold text-slate-100">Source code</h3>
        <p className="mt-2">
          {REPO_URL ? (
            <ExtLink href={REPO_URL}>View the source repository</ExtLink>
          ) : (
            <span className="text-slate-400">Source repository link coming soon.</span>
          )}
        </p>
      </section>
    </div>
  );
}
