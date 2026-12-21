![Peak Alpine Rush: One mountain. Endless runs. Unlimited tricks.](public/assets/img/og-image.jpg)

# Peak Alpine Rush

**One mountain. Endless runs. Unlimited tricks.**

A Babylon.js, low-poly, Temple Run-style skiing game: three lanes, obstacles to dodge, rails to grind and jumps to backflip. Run `npm ci` and `npm run dev` with Node 24 (`.nvmrc`). `npm test` checks gameplay logic; `npm run build` runs TypeScript and produces `dist/`.

Swipe, or use ←/→ (A/D), to change lane. Tap the left or right half of the screen to do the same. P or Esc pauses.

## GitHub Pages and a custom domain

`.github/workflows/pages.yml` builds the game and deploys it to GitHub Pages on every push to `main`. Set the repository's Pages source to **GitHub Actions**. The build uses relative URLs (`base: './'`), and the workflow takes the public URL from GitHub, so it works unchanged at `trovster.github.io/peak-alpine-rush/` and at `peak-alpine-rush.games.trovster.com` once that custom domain is set in Settings → Pages (plus a DNS `CNAME` to `trovster.github.io`). Each origin has its own offline cache and saved scores.

For a manual build at a particular URL:

```sh
VITE_SITE_URL=https://example.com/par/ npm run build -- --base=/par/
```

## Assets

`brand/` holds the source logo art. `scripts/logo.py` (needs Pillow) turns it into `public/assets/ui/` (logo, icons) and the social card. `scripts/startup-images.py` generates the iOS launch images into `public/assets/startup/`, which is not committed; CI runs it before the build, and locally use `pip install pillow && npm run startup`.

Palette: Gold `#FDBF04`, Orange `#F86909`, Vermilion `#EE371B`, Deep teal `#03474E`, Vintage Cream `#FFF5E0`.
