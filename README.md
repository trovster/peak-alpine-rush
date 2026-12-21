![Peak Alpine Rush: One mountain. Endless runs. Unlimited tricks.](public/assets/img/og-image.jpg)

# Peak Alpine Rush

> **One mountain. Endless runs. Unlimited tricks.**

A three-lane downhill freestyle game built with Three.js and TypeScript. Play with a keyboard or touch in a browser with WebGL 2. The production build caches the models and fonts for offline play after the first visit.

## Run locally

Use Node 24 (`.nvmrc`) and run `npm ci`, then `npm run dev`. Run `npm test` for the model and gameplay tests. Run `npm run build` to type-check and bundle into `dist/`, then `npm run preview` to try the production build.

## Skier preview

Choose **Skier preview** on the home screen to try the nine animations. Drag to rotate, scroll or pinch to zoom, and use the left and right arrows to switch motions. **Rear**, **Orbit**, **Wire** and **Rig** change the view. Esc returns to the menu. Click the Peak badge to spin it.

## Choose a run

| Run | Difficulty | Opening line |
| --- | --- | --- |
| Pine Valley | Easy | Stay in the middle for a jump and a long rail. |
| Sunset Ridge | Medium | Grind through the centre and take the ramp. Move right for the stars. |
| Glacier Peak | Hard | Move right for the first ramp, then return to the centre rail. |

Each run starts with a fixed sequence, then continues through seeded, increasingly dense sections. Use `?track=2&seed=42` for a repeatable Sunset Ridge course, or add `&auto` to skip the menu.

## How to play

| Action | Keyboard | Touch |
| --- | --- | --- |
| Change lane | ← / → or A / D | Swipe left or right, or tap either half |
| Jump | ↑, Space or W | Swipe up |
| Backflip | Jump again in the air | Swipe up in the air |
| Tuck / frontflip | ↓ or S on the snow / in the air | Swipe down on the snow / in the air |
| Spin 360° | Change lanes in the air | Swipe sideways in the air |
| Pause / resume | P or Esc | Pause / Resume buttons |

Dodge trees and lift pylons. Hop over rocks, snowmen and fences, or tuck under low banners. Ramps launch automatically. Line up with a rail to grind, or land on one from a jump. Jump off before the end to chain another trick.

Score a point per metre and ten per star. Grinds earn five points per metre before the multiplier. A spin is worth 300 points and a flip is worth 400. Clean tricks and rail entries build a combo up to ×8. Lightning grants a three-second boost and a red shield absorbs one crash. The game saves the best score and distance on this browser. Tap **Best** on the home screen to share a picture of your top score, or **Share score** on the Wipeout screen to share that run. Browsers that can't share files download it instead.

The course and rider physics run independently of the renderer. Tests check reachable lanes over 9 km, play 3 km on 90 seeded courses, and load the GLBs in Three.js.

## GitHub Pages and a custom domain

`.github/workflows/pages.yml` builds the game and deploys it to GitHub Pages on every push to `main`. Set the repository's Pages source to **GitHub Actions**. The build uses relative URLs (`base: './'`), and the workflow takes the public URL from GitHub, so it works unchanged at `trovster.github.io/peak-alpine-rush/` and at `peak-alpine-rush.games.trovster.com` once that custom domain is set in Settings → Pages (plus a DNS `CNAME` to `trovster.github.io`). Each origin has its own offline cache and saved scores.

For a manual build at a particular URL:

```sh
VITE_SITE_URL=https://example.com/par/ npm run build -- --base=/par/
```

## Assets

The game loads the [skier and resort models](public/assets/models/) as GLBs. Run `npm run models` with the supplied `kit/` available to rebuild them. See [artwork notes](docs/artwork.md) for model conventions and animation details.

`brand/` holds the source logo art. `scripts/logo.py` (needs Pillow) exports the logos and icons to `public/assets/ui/`. The [artwork renderer](scripts/artwork.html) uses the same 3D scene as the home screen for the social card and loading backgrounds. `scripts/startup-images.py` generates the iOS launch images into `public/assets/startup/`, which is not committed; CI runs it before the build, and locally use `pip install pillow && npm run startup`.

Palette: Gold `#FDBF04`, Orange `#F86909`, Vermilion `#EE371B`, Deep teal `#03474E`, Vintage Cream `#FFF5E0`.

The "Peak" lettering in `brand/1.ticket.png` and `brand/2.badge.png` was replaced with the one from `brand/3.badge-trick.png` (the lettering mask is `brand/peak-lettering.png`). The loading screen, iOS launch images and title screen use the badge (`assets/ui/logo.webp`); the skier preview uses the ticket (`assets/ui/logo-ticket.webp`).
