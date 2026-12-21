# ryduong.com

Ryan Duong's portfolio: a dark room per section, each with a round, wood-framed window onto an animated scene drawn in coloured ASCII (WebGL2), next to a log of experience and projects.

```sh
npm install
npm run dev      # local dev server
npm run build    # typecheck + production build into dist/
npm run lint
```

Pushing to `main` deploys to GitHub Pages (`.github/workflows/deploy.yml`).

- [docs/architecture.md](docs/architecture.md): how the page is put together (layout, grid snapping, build)
- [docs/ascii-renderer.md](docs/ascii-renderer.md): how the ASCII windows are drawn
- [docs/scenes.md](docs/scenes.md): the four scenes, and how to change or add one
- [docs/editing.md](docs/editing.md): changing text, colours, sizes, the favicon and demo clips

The previous version of the site is archived, unbuilt, in [archive/v1](archive/v1/README.md).
