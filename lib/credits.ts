// Server-only: reads files at build time. Import it from server components only.
import { readFileSync } from "node:fs";
import path from "node:path";

export interface LibraryCredit {
  name: string;
  version: string;
  license: string;
  /** Source repository, read from the package's own package.json. */
  repository: string | null;
  /** Project website, read from the package's own package.json. */
  homepage: string | null;
  dev: boolean;
}

/** Turns package.json repository values ("git+https://…git", "owner/repo") into a browsable URL. */
function repoUrl(repository: unknown): string | null {
  const raw = typeof repository === "string" ? repository : (repository as { url?: unknown } | null)?.url;
  if (typeof raw !== "string" || !raw) return null;
  let url = raw.replace(/^git\+/, "").replace(/\.git$/, "").replace(/^git:\/\//, "https://");
  if (/^[\w.-]+\/[\w.-]+$/.test(url)) url = `https://github.com/${url}`;
  if (url.startsWith("github:")) url = `https://github.com/${url.slice(7)}`;
  return /^https?:\/\//.test(url) ? url : null;
}

function readJson(file: string): Record<string, unknown> | null {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * The libraries this site uses, read at build time from package.json and each
 * installed package's own package.json (version, licence, links). Nothing is hard-coded.
 */
export function getLibraryCredits(): LibraryCredit[] {
  const root = process.cwd();
  const pkg = readJson(path.join(root, "package.json"));
  if (!pkg) return [];
  const groups: Array<[Record<string, string>, boolean]> = [
    [(pkg.dependencies as Record<string, string>) ?? {}, false],
    [(pkg.devDependencies as Record<string, string>) ?? {}, true],
  ];
  const credits: LibraryCredit[] = [];
  for (const [deps, dev] of groups) {
    for (const [name, range] of Object.entries(deps)) {
      const meta = readJson(path.join(root, "node_modules", ...name.split("/"), "package.json"));
      credits.push({
        name,
        version: typeof meta?.version === "string" ? meta.version : range,
        license: typeof meta?.license === "string" ? meta.license : "see package",
        repository: repoUrl(meta?.repository),
        homepage: typeof meta?.homepage === "string" && /^https?:\/\//.test(meta.homepage) ? meta.homepage : null,
        dev,
      });
    }
  }
  return credits;
}
