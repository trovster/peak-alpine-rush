![Peak Alpine Rush: One mountain. Endless runs. Unlimited tricks.](public/assets/img/og-image.jpg)

# Peak Alpine Rush

**One mountain. Endless runs. Unlimited tricks.**

A Babylon.js, low-poly, Temple Run-style skiing game: three lanes, obstacles to dodge, rails to grind and jumps to backflip. Run `npm ci` and `npm run dev` with Node 24 (`.nvmrc`). `npm test` checks gameplay logic; `npm run build` runs TypeScript and produces `dist/`.

## How to play

Ski down the mountain in one of three lanes. Swipe left or right (or ←/→, A/D) to change lane; tapping the left or right half of the screen does the same. Swipe up (↑, W, Space) to hop, and swipe down (↓, S) to tuck under banners. P or Esc pauses. Sound is on by default: switch it off with the speaker button.

- **Dodge** trees and lift pylons: they end the run. **Hop** rocks, snowmen and fences. **Tuck** under banners.
- **Ramps** launch you. In the air, ↑ is a backflip, ↓ a frontflip and a lane change is a 360 spin. Land upright for points and a bigger multiplier (up to ×8); land badly and you stumble and lose your combo.
- **Rails**: ride onto one to grind it for points, and hop off the end for a trick.
- **Pickups:** coins, a boost (speed for three seconds) and a shield (survives one hit).
- The run gets faster, and the course harder, the further you go. The sky moves from morning through the brand stripes to dusk.

The course is built from hand-written patterns (`src/game/Patterns.ts`) and a seeded random number generator: `?seed=42` repeats a course, `?auto` skips the title screen. A test plays 3 km of 30 courses with a simple bot to check that every course can be survived.

## GitHub Pages and a custom domain

`.github/workflows/pages.yml` builds the game and deploys it to GitHub Pages on every push to `main`. Set the repository's Pages source to **GitHub Actions**. The build uses relative URLs (`base: './'`), and the workflow takes the public URL from GitHub, so it works unchanged at `trovster.github.io/peak-alpine-rush/` and at `peak-alpine-rush.games.trovster.com` once that custom domain is set in Settings → Pages (plus a DNS `CNAME` to `trovster.github.io`). Each origin has its own offline cache and saved scores.

For a manual build at a particular URL:

```sh
VITE_SITE_URL=https://example.com/par/ npm run build -- --base=/par/
```

## Assets

`brand/` holds the source logo art. `scripts/logo.py` (needs Pillow) turns it into `public/assets/ui/` (logo, icons) and the social card. `scripts/startup-images.py` generates the iOS launch images into `public/assets/startup/`, which is not committed; CI runs it before the build, and locally use `pip install pillow && npm run startup`.

Palette: Gold `#FDBF04`, Orange `#F86909`, Vermilion `#EE371B`, Deep teal `#03474E`, Vintage Cream `#FFF5E0`.

The "Peak" lettering in `brand/1.ticket.png` and `brand/2.badge.png` was replaced with the one from `brand/3.badge-trick.png` (the lettering mask is `brand/peak-lettering.png`). The loading screen and iOS launch images use the ticket (`assets/ui/logo-ticket.webp`); the title screen uses the badge.
