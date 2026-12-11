# Onyango John Steven: Portfolio

A single-page, dark-mode-first developer portfolio built with Next.js (App Router), TypeScript (strict), Tailwind CSS v4 and Framer Motion.

## Getting started

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev      # http://localhost:3000
npm run lint     # ESLint (next/core-web-vitals + TypeScript rules)
npm run build    # production build
npm start        # serve the production build
```

Optional: copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SITE_URL` to your real domain.

## Project structure

```
public/images/          Photos (imported from data/ files)
app/
  layout.tsx            Root layout: fonts, metadata, JSON-LD, skip link
  page.tsx              Home: the 3D world (start screen, drive to each section)
  classic/page.tsx      /classic: regular page with sticky sidebar + scrolling sections
  archive/page.tsx      /archive: table of all projects
  globals.css           Tailwind import, theme tokens, grid/glow utilities
  opengraph-image.tsx   Generated 1200x630 social card (next/og)
  icon.svg              Favicon
  sitemap.ts, robots.ts
components/
  Sidebar.tsx           Intro column (sticky on desktop) with SectionNav and SocialLinks
  Navbar.tsx            Top bar and menu for small screens
  Spotlight.tsx         Mouse-follow glow on large screens
  HoverCard.tsx         Row that highlights on hover while siblings dim
  About.tsx, Experience.tsx, TechStack.tsx, Contact.tsx, Footer.tsx
  explore/              Three.js world (scene.ts), page UI and stop panels
  ContactForm.tsx       Builds a pre-filled mailto: link (no backend)
  projects/             Filterable grid, card, accessible <dialog> modal, links
  Section.tsx, Reveal.tsx, Tag.tsx, ButtonLink.tsx, Avatar.tsx
  MotionProvider.tsx    Respects prefers-reduced-motion for all animations
  JsonLd.tsx            schema.org Person
  icons/BrandIcons.tsx  Inline GitHub and LinkedIn SVGs
data/
  profile.ts            Name, headline, bio, links, avatar
  projects.ts           Typed project list and filter categories
  experience.ts         Experience, leadership and community entries
  skills.ts             Tech stack groups
lib/
  site.ts               Site URL, title, description, nav items
  useActiveSection.ts   IntersectionObserver hook for the nav
  cn.ts                 Class-name helper
```

## 3D homepage

The homepage is an original 3D island built with Three.js, with real physics from cannon-es: a rover with sprung suspension on terrain that matches the visible hills, stacked crates that topple, and ramps on the ring road. Controls: WASD or arrow keys to drive, Shift to boost, Space to jump, R to reset, H to honk, M to mute (on-screen buttons on touch screens). Sounds are synthesised with Web Audio, so there are no audio files. Park on a glowing pad to open that section. The quick-jump buttons and deep links such as `/#projects` take you straight to a stop. The regular site is at `/classic`, and old `/explore` links redirect to `/`. Its panels read from the same `data/` files as the main site, so there is nothing extra to update. Stop positions, colours and scenery live in `components/explore/scene.ts`.

Extras on the 3D homepage (all in `components/explore/`; nothing is sent to a server):

- **Options** (gear button): sound, graphics quality (Auto/Low/Medium/High), "I'm stuck", reset world, and links to Controls, Map, Progress and Behind the scenes. Saved in localStorage (`settings.ts`).
- **Controls**: B or Ctrl to brake, Enter to open the nearby stop, N for the map, drag/wheel to move the camera. On touch screens, drag one finger to drive, use two fingers to rotate or pinch-zoom, and tap the rover to jump. A gamepad also works (`input.ts`). The full list is in the Controls panel.
- **Map** (`Minimap.tsx`): live rover position; pick a stop to get a guide arrow (`guide.ts`).
- **Achievements and circuit** (`achievements.ts`, `circuit.ts`): unlock car colours; timed lap with the best time saved on this device.
- **Behind the scenes** (`CreditsPanel.tsx`): the library list is read from `package.json` at build time (`lib/credits.ts`). Set `SOURCE_REPO_URL` in `CreditsPanel.tsx` to show a source link.
- The 3D engine loads lazily (`engine.ts`) behind a progress bar, pauses when the tab is hidden, and respects `prefers-reduced-motion`.

## Customizing

All content lives in `data/`. Components only render it.

- **Profile and links:** `data/profile.ts`.
- **Profile photo:** put an image in `public/` (e.g. `public/avatar.jpg`) and set `avatar: "/avatar.jpg"` in `data/profile.ts`. It is rendered with `next/image`. Until then an initials monogram is shown.
- **Projects:** add or edit entries in `data/projects.ts`.
  - `categories` drives the filter tabs (`AI & Voice`, `Full-Stack`, `Systems`).
  - `details` (optional) is a longer write-up for the modal; it falls back to `description`.
  - `highlights` (optional) is shown in the modal only when present.
  - A project with no `live` or `repo` link renders as a static card with no modal.
- **Experience:** `data/experience.ts`. Add `period` to show dates.
- **Photos on experience entries:** put the image in `public/images/`, import it at the top of `data/experience.ts`, and set `image: { src, alt, caption }` on the entry. Static imports let `next/image` size it and add a blur placeholder.
- **Tech stack:** `data/skills.ts`. Add only skills you can back up.
- **Colors and fonts:** `app/globals.css` and `app/layout.tsx`. The accent is Tailwind's `cyan`; search and replace to change it.
- **Site URL / SEO copy:** `lib/site.ts`.

## Deploying to Vercel

1. Push this folder to a GitHub repository.
2. In Vercel, choose **Add New → Project** and import the repository. The defaults (framework: Next.js, build: `next build`) work as-is.
3. Under **Settings → Environment Variables**, add `NEXT_PUBLIC_SITE_URL` with your production URL (e.g. `https://your-name.vercel.app` or a custom domain), then redeploy.
4. Optional: add a custom domain under **Settings → Domains**, and update `NEXT_PUBLIC_SITE_URL` to match.

After deploying, check the social card with a link preview tool and submit `/sitemap.xml` in Google Search Console.

## Accessibility and performance notes

- Semantic landmarks, a skip link, visible focus outlines and AA-contrast colors on the dark theme.
- The project modal uses the native `<dialog>` element: focus is kept inside while open, Esc and backdrop clicks close it, and focus returns to the card that opened it.
- Animations go through Framer Motion's `MotionConfig reducedMotion="user"`; smooth scrolling and the modal animation are disabled under `prefers-reduced-motion`.
- Fonts load through `next/font` (self-hosted, no layout shift); the page is statically prerendered.
