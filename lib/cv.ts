import fs from "node:fs";
import path from "node:path";

/**
 * Public URL of the CV. TODO(owner): add your CV as /public/cv.pdf.
 * Until that file exists, every "Download CV" button renders disabled ("coming soon")
 * and the build still passes.
 */
export const CV_URL = "/cv.pdf";

/** Server-only: true when public/cv.pdf exists at build/render time. */
export function hasCv(): boolean {
  try {
    return fs.statSync(path.join(process.cwd(), "public", "cv.pdf")).isFile();
  } catch {
    return false;
  }
}
