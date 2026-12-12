# Backlog

## Open

- Improve the site's graphics and visual design (asked 2026-12-11).
- SEO: close every gap a crawler or social preview can see (asked 2026-12-11).
- Portfolio generator: it already exists as
  [Life-Experimentalist/portfolio-creator](https://github.com/Life-Experimentalist/portfolio-creator).
  Bring it up to date with this site once the two items above are done.
- FOSSA: ignore the findings that cannot be fixed in code (needs a signed-in
  session), and add the elkjs license line to `public/third-party-notices.txt`.
- Look through the VKrishna04/VKrishna04 profile repo for anything reusable in
  the portfolio (asked 2026-12-12).
- Make the portfolio generative in the style of A2UI: the JSON is the single
  source of truth and the UI is composed from it, so a portfolio can be built
  from data alone (asked 2026-12-12). Feeds the generator too.
- Project page header cover: wire resolveProjectCover into ProjectDetail.jsx (cards already use it).
- 2026-12-12 Home animation regressed after the Package B / A2UI changes: find the cause and restore it.
- 2026-12-12 Project cards: hover popover (or small modal) showing the details removed from the card (stats, extra tags, languages, dates, links).
- 2026-12-12 Project cards: show the older GitHub repo social preview (opengraph / repo social image, when it exists) on hover, loaded lazily on hover only.
- 2026-12-12 Project cards: use each project's logo or icon where one exists (settings, .portfolio manifest, repo assets).
