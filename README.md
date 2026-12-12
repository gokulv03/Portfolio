# Portfolio

Personal portfolio of Gokul Vemulapalli, electrical engineer.

Built with Vite, React, GSAP and three.js. The work page (`/`) leads to four
projects, each told as a 3D film that plays as you scroll (`/work/…`), and to a
personal page (`/personal`).

## Run it

```bash
npm install
npm run dev
```

The dev server starts on http://localhost:3000. Add `?fps` to any address to
see the frame rate.

```bash
npm run build
```

writes the production site to `dist/`, with one HTML file per page so that each
has its own title and picture when its link is shared. On Vercel the site's
address is picked up by itself; anywhere else, set `SITE_URL`.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/pages.js` | Every page: address, title, description, share picture, what comes next |
| `src/App.jsx` | Loading pages, moving between them, the boot hand-over |
| `src/components/` | One file per section or story |
| `src/three/film.js` | What the project stories share: camera shots, glow, the render loop |
| `src/three/` | The scenes themselves |
| `src/lib/pace.js` | Draws fewer pixels on devices that cannot keep up |
| `src/lib/` | The numbers and logic behind each story |
| `public/share/` | The pictures shown when a link is shared (1200 × 630) |
| `public/work/` | Each story's first shot, drawn on transparency, for the work list (wide and phone-shaped) |
| `src/index.css` | All styling; design tokens are at the top |

## Notes

- Dark only, by design.
- Visitors who have "reduce motion" switched on get still pictures and no
  pinned scenes.
- The typefaces are served from the site itself (licences in `src/fonts/`).
