# v1 (archived)

The original portfolio site, kept for reference. It isn't built, typechecked, linted or deployed. The live site is the v2 app in `src/` at the repo root.

What's here:

- `index.html`: the v1 page shell (it loaded `/src/main.tsx`, `Cal Sans` and `Montserrat` from Google Fonts)
- `src/`: the v1 React app (`main.tsx`, `pages/`, `components/`, CSS) and its assets (images, videos, the 2026 resume PDF)
- `public/`: v1's public images (`RD.png`, `RD2.png`, `RDfav.png`, `Ryan.png`)

The demo clips v2 shows for DEXTER and CameraService were re-encoded from `src/assets/DexterJuice.mp4`, `DexterPlate.mp4`, `DexterPerson.mp4` and `CamSer1-3.mp4` here.

## Running it again

v1 used packages v2 no longer installs: `@tsparticles/engine`, `@tsparticles/all` and `react-router-dom`. To bring it back up, copy this folder somewhere, give it a `package.json` with those plus React 19 and Vite, move `public/` and `src/` to the top of that project, and run `vite`. The last commit with v1 as the live site (before the v2 rewrite) also has it intact.
