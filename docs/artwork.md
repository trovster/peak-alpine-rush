# Artwork notes

## Model sources

The playable build reads the binary glTF files in `public/assets/models/`. Run `npm run models` to rebuild them with Node and Three.js. This copies `kit/outputs/Peak-Skier-Game.glb` unchanged to `skier.glb` and exports the resort from `scripts/models.mjs`. The kit preview and high-detail model stay out of the web bundle.

All distances use metres. Y points up. The piste runs down −Z. The skier faces +Z in the kit and turns 180° for the chase camera. The kit's 23-joint skin retains its vertex colours and nine animations. `SkierModel.ts` removes the vertical Flight track from a copy of each clip because the simulation supplies takeoff, gravity and rail height. The Backflip clip is sampled by rotation angle and reversed for frontflips. Lane changes in the air use CrossSkis with a 360° turn.

The resort props use flat-shaded, vertex-coloured meshes. Each repeated model is drawn with one instanced batch. The ramp rises 1.1 m over 6 m. Rail sections are 8 m long at a height of 0.5 m and stretch to match the spacing of rows. Keep these measurements in sync with `Course.ts`, `Skier.ts` and `Sim.ts`. The sky and piste GLBs are base meshes. Their shaders add the sun, clouds, stars, moving snow and ski tracks.

## Retro Resort artwork

The badges, palette and lettering come from `brand/`. The splash and the menu use the circular badge, and the skier preview uses the ticket. Regenerate the WebP logos and app icons with `python3 scripts/logo.py` and Pillow. Anton and Barlow are bundled locally through Fontsource. The fonts and Three.js have notices in `public/assets/licenses/`.


## Rendering the loading screens and social card

Start `npm run dev` and open `/scripts/artwork.html` on the local Vite server. The renderer uses the Pine Valley home scene and positions the gondola above the chalet. It hides the playable skier and places the trick badge on the left. Click the image to save the 1200 × 630 JPEG.

Use `/scripts/artwork.html?landscape` and `/scripts/artwork.html?portrait` to render the loading backgrounds with the skier in Glide. Save the three outputs in `public/assets/img/`. The badge and progress bar are drawn separately in `index.html`. The share card in `src/ui/Share.ts` draws the badge and a score over `loading-landscape.webp`.
