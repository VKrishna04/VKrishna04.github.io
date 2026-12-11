# Generative pages: an A2UI-style layout layer over settings.json

Status: design, not built. Written 2026-12-12 against `main` at `fe222cf`.
Nothing here starts until the builders currently editing `src/` and the SEO
scripts have merged.

The ask: pages generated from JSON the way A2UI does it, with JSON as the
single source of truth. Content is already in `public/settings.json`; layout is
hardcoded in about 7,400 lines of `src/pages/*.jsx`. This moves layout into JSON
without changing how the site is served, prerendered or credited.

## 1. What "A2UI-style" means here

A2UI (a2ui.org) separates three things: a catalog of components the client
trusts, a flat list of component instances that reference each other by id, and
a data model that components read through JSON pointer bindings. The client owns
rendering; the JSON never carries HTML, CSS or code. We take exactly that:

- **A catalog.** A fixed set of named React components (Hero pieces, SkillGrid,
  Timeline and so on, section 3). A layout can only name these.
- **A flat component list.** Each page is an array of `{id, component, ...props}`
  with one `id: "root"`, children referenced by id. This is the same shape as an
  A2UI `updateComponents` payload, so the public endpoint (section 6) is a
  mechanical wrap and not a second format.
- **Bindings into data.** A prop is either a literal or `{"@path": "/home/name"}`,
  an RFC 6901 pointer into the page's data model. The data model is the resolved
  settings.json plus page context (section 2).

What we deliberately do not copy:

- **No LLM at runtime.** Layouts are static files, written ahead of time by a
  person or an agent. Nothing generates UI per visitor.
- **No streaming.** A page is one complete layout: no incremental
  `updateDataModel` patches, no `deleteSurface`.
- **No actions back to an agent.** Buttons are links or local behaviour (copy
  to clipboard). No event channel, no two-way binding, no forms.
- **No catalog negotiation, `@call` functions or list templates** at first.
  List components take the whole array as one bound prop.
- **No change to delivery.** `scripts/prerender.js` stays the SEO path.

## 2. The page format

A page layout lives under an optional `pages` key in settings.json:

```json
"pages": {
  "home":  { "version": 1, "components": [ ... ] },
  "about": { "version": 1, "preset": "default" }
}
```

Rules:

- `pages` is optional, and so is each page. A missing page uses the default
  layout shipped in the bundle (`src/a2ui/layouts/<page>.json`). A fork with no
  `pages` key renders exactly as today. Bundling the defaults also means Home
  needs no second fetch before first paint.
- `preset` picks a named default layout (only `"default"` at first). If
  `components` is present it wins.
- Each component: `id` (unique, `[a-z0-9-]+`), `component` (a catalog name),
  optional `children` (array of ids) or `child` (one id), optional `visible`
  (boolean or binding, default true), then the component's own props.
- A binding is `{"@path": "/pointer"}` with an optional `"default"` value used
  when the pointer resolves to `undefined`. Any prop can be bound.
- The data model a page sees is the settings object after
  `resolveDerivedValues` (`src/utils/awards.js`, so `{{prizeTotal}}` is already
  substituted), plus a reserved `/page` branch for route context:
  `/page/project` on a project detail page, `/page/projects` for the project
  index, `/page/stats` for CodeLedger data. `page` is not a settings key today;
  the schema will reserve it.
- `@path` was chosen over A2UI v0.9's bare `path` because several of our props
  are themselves named `path` or `link`, and an `@` key cannot collide with a
  prop. The endpoint translates if the owner picks v0.9 on the wire (section 8).

### Home, as today's settings would express it

Home is a single full-screen hero today (`src/pages/Home.jsx`). This layout
reproduces that exact order and binds every value that `Home.jsx` reads; it
adds nothing:

```json
{
  "version": 1,
  "components": [
    { "id": "root", "component": "HeroScreen",
      "background": { "@path": "/home/background" },
      "animations": { "@path": "/home/animations" },
      "children": ["avatar", "title", "roles", "intro", "location",
                   "actions", "socials", "scroll"] },
    { "id": "avatar", "component": "Avatar",
      "image": { "@path": "/home/profileImage" } },
    { "id": "title", "component": "HeroTitle",
      "greeting": { "@path": "/home/greeting" },
      "name": { "@path": "/home/name", "default": "Your Name" },
      "gradient": { "@path": "/home/nameGradient" } },
    { "id": "roles", "component": "Typewriter",
      "strings": { "@path": "/home/typewriterStrings" },
      "options": { "@path": "/home/animations/typewriterSettings" } },
    { "id": "intro", "component": "Text", "variant": "lead",
      "text": { "@path": "/home/description" } },
    { "id": "location", "component": "Badge",
      "visible": { "@path": "/home/location/show" },
      "text": { "@path": "/home/location/text" } },
    { "id": "actions", "component": "ButtonRow",
      "buttons": { "@path": "/home/buttons" },
      "copyData": { "@path": "/home/copyData" } },
    { "id": "socials", "component": "SocialLinks",
      "platforms": { "@path": "/social/platforms" }, "filter": "showInHome" },
    { "id": "scroll", "component": "ScrollIndicator",
      "visible": { "@path": "/home/showScrollIndicator", "default": true } }
  ]
}
```

Moving the social row above the buttons is a one-line change to
`root.children`, the common edit the creator offers first (section 5).

## 3. The catalog

The catalog is the list of components a layout may name. Each entry is a React
component plus a props schema. Props schemas live in
`public/schemas/settings/pages.schema.json` (section 5), which keeps the rule
from AGENTS.md that the schema is the source of truth.

Layout primitives (new, small):

| Name | Props | Notes |
|---|---|---|
| `Page` | `children` | Plain root for non-hero pages; a stagger container. |
| `Section` | `heading`, `subheading`, `anchor` (bool), `children` | Renders `<section aria-labelledby>`; with `anchor`, gets `id` = component id and `data-section-anchor` so `useSectionAnchors` keeps working. |
| `Columns` | `columns` (`{mobile,tablet,desktop}` 1..4), `gap`, `children` | Responsive grid, maps to the existing `skillsGridColumns` shape. |
| `Stack` | `align` (`start`/`center`), `children` | Vertical group. |
| `Heading` | `text`, `level` (1..3), `gradient` | Validator allows one level 1 per page. |
| `Text` | `text`, `variant` (`body`/`lead`/`muted`) | Plain text, no markup. |
| `Markdown` | `text` | Same renderer as `ProjectReadme` (lazy). |
| `Badge` | `text`, `icon` | Location pill, status chips. |
| `Image` | `src`, `alt` (required), `caption` | `alt` must resolve to text. |

Content components (extracted from today's pages; the JSX moves, it is not
rewritten):

| Name | Source today | Props |
|---|---|---|
| `HeroScreen` | `Home.jsx` outer motion div + `AnimatedBackground` | `background`, `animations`, `children` |
| `Avatar` | `Home.jsx` profile image, `About.jsx` image | `image` (profileImage shape), `size` |
| `HeroTitle` | `Home.jsx` greeting + name | `greeting`, `name`, `gradient` |
| `Typewriter` | `Home.jsx` | `strings`, `options` |
| `ButtonRow` | `Home.jsx` buttons + copy button | `buttons`, `copyData` |
| `SocialLinks` | `Home.jsx`, `Contact.jsx` | `platforms`, `filter` |
| `ScrollIndicator` | `Home.jsx` | none |
| `ProseBlock` | `About.jsx` title + paragraphs | `title`, `paragraphs` |
| `DsaActivity` | `About.jsx` + `DSAHeatmap.jsx` | `config` (`/codeLedger/widget`), `data` (`/page/stats`) |
| `ExperienceTimeline` | `TechnicalExperience.jsx` | `categories` |
| `SkillGrid` | `About.jsx` skills | `heading`, `categories`, `layout` (`grid`/`masonry`), `columns` |
| `AchievementList` | `About.jsx` achievements | `heading`, `items` |
| `StatsRow` | `About.jsx` stats, `ProjectDetail.jsx` metrics | `items` (`{label,value}`) |
| `ProjectHeader` | `ProjectDetail.jsx` header | `project` |
| `TechTags` | `ProjectDetail.jsx`, `ProjectCard.jsx` | `items`, `style` (`/projects/tagStyles`) |
| `HighlightList` | `ProjectDetail.jsx` | `items` |
| `ManifestSections` | `ProjectDetail.jsx` `Section` switch | `sections` |
| `ProjectGallery` | `ProjectGallery.jsx` | `media`, `name` |
| `ProjectReadme` | `ProjectReadme.jsx` | `readme` |
| `ProjectGrid` | `Projects.jsx` cards (late, see 7) | `projects`, `filter`, `limit` |
| `ContactActions` | `Contact.jsx` quick actions | `actions`, `copy` |
| `ContactInfo` | `Contact.jsx` | `contact` |

Values that appear in a prop schema as colours accept what settings already
accept (`common.schema.json` colour type). There is no `className` or `style`
prop; visual variation is by enum props (`variant`, `layout`). That keeps an
agent-written layout from breaking the theme (owner decision 5).

`Navbar`, `Footer`, `NextPageNav`, `PrivacyNotice` and `ScrollToTop` stay outside
`<main>` in `App.jsx` and are never catalog entries. Layouts own only the content
of `<main>`. In particular the footer credit is not something a layout can omit.

## 4. Rendering

New code under `src/a2ui/`:

- `catalog.js`: name to component map. Home's entries are imported eagerly so
  first paint is unchanged. Everything else is `React.lazy`, one chunk per heavy
  entry (`DsaActivity`, `ProjectReadme`, `Markdown`, `ProjectGallery`).
- `bindings.js`: resolves `@path` pointers (RFC 6901, `~0`/`~1` escapes)
  against the data model, applies `default`.
- `validate.js`: graph checks (below). Pure JS, imported by both the renderer
  (dev only) and a Node script.
- `PageRenderer.jsx`: takes `{layout, data}`, indexes components by id, renders
  from `root` recursively. Each child is wrapped in an error boundary so one bad
  entry cannot blank the page. Parents with stagger animation (`HeroScreen`,
  `Page`) wrap each child in a `motion` item, which is how `Home.jsx` animates
  today.
- `layouts/*.json`: the default layouts. Route files stay. `Home.jsx` becomes a thin wrapper that fetches settings (as it
does now), picks `settings.pages?.home ?? defaultHome`, and renders
`PageRenderer`. `App.jsx` routes and its lazy imports do not change. The
per-route title, canonical and JSON-LD logic in `App.jsx` and the SEO effect in
`ProjectDetail.jsx` are not part of layouts; the detail page's effect moves into
a `useProjectMeta` hook called by the wrapper.

**Prerender.** `prerender.js` loads each route in headless Chromium, waits for
`networkidle2`, then polls until `#root` text contains none of
`LOADING_MARKERS` (`"Loading projects"`, `"Loading..."`), and rejects pages with
under 500 chars of markup or 400 of text. The renderer's `Suspense` fallback for
lazy catalog entries renders an `sr-only` "Loading..." span, so the existing poll
already waits for every chunk. No prerender change is needed. Two coupling
points must survive: project pages extract the card icon from
`main h1`'s parent `svg` (so `ProjectHeader` keeps `h1` and icon in one parent),
and `/projects` collects `a[href^="/projects/"]` links.

**Accessibility.** One `h1` per page (validator); `Section` is a landmark
labelled by its heading; `Image` and `Avatar` require alt text; motion respects
`prefers-reduced-motion`; DOM order is `children` order.

**Errors.** Two strictness levels, on purpose:

- Build time (`scripts/validate-layouts.js`, added to `validate:settings`):
  JSON Schema on shape, then the checks JSON Schema cannot express: exactly one
  `root`; unique ids; every `children`/`child` id exists; no cycles; no component
  reachable twice; unknown component names fail; every `@path` on a required
  prop must resolve against the built data model (error), on an optional prop
  may be missing (warning); one `h1`. Orphan components are a warning. This
  runs on the default layouts too, so the shipped defaults are tested.
- Runtime: an unknown component or a failed binding renders nothing for that
  node and logs `console.warn` in development. A layout that fails validation
  entirely falls back to the default layout for that page.
- Project manifests from other repos keep today's rule: `ManifestSections`
  skips section types it does not know, silently, so a repo can ship a newer
  manifest than the portfolio understands.

## 5. Schema and the creator

New file `public/schemas/settings/pages.schema.json`, referenced from the root
`settings.schema.json` as `"pages": { "$ref": "schemas/settings/pages.schema.json" }`.
The root has `additionalProperties: true`, so a creator that has not synced yet
still accepts a settings.json with `pages`.

Shape (draft-07, like the rest):

- `pages`: object with optional `home`, `about`, `projectDetail`, `contact`,
  `stats`, `projects`, `resume`, each a `layout`. `additionalProperties: false`
  so a typo in a page name is caught.
- `definitions.layout`: `{version: 1, preset?: "default", components?: [component]}`.
- `definitions.binding`: `{"@path": string (pointer pattern), "default"?: any}`.
- `definitions.component`: `id`, `component` (enum of catalog names),
  `children`, `child`, `visible`, plus one `if component = X then props per X`
  clause per catalog entry under `definitions.catalog.X`. Every prop type is
  `oneOf [its literal type, binding]`.

The creator's `sync:schema` already copies every `schemas/settings/*.schema.json`,
so the new file travels with no script change (then `derive:starter`, as today).

How the creator offers it: nothing with the Home slice (forks get the
defaults). Next, a "Layout" step in `src/data/steps.js`: per page a `preset`
select and a reorderable list of `root.children` with show/hide toggles, on the
existing `ListEditor`. It writes `pages.<page>.components` only when the user
changed something, so untouched pages follow future default improvements.
Later: more presets (a split hero, say) and a JSON editor validated against the
same schema. No drag-and-drop editor is planned.

## 6. The same surface as A2UI messages

At build, `scripts/generate-ai-data.js` (it already writes `public/api/*.json`)
renders each migrated page to A2UI messages:

- `createSurface` with `surfaceId` = page name and `catalogId` =
  `https://vkrishna04.me/a2ui/catalog/v1/catalog.json` (the site's own origin
  for forks, via `getSiteUrl`).
- `updateComponents` with the page's component list, unchanged except for the
  binding key if v0.9 is chosen.
- `updateDataModel` at `/` with only the subtrees the layout binds (the
  bound pointers, collected while validating), not all of settings.json. Notes,
  `counterAPI` and other config never leave.

Files:

- `/api/a2ui/<page>.json`: `{ "_attribution": CREDIT, "protocol": "a2ui",
  "version": "...", "messages": [ ...three messages ] }`. The credit also goes
  into the data model at `/_attribution`, so it survives anyone stripping the
  envelope.
- `/api/a2ui.json`: all pages in one file, keyed by page. This sits at the
  top level of `dist/api/`, so `verify-attribution.js` (which checks every
  top-level `dist/api/*.json` for `_attribution.builtBy`) covers it today. It
  does not recurse into `api/a2ui/`; extend that loop by one directory when this
  lands.
- `/a2ui/catalog/v1/catalog.json`: the catalog in A2UI catalog form (2020-12
  schema, `catalogId`, `components`, `$defs.anyComponent`), generated from
  `pages.schema.json` so the two cannot drift.
- `openapi.json`, `llms.txt` and the agent skill each point at `/api/a2ui.json`.

MCP: one new entry in `TOOLS` (`src/webmcp.js`, shared by the browser WebMCP
and the worker's `/mcp`): `get_page_ui`, input `page` (enum of migrated pages),
`file: "a2ui.json"`, `select: (data, {page}) => page ? data.pages[page] : data`.
That fits the worker's handler, which fetches one `/api/${file}` per tool.

A generic A2UI client cannot draw `HeroScreen` or `SkillGrid` without our
catalog. An optional lowering to the A2UI basic catalog (Column, Text, Image,
Button, Card) would make the pages viewable in any A2UI renderer at the cost of
the design. That is owner decision 3; the recommendation is custom catalog first.

## 7. Migration order

Each step is one or two commits, keeps every route working, and ends with
`npm run lint` and `npm run build` green (the build runs attribution checks and
prerender). "Text parity" below means: build before and after, then compare the
whitespace-normalised `innerText` of `#root main` in the prerendered
`dist/<route>/index.html`; it must be identical. A screenshot at 375px and
1280px is compared by eye.

**Step 0. Foundations.** `src/a2ui/` (catalog with primitives only, bindings,
validator, renderer), `pages.schema.json` and its root `$ref`,
`scripts/validate-layouts.js` in `validate:settings`, unit tests for pointers
and graph checks. No page uses it yet. Check: lint, build, tests; the creator's
`sync:schema` then its validation still accepts today's settings.json.

**Step 1. Home.** Extract `HeroScreen`, `Avatar`, `HeroTitle`, `Typewriter`,
`ButtonRow`, `SocialLinks`, `ScrollIndicator` from `Home.jsx`; ship
`layouts/home.json`; `Home.jsx` becomes the wrapper. Delete the old JSX in the
same commit once parity holds, so there are never two Home implementations.
Check: text parity on `/`; Lighthouse performance and LCP on `/` no worse than
before; a scratch settings.json with `pages.home` reordering `socials` above
`actions` renders reordered; one with a bogus component name fails
`validate:settings`; a settings.json with no `pages` key renders identically.

**Step 2. The endpoint.** `/api/a2ui/home.json`, `/api/a2ui.json`, the catalog
file, the MCP tool, the `verify-attribution.js` recursion. Check: build green;
`/mcp` `tools/list` shows `get_page_ui` and calling it returns Home's messages;
the files validate against the A2UI JSON schemas for the chosen version.

**Step 3. About.** `ProseBlock`, `DsaActivity`, `ExperienceTimeline`,
`SkillGrid`, `AchievementList`, `StatsRow`, `Section` with anchors. Existing
`show` flags (`about.achievements.show`, `about.technicalExperience.show`,
`codeLedger.widget.showInAbout`) become `visible` bindings in the default
layout, so they keep working. Check: text parity on `/about`; section anchor
links (`/about#skills` style) still scroll; `useSectionAnchors` copy-link works.

**Step 4. Project detail.** `ProjectHeader`, `StatsRow` for metrics,
`TechTags`, `HighlightList`, `ManifestSections`, `ProjectGallery`,
`ProjectReadme`; the SEO effect moves into `useProjectMeta`. One layout serves
every project, with data at `/page/project`. Check: text parity on every
`/projects/<slug>`; `dist/og/<slug>.png` cards still carry their icons; JSON-LD
per project unchanged (diff the `<script type="application/ld+json">` blocks);
a manifest with an unknown section type still renders the rest.

**Step 5. Contact and Stats.** Contact already has a layout of its own,
`contact.sections.leftColumn/rightColumn` with `type`/`show`/`title`. The
default Contact layout is generated from that config at runtime when
`pages.contact` is absent, so every fork's existing contact config keeps
working. Stats follows the About pattern. Check: text parity on both.

**Step 6. Creator Layout step** (other repo, parallel with 3 to 5), as in 5.

**Step 7. Projects and Resume, last.** Largest pages (1,613 and 1,672 lines),
with filtering, fetching and print styles; least gain from reordering. Check:
text parity, the `/projects` card links prerender collects, resume print.

Must not change at any step: the attribution (`Footer.jsx` credit,
`src/utils/attribution.js`, which `generate-hashes.js` hashes, so leave it and
the other protection files alone; `_attribution` in every `api/*.json`; meta
and JSON-LD credit; if a validation script fails, restore the credit, never
relax the check); prerendered HTML with real text for every static route,
every project route and `404.html`; routes, URLs and section anchors; and the
validity of existing settings files (`pages` is optional, no key is removed or
renamed, so current forks and the current creator keep working).

## 8. Risks, effort, owner decisions

Effort is in builder sessions (one Sonnet builder, one focused session each).

| Step | Effort | Main risk |
|---|---|---|
| 0 Foundations | 1 to 2 | Over-building the renderer; keep it under ~300 lines. |
| 1 Home | 1 | Stagger animation and first paint regress. Mitigation: eager Home entries, parity and Lighthouse check. |
| 2 Endpoint + MCP | 1 | A2UI spec churn between v0.9 and v1.0; isolated in the generator. |
| 3 About | 2 | DSA widget depends on fetched data; prerender must still wait for it (sr-only marker). |
| 4 Project detail | 2 | SEO effect and OG card extraction are coupled to DOM shape. |
| 5 Contact, Stats | 2 | Contact's existing `sections` config must map one to one. |
| 6 Creator step | 1 | Writing full component lists freezes a fork out of default improvements; only write on change. |
| 7 Projects, Resume | 3 to 4 | Filtering and print logic do not fit a layout well; may stay hardcoded. |

Cross-cutting: two implementations of a page drifting (delete old JSX in the
same commit); prop sprawl (variants, not `className`); agent layouts hurting SEO
(one-`h1` rule, prerender text minimum); collisions with the builders now in
`src/` (start after they merge).

Decisions only the owner can make:

1. **Wire version for the endpoint:** A2UI v1.0 (`@path`, `"version": "1.0"`)
   or v0.9 (`path`, `"version": "v0.9"`). Recommendation: v1.0 to match the
   internal format, unless the official React renderer still only speaks v0.9
   when step 2 is built.
2. **Where layouts live:** under `pages` in settings.json (recommended, one
   file stays the source of truth) or as separate `public/pages/*.json` files.
3. **Catalog exposure:** custom catalog only (recommended first), or also a
   lowered basic-catalog version so any A2UI renderer can draw the pages.
4. **Project manifests and layout:** may a repo's `.portfolio/project.json`
   carry its own detail-page layout? Recommendation: not yet; content only.
5. **Styling escape hatch:** allow `className`/`style` props in layouts, or
   variants only (recommended).
6. **Scope of the end state:** whether Projects and Resume migrate at all, or
   stay hardcoded permanently.

## 9. What the first slice does (decisions taken and deviations)

The owner had not answered section 8, so the recommendations were used:
A2UI v1.0 (`@path`) for the wire format; layouts in an optional `pages` key of
`settings.json` with their own schema file, `pages.schema.json`; our own catalog
only; no per-repo layouts; no `className` or `style` (named variants only);
Projects and Resume stay hardcoded.

Built: step 0 (renderer in `src/a2ui/`, bindings, `validate.js`,
`scripts/validate-layouts.js` wired into `validate:settings`, schema, default
layouts in the bundle) and step 1 (Home is `src/a2ui/layouts/home.json`), plus
the endpoints, the catalog file and the `get_page_ui` tool from section 6. Tests
are `npm run test:a2ui` (node's built-in runner, no new dependency).

Where it differs from the text above:

- **Stagger.** The doc says to wrap each child in a motion item. That would add
  DOM nodes and change the page. Instead each component stays its own motion
  element and takes `fadeInUp` from a React context that `HeroScreen` provides.
  The prerendered Home is the same markup as before.
- **`overlay`.** The scroll indicator sits outside the stagger column in Home.jsx.
  `HeroScreen` gets an `overlay` list of ids, a child reference field next to
  `children` and `child`. It is not part of A2UI; it is in our catalog only.
- **`visible`.** Also ours, not A2UI. A node is hidden when the bound value is
  falsy, and a binding with no `default` that resolves to nothing hides it, so
  the Home layout gives explicit defaults (`location` false, `scroll` true).
- **Defaults on bindings.** `default` is used when the pointer resolves to
  `undefined`, not for `false`, `0` or `""`. The Home layout adds defaults where
  the old component had a hardcoded fallback.
- **Legacy fallbacks.** `Avatar` and `HeroTitle` still read `display.profileImage`
  and `display.officialName` and the GitHub username fallback from the data
  model, as Home.jsx did. The layout binds only the `/home/*` values.
- **Required props.** None on the Home components, so a fork's default layout can
  never fail its build. Required props exist on the primitives only (`Text.text`,
  `Heading.text`, `Image.src`, `Image.alt`).
- **Catalog size.** Only what exists: Page, Section, Columns, Stack, Heading, Text,
  Badge, Image and the seven Home entries. `Markdown` waits for a page that
  needs it. `pages` has only `home` until other pages migrate.
- **Where validation happens.** At runtime a custom layout is checked
  structurally (ids, references, cycles, unknown names) and falls back to the
  shipped default on failure. Pointer and required-prop checks run at build in
  `scripts/validate-layouts.js`, against the resolved settings, and an optional
  path argument lets it check a scratch settings file.
- **Digest strings.** `buildPortfolioDigest` moved to `src/a2ui/portfolioDigest.js`
  unchanged. It contains three em dashes inside the text it produces for the
  copy button; they were left as they were because changing them would change
  the output.
- **A2UI conformance.** The message shapes follow the v1.0 specification page
  (`version`, one message key, `surfaceId`, `catalogId`, `@path`). Neither the
  messages nor the catalog file were validated against the official JSON
  schemas, so conformance is not claimed. The catalog adds `visible` and
  `overlay` to its components.
