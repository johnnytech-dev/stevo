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

The homepage is an original 3D island built with Three.js, with real physics from cannon-es: a rover with sprung suspension on terrain that matches the visible hills, stacked crates that topple, and ramps on the ring road. Controls: WASD or arrow keys to drive, Shift to boost, Space to jump, R to reset, H to honk, M for the map, L to mute (on-screen buttons on touch screens). Sounds are synthesised with Web Audio, so there are no audio files. Park on a glowing pad to open that section. The quick-jump buttons and deep links such as `/#projects` take you straight to a stop. The regular site is at `/classic`, and old `/explore` links redirect to `/`. Its panels read from the same `data/` files as the main site, so there is nothing extra to update. Stop positions, colours and scenery live in `components/explore/scene.ts`.

Extras on the 3D homepage (all in `components/explore/`; game data stays in this browser):

- **Home** (house button): the intro text and shortcuts to Options, Controls, Map, Achievements, Circuit and Behind the scene, plus contact links read from `data/profile.ts` (`HomePanel.tsx`).
- **Options** (gear button): sound (synced with the mute icon and L), graphics quality (Auto/Low/Medium/High; Auto picks Low on weak or small devices and steps down on a low frame rate), "I'm stuck!", reset world, and the renderer in use (WebGL 2; three.js's WebGPU renderer is not used). Saved in localStorage (`settings.ts`).
- **Controls** (`ControlsPanel.tsx`): tabs for Mouse & Keyboard, Mobile & Tablet and Gamepad. Gamepad (`input.ts`): left stick steer, LT accelerate, RT reverse ("Swap triggers" flips them), B boost, Y jump, X brake, A interact or close, right stick camera, L3 honk, Select respawn, Start pause.
- **Interact prompt**: on or near a pad, Enter (or A) opens or closes it; the Unstuck button moves the car to the nearest safe spot.
- **Map** (M, N or the map button; `Minimap.tsx`): live position and heading; pick a stop to get a guide arrow (`guide.ts`).
- **Pause**: Escape (when nothing is open) or gamepad Start stops rendering, physics and sound. The tab being hidden does the same.
- **Achievements** (`achievements.ts`, `AchievementsPanel.tsx`): time spent, each pad, honk, jump, boost, brake, map, crates and the circuit. Rewards: six car colours and a glow trail (`glowTrail.ts`), with an in-page "Reset achievements" confirm.
- **Circuit** (`circuit.ts`, `CircuitPanel.tsx`): timed lap through gates with Start, Restart and End, today's best (resets at local midnight, with a countdown) and a personal best. Scores are saved on this device only; there is no leaderboard.
- **Behind the scene** (`CreditsPanel.tsx`): the library list is read from `package.json` at build time (`lib/credits.ts`). Set `REPO_URL` in `CreditsPanel.tsx` to show a source link (left as a TODO).
- The 3D engine and every panel load lazily (`engine.ts`, `next/dynamic`) behind a progress bar, and `prefers-reduced-motion` is respected.

## AI guide, voice control, CV, case studies and analytics

- **AI guide** (chat button, or "Ask AI" in the top nav): answers questions using only the portfolio data. `lib/portfolioContext.ts` builds its context from the same `data/` files the pads use. The browser calls `app/api/guide/route.ts`, which calls Claude on the server, so the API key never reaches the client. Limits: 500 characters per question, the last 8 messages of history, 8 questions a minute and 40 a day per visitor. The limiter in `lib/rateLimit.ts` is in-memory, so it is best effort on serverless. If `ANTHROPIC_API_KEY` is missing or the call fails, the chat shows a friendly fallback, and the 3D scene is never affected. Answers can offer "Go to" buttons that take the rover to a pad. Reading answers aloud uses `speechSynthesis` and is off by default.
- **Voice control** (mic button, `components/voice/`): uses the browser's Web Speech API. The button is hidden where the API is missing, which includes Firefox. The microphone is requested only after a tap. Commands are data in `commands.ts`, matched loosely by `match.ts`. Extra phrases and languages go in `aliases.ts`: the Swahili entries are **unverified placeholders** and Luganda is empty, and both are disabled until you review them. When no command matches, you can send the phrase to the AI guide. The mic in the chat box dictates a question.
- **CV**: put your CV at `public/cv.pdf`. Until that file exists, the "Download CV" buttons on the Experience and Contact pads and on `/classic` are shown disabled (`lib/cv.ts`, `components/CvButton.tsx`).
- **Case studies**: `data/caseStudies.ts` has a template per project (Problem, My role, Stack, What I built, Result). Fields are pre-filled only from facts already in `data/projects.ts`; the rest are `null` with a TODO. A case study is shown in the Projects pad and in the `/classic` project dialog only when every field is filled in. Until then, the normal project view is shown.
- **Analytics** (`lib/analytics.ts`, `components/Analytics.tsx`): [Umami](https://umami.is), which sets no cookies and honours Do Not Track. It loads only when `NEXT_PUBLIC_UMAMI_WEBSITE_ID` is set, after the page is idle. Events: `pad-open` (which pad), `cv-download`, `contact-click` (email/github/linkedin), `guide-open`, `guide-question` (a count only, never the text), `voice-used` (command id only), `classic-click`, and `first-interaction` (a coarse time bucket). No personal data, chat text or audio is ever sent.

### Environment variables

Copy `.env.example` to `.env.local` for local development, and add the same names under **Vercel → Settings → Environment Variables**. Never commit real values.

| Name | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Canonical site URL for metadata, sitemap and JSON-LD. |
| `ANTHROPIC_API_KEY` | For the AI guide | Server-only key for the Claude API. Without it, the guide shows its fallback message. |
| `GUIDE_MODEL` | No | Claude model for the guide. Defaults to `claude-opus-5-5`; for example, set `claude-haiku-5-5` to lower cost. |
| `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | For analytics | Website ID from Umami. Analytics stays off when unset. |
| `NEXT_PUBLIC_UMAMI_SRC` | No | Umami script URL if you self-host. Defaults to `https://cloud.umami.is/script.js`. |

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
3. Under **Settings → Environment Variables**, add `NEXT_PUBLIC_SITE_URL` with your production URL (e.g. `https://your-name.vercel.app` or a custom domain), plus `ANTHROPIC_API_KEY` and `NEXT_PUBLIC_UMAMI_WEBSITE_ID` if you want the AI guide and analytics (see [Environment variables](#environment-variables)), then redeploy.
4. Optional: add a custom domain under **Settings → Domains**, and update `NEXT_PUBLIC_SITE_URL` to match.

After deploying, check the social card with a link preview tool and submit `/sitemap.xml` in Google Search Console.

## Accessibility and performance notes

- Semantic landmarks, a skip link, visible focus outlines and AA-contrast colors on the dark theme.
- The project modal uses the native `<dialog>` element: focus is kept inside while open, Esc and backdrop clicks close it, and focus returns to the card that opened it.
- Animations go through Framer Motion's `MotionConfig reducedMotion="user"`; smooth scrolling and the modal animation are disabled under `prefers-reduced-motion`.
- Fonts load through `next/font` (self-hosted, no layout shift); the page is statically prerendered.
