#!/usr/bin/env node
/**
 * generate-ai-data.js
 * Generates AI-friendly static data files at build time.
 * Run: node scripts/generate-ai-data.js
 * Output: public/api/*.json, public/llms.txt, public/.well-known/ai-plugin.json
 */

/* global process */

import fs from "fs"
import path from "path"
import { createHash } from "crypto"
import { fileURLToPath } from "url"
import { resolveDerivedValues } from "../src/utils/awards.js"
import { ATTRIBUTION } from "../src/utils/attribution.js"
import { collectPointers, resolvePointer } from "../src/a2ui/bindings.js"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const settingsPath = path.join(__dirname, "..", "public", "settings.json")
const settings = resolveDerivedValues(
	JSON.parse(fs.readFileSync(settingsPath, "utf8"))
)
const { home, about, github, projects, resume, seo } = settings

// The project credit, in the shape each generated file wants it. Every JSON
// endpoint carries the object; llms.txt and humans.txt carry the prose. The
// footer is the human-visible copy — these are the ones a crawler, an agent or
// a `curl` will read, and every build rewrites them.
const CREDIT = {
  builtBy: ATTRIBUTION.author,
  builtByUrl: ATTRIBUTION.github,
  sourceRepository: ATTRIBUTION.repository,
  generator: ATTRIBUTION.generator,
  license: ATTRIBUTION.license,
  notice:
    "Attribution required by NOTICE under Apache License 2.0 section 4(d).",
}

// NOTICE is the file Apache 2.0 section 4(d) actually names. Serving a copy
// means the deployed site carries its own licence terms, not just the repo.
fs.copyFileSync(
  path.join(__dirname, "..", "NOTICE"),
  path.join(__dirname, "..", "public", "NOTICE.txt")
)

// humans.txt is the oldest convention for exactly this, and it costs one file.
// Written before the opt-out below: a site owner may decline to publish a
// machine-readable copy of themselves without that also dropping the credit.
fs.writeFileSync(
  path.join(__dirname, "..", "public", "humans.txt"),
  `/* SITE */
Owner: ${home?.name || ""}
GitHub: https://github.com/${github?.username || ""}

/* BUILT WITH */
${ATTRIBUTION.credit}
Author: ${ATTRIBUTION.github}
Source: ${ATTRIBUTION.repository}
Generator: ${ATTRIBUTION.generator}
License: ${ATTRIBUTION.license}
`
)

// The whole point of these files is to be read by something that is not a
// browser. A site owner who would rather not publish a machine-readable copy
// of themselves turns it off here.
if (seo?.crawling?.aiData === false) {
  console.log("ℹ seo.crawling.aiData is false - skipping AI data generation")
  process.exit(0)
}

// The site's own address. Everything published under public/api and llms.txt is
// absolute, so this cannot be a fixed domain: a fork would advertise the
// upstream author's URLs as its own machine-readable endpoints.
const SITE = (seo?.canonical || seo?.customDomain || "").replace(/\/$/, "")

const OUT = path.join(__dirname, "..", "public", "api")
fs.mkdirSync(OUT, { recursive: true })
fs.mkdirSync(path.join(__dirname, "..", "public", ".well-known"), { recursive: true })

// --- portfolio.json ---
const bioText = Array.isArray(about?.paragraphs)
  ? about.paragraphs.join(" ")
  : typeof about?.paragraphs === "string"
  ? about.paragraphs
  : ""

const allSkills = (about?.skills || [])
  .flatMap((cat) => (Array.isArray(cat.items) ? cat.items : []))
  .map((s) => (typeof s === "string" ? s : s?.name || ""))
  .filter(Boolean)

const portfolioProjects = (projects?.staticProjects || [])
  .filter((p) => p.showInProjects !== false)
  .map((p) => ({
    name: p.name,
    description: p.description,
    technologies: p.technologies || [],
    category: p.category,
    status: p.status,
    featured: p.featured || false,
    githubUrl: p.githubUrl || null,
    liveUrl: p.liveUrl || null,
  }))

// Projects with no settings entry that were discovered through their repo's
// own .portfolio/project.json exist only in the generated index. Fold them in
// so llms.txt and portfolio.json describe the same set the site renders.
try {
  const indexed = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "..", "public", "data", "projects", "index.json"),
      "utf8"
    )
  ).projects || []
  for (const p of indexed) {
    if (p.source !== "discovered" || !p.repo) continue
    portfolioProjects.push({
      name: p.name,
      description: p.summary || p.tagline || "",
      technologies: p.technologies || [],
      category: p.category || "",
      status: p.status || "",
      featured: !!p.featured,
      githubUrl: `https://github.com/${p.repo}`,
      liveUrl: null,
    })
  }
} catch {
  /* index not generated yet — settings projects alone is still correct */
}

const experience = (resume?.experiences || []).map((e) => ({
  title: e.title || "",
  company: e.company || "",
  period: e.period || "",
  location: e.location || "",
  description: e.description || "",
}))

const education = (resume?.education || []).map((e) => ({
  degree: e.degree || "",
  field: e.field || "",
  school: e.school || "",
  period: e.period || "",
  gpa: e.gpa || "",
  achievements: e.achievements || [],
}))

const portfolio = {
  generatedAt: new Date().toISOString(),
  owner: {
    name: home?.name || "",
    title: about?.title || "",
    location: home?.location || "",
    bio: bioText,
  },
  skills: allSkills,
  experience,
  education,
  stats: about?.stats || [],
  contact: {
    github: `https://github.com/${github?.username || ""}`,
    site: SITE,
  },
  projects: portfolioProjects,
  _attribution: CREDIT,
}
// Written further down, once the contact links and markdown exist.

// --- projects.json ---
const projectsOut = {
  generatedAt: new Date().toISOString(),
  total: portfolioProjects.length,
  _attribution: CREDIT,
  projects: portfolioProjects,
  markdown: portfolioProjects
    .map(
      (p) =>
        `## ${p.name}\n${p.description}\n**Tech:** ${(p.technologies || []).join(", ")}${p.githubUrl ? `\n**GitHub:** ${p.githubUrl}` : ""}`
    )
    .join("\n\n"),
  plain: portfolioProjects
    .map(
      (p) =>
        `${p.name}: ${p.description} | ${(p.technologies || []).join(", ")}`
    )
    .join("\n"),
}
fs.writeFileSync(
  path.join(OUT, "projects.json"),
  JSON.stringify(projectsOut, null, 2)
)

// --- about.json ---
fs.writeFileSync(
  path.join(OUT, "about.json"),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      name: home?.name || "",
      title: about?.title || "",
      bio: bioText,
      location: home?.location || "",
      skills: allSkills,
      experience,
      education,
      stats: about?.stats || [],
      _attribution: CREDIT,
    },
    null,
    2
  )
)

// --- contact.json ---
// Same default view as the contact page: personal profiles stay behind its toggle.
const contactLinks = (settings.social?.platforms || []).filter(
  (p) => p.enabled !== false && p.showInContact && p.audience !== "personal"
)
fs.writeFileSync(
  path.join(OUT, "contact.json"),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      github: `https://github.com/${github?.username || ""}`,
      website: SITE,
      _attribution: CREDIT,
      links: contactLinks.map((p) => ({ label: p.label || p.name, url: p.url })),
    },
    null,
    2
  )
)

const section = (title, body) => (body ? `\n## ${title}\n${body}\n` : "")

const experienceMd = experience
  .map((e) => {
    const head = [e.title, e.company].filter(Boolean).join(" @ ")
    const meta = [e.period, e.location].filter(Boolean).join(", ")
    const detail = Array.isArray(e.description)
      ? e.description.map((d) => `- ${d}`).join("\n")
      : e.description
    const body = [meta, detail].filter(Boolean).join("\n")
    return `### ${head}${body ? `\n${body}` : ""}`
  })
  .join("\n\n")

const educationMd = education
  .map((e) => {
    const head = [e.degree, e.field].filter(Boolean).join(", ")
    const meta = [e.school, e.period].filter(Boolean).join(" — ")
    const body = [meta, e.gpa ? `GPA: ${e.gpa}` : ""].filter(Boolean).join("\n")
    return `### ${head}${body ? `\n${body}` : ""}`
  })
  .join("\n\n")

// --- portfolio.json ---
// Everything the site shows, in one file: as fields, and as one markdown
// document in `markdown`. The get_everything MCP tool serves both. A resume
// section left out of sectionOrder is hidden on the page, so it is left out here.
const shown = (key) =>
  !resume?.sectionOrder || resume.sectionOrder.includes(key)
    ? resume?.[key] || []
    : []
const pick = (key, fields) =>
  shown(key).map((entry) =>
    Object.fromEntries(
      fields.filter((f) => entry[f]).map((f) => [f, entry[f]])
    )
  )
portfolio.certifications = pick("certifications", [
  "name", "issuer", "issueDate", "expiryDate", "credentialId",
  "verificationUrl", "certificateUrl",
])
portfolio.awards = pick("awards", [
  "name", "organization", "date", "location", "rewardAmount", "description",
  "verificationUrl", "certificateUrl",
])
portfolio.publications = pick("publications", [
  "title", "type", "publisher", "date", "authors", "doi", "url", "description",
])
portfolio.volunteerExperience = pick("volunteerExperience", [
  "role", "organization", "period", "description",
])
portfolio.languages = pick("languages", ["name", "proficiency"])
portfolio.contact.links = contactLinks.map((p) => ({
  label: p.label || p.name,
  url: p.url,
}))

const bullets = (items) => items.map((i) => `- ${i}`).join("\n")
const join = (...parts) => parts.filter(Boolean).join(", ")
const linkOf = (e) => e.url || e.verificationUrl || e.certificateUrl || ""

portfolio.markdown = [
  `# ${portfolio.owner.name}`,
  join(portfolio.owner.title, home?.location?.text),
  `\n${bioText}`,
  section(
    "Skills",
    bullets(
      (about?.skills || []).map(
        (c) => `${c.category}: ${(c.items || []).map((s) => s?.name || s).join(", ")}`
      )
    )
  ),
  section("Experience", experienceMd),
  section("Education", educationMd),
  section(
    "Certifications",
    bullets(
      portfolio.certifications.map((c) =>
        join(c.name, c.issuer, c.issueDate, linkOf(c))
      )
    )
  ),
  section(
    "Awards",
    bullets(
      portfolio.awards.map((a) =>
        join(a.name, a.organization, a.date, linkOf(a))
      )
    )
  ),
  section(
    "Publications",
    bullets(
      portfolio.publications.map((p) =>
        join(p.title, p.publisher, p.date, linkOf(p))
      )
    )
  ),
  section(
    "Volunteering",
    bullets(
      portfolio.volunteerExperience.map((v) =>
        join(v.role, v.organization, v.period)
      )
    )
  ),
  section(
    "Languages",
    bullets(portfolio.languages.map((l) => join(l.name, l.proficiency)))
  ),
  section(
    `Projects (${portfolioProjects.length})`,
    portfolioProjects
      .map((p) =>
        [
          `### ${p.name}`,
          p.description,
          p.technologies.length && `Technologies: ${p.technologies.join(", ")}`,
          p.githubUrl && `Code: ${p.githubUrl}`,
          p.liveUrl && `Live: ${p.liveUrl}`,
        ]
          .filter(Boolean)
          .join("\n")
      )
      .join("\n\n")
  ),
  section(
    "Contact",
    bullets(portfolio.contact.links.map((l) => `${l.label}: ${l.url}`))
  ),
  `\n---\n${ATTRIBUTION.credit} - ${ATTRIBUTION.repository}`,
]
  .filter(Boolean)
  .join("\n")

fs.writeFileSync(
  path.join(OUT, "portfolio.json"),
  JSON.stringify(portfolio, null, 2)
)

// --- a2ui: the migrated pages as A2UI messages, and the catalog they use ---
// The layouts are the ones the site renders: settings.pages.<page> when it has
// components, otherwise the default shipped in src/a2ui/layouts. Only the
// settings the layout binds go into the data model. See docs/design/a2ui-pages.md.
const a2uiDir = path.join(__dirname, "..", "src", "a2ui", "layouts")
const a2uiPages = {}
for (const file of fs.readdirSync(a2uiDir).filter((f) => f.endsWith(".json"))) {
  const page = path.basename(file, ".json")
  const custom = settings.pages?.[page]
  const layout = Array.isArray(custom?.components)
    ? custom
    : JSON.parse(fs.readFileSync(path.join(a2uiDir, file), "utf8"))

  const model = { _attribution: CREDIT }
  for (const pointer of collectPointers(layout.components)) {
    const value = resolvePointer(settings, pointer)
    if (value === undefined) continue
    const keys = pointer
      .split("/")
      .slice(1)
      .map((k) => k.replace(/~1/g, "/").replace(/~0/g, "~"))
    let at = model
    for (const key of keys.slice(0, -1)) {
      if (typeof at[key] !== "object" || at[key] === null) at[key] = {}
      at = at[key]
    }
    at[keys.at(-1)] = JSON.parse(JSON.stringify(value))
  }

  const surfaceId = page
  a2uiPages[page] = {
    _attribution: CREDIT,
    protocol: "a2ui",
    version: "1.0",
    messages: [
      {
        version: "1.0",
        createSurface: {
          surfaceId,
          catalogId: `${SITE}/a2ui/catalog/v1/catalog.json`,
        },
      },
      {
        version: "1.0",
        updateComponents: { surfaceId, components: layout.components },
      },
      {
        version: "1.0",
        updateDataModel: { surfaceId, path: "/", value: model },
      },
    ],
  }
}
fs.mkdirSync(path.join(OUT, "a2ui"), { recursive: true })
for (const [page, body] of Object.entries(a2uiPages)) {
  fs.writeFileSync(path.join(OUT, "a2ui", `${page}.json`), JSON.stringify(body, null, 2))
}
fs.writeFileSync(
  path.join(OUT, "a2ui.json"),
  JSON.stringify(
    {
      _attribution: CREDIT,
      protocol: "a2ui",
      version: "1.0",
      catalog: `${SITE}/a2ui/catalog/v1/catalog.json`,
      pages: a2uiPages,
    },
    null,
    2
  )
)

// The catalog in A2UI catalog form, generated from pages.schema.json so the two
// cannot drift. Draft-07 definitions become 2020-12 $defs and components.
const pagesSchema = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "..", "public", "schemas", "settings", "pages.schema.json"),
    "utf8"
  )
)
const catalogUrl = `${SITE}/a2ui/catalog/v1/catalog.json`
const retarget = (value) =>
  JSON.parse(
    JSON.stringify(value)
      .replace(/#\/definitions\/catalog\//g, "#/components/")
      .replace(/#\/definitions\//g, "#/$defs/")
  )
const catalogComponents = retarget(pagesSchema.definitions.catalog)
const catalogFile = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: catalogUrl,
  protocolVersion: "1.0",
  catalogId: catalogUrl,
  title: `${home?.name || "Portfolio"} page catalog`,
  description:
    "The components a page layout on this site can use. Props are plain values or { \"@path\": \"/json/pointer\" } bindings into the page's data model.",
  metadata: { _attribution: CREDIT },
  components: catalogComponents,
  functions: {},
  $defs: {
    ...retarget({ id: pagesSchema.definitions.id, binding: pagesSchema.definitions.binding }),
    anyComponent: {
      oneOf: Object.keys(catalogComponents).map((name) => ({ $ref: `#/components/${name}` })),
      discriminator: { propertyName: "component" },
    },
    anyFunction: { not: {} },
  },
}
const catalogDir = path.join(__dirname, "..", "public", "a2ui", "catalog", "v1")
fs.mkdirSync(catalogDir, { recursive: true })
fs.writeFileSync(path.join(catalogDir, "catalog.json"), JSON.stringify(catalogFile, null, 2))

// --- llms.txt ---
const llmsTxt = `# ${home?.name || "Portfolio"} — AI Context

## About
${bioText}

## Skills
${allSkills.slice(0, 20).join(", ")}
${section("Experience", experienceMd)}${section("Education", educationMd)}
## Projects (${portfolioProjects.length} total)
${portfolioProjects
  .slice(0, 10)
  .map((p) => `- **${p.name}**: ${p.description}`)
  .join("\n")}

## Links
- Portfolio: ${SITE}
- GitHub: https://github.com/${github?.username || ""}
- Projects API: ${SITE}/api/projects.json
- Full data: ${SITE}/api/portfolio.json
- Page layouts (A2UI): ${SITE}/api/a2ui.json

## Machine-Readable Data
All portfolio data available as JSON at build time:
- GET /api/portfolio.json — full portfolio data
- GET /api/projects.json — projects with markdown and plain-text formats
- GET /api/about.json — bio, skills, stats
- GET /api/contact.json — contact info and links
- GET /api/a2ui.json — page layouts as A2UI messages (catalog at /a2ui/catalog/v1/catalog.json)

## Credits
${ATTRIBUTION.credit} — ${ATTRIBUTION.github}
Source: ${ATTRIBUTION.repository}
Build your own: ${ATTRIBUTION.generator}
Licensed ${ATTRIBUTION.license}. Attribution required by NOTICE, Apache License 2.0 section 4(d).
`
fs.writeFileSync(path.join(__dirname, "..", "public", "llms.txt"), llmsTxt)

// --- md/*.md ---
// A markdown copy of each page. worker/index.js serves these to clients that
// send Accept: text/markdown.
const mdDir = path.join(__dirname, "..", "public", "md")
fs.rmSync(mdDir, { recursive: true, force: true })
fs.mkdirSync(path.join(mdDir, "projects"), { recursive: true })

const writeMd = (name, body) =>
  fs.writeFileSync(
    path.join(mdDir, `${name}.md`),
    `${body.trim()}\n\n---\n${ATTRIBUTION.credit} - ${ATTRIBUTION.repository}\n`
  )
const readData = (file) => {
  try {
    return JSON.parse(
      fs.readFileSync(
        path.join(__dirname, "..", "public", "data", "projects", file),
        "utf8"
      )
    )
  } catch {
    return null
  }
}
const lines = (items) => items.join("\n")

writeMd("index", llmsTxt.split("\n## Credits")[0])

const skillLines = (about?.skills || []).map(
  (c) => `- ${c.category}: ${(c.items || []).map((s) => s?.name || s).join(", ")}`
)
writeMd(
  "about",
  `# About ${home?.name || ""}\n\n${bioText}\n\n## Skills\n${lines(skillLines)}`
)
writeMd(
  "resume",
  `# Resume: ${home?.name || ""}\n${section("Experience", experienceMd)}${section("Education", educationMd)}`
)

const contactLines = contactLinks.map((p) => `- [${p.label || p.name}](${p.url})`)
writeMd("contact", `# Contact ${home?.name || ""}\n\n${lines(contactLines)}`)

// Only counts that are in the baked data, and only the ones above zero.
const solved = (() => {
  try {
    return JSON.parse(
      fs.readFileSync(
        path.join(__dirname, "..", "public", "data", "codeledger.json"),
        "utf8"
      )
    ).stats
  } catch {
    return null
  }
})()
const counts = (entries) =>
  lines(entries.filter(([, n]) => n > 0).map(([label, n]) => `- ${label}: ${n}`))
writeMd(
  "stats",
  `# DSA Stats: ${home?.name || ""}\n${section(
    "Problems solved",
    counts([
      ["Total", solved?.total],
      ["Easy", solved?.easy],
      ["Medium", solved?.medium],
      ["Hard", solved?.hard],
    ])
  )}${section("By platform", counts(Object.entries(solved?.byPlatform || {})))}`
)

const listed = readData("index.json")?.projects || []
const projectLines = listed.map(
  (p) => `- [${p.name}](${SITE}/projects/${p.slug}): ${p.tagline || p.summary || ""}`
)
writeMd("projects", `# Projects\n\n${lines(projectLines)}`)

for (const { slug } of listed) {
  const p = readData(`${slug}.json`)
  if (!p) continue
  const highlights = (p.highlights || []).map((h) => `- ${h}`)
  const links = Object.entries(p.links || {})
    .filter(([, url]) => url)
    .map(([label, url]) => `- ${label}: ${url}`)
  const prose = (p.sections || [])
    .filter((s) => s.type === "prose" && s.body)
    .map((s) => section(s.heading, s.body))
  writeMd(
    `projects/${slug}`,
    [
      `# ${p.name}`,
      p.tagline,
      p.summary,
      p.technologies?.length && `Technologies: ${p.technologies.join(", ")}`,
      highlights.length && `## Highlights\n${lines(highlights)}`,
      prose.join(""),
      links.length && `## Links\n${lines(links)}`,
    ]
      .filter(Boolean)
      .join("\n\n")
  )
}

// --- .well-known/ai-plugin.json ---
fs.writeFileSync(
  path.join(__dirname, "..", "public", ".well-known", "ai-plugin.json"),
  JSON.stringify(
    {
      schema_version: "v1",
      name_for_human: `${home?.name || "Portfolio"} Data`,
      name_for_model: "portfolio_data",
      description_for_human:
        "Access portfolio data, projects, and bio information.",
      description_for_model:
        "Provides structured portfolio data including projects, skills, bio, and contact information for AI agents.",
      auth: { type: "none" },
      logo_url: SITE ? `${SITE}/favicon-96x96.png` : "",
      contact_email: "",
      legal_info_url: `https://github.com/${github?.username || ""}`,
    },
    null,
    2
  )
)

// --- .well-known/api-catalog (RFC 9727) and agent-skills index ---
// Both need absolute URLs, so a site with no canonical address skips them.
if (SITE) {
  const wellKnown = path.join(__dirname, "..", "public", ".well-known")

  // The OpenAPI description of the four files. Field names and types are read
  // from what was just written, so it cannot drift from them.
  const endpoints = {
    portfolio: "Everything below in one file",
    projects: "Projects with descriptions, technologies and links",
    about: "Bio, skills, experience and education",
    contact: "Profile and contact links",
    a2ui: "Page layouts as A2UI messages, one per page, and the catalog they use",
  }
  const typeOf = (value) => (Array.isArray(value) ? "array" : typeof value)
  const paths = Object.fromEntries(
    Object.entries(endpoints).map(([name, summary]) => {
      const data = JSON.parse(
        fs.readFileSync(path.join(OUT, `${name}.json`), "utf8")
      )
      const properties = Object.fromEntries(
        Object.entries(data).map(([key, value]) => [key, { type: typeOf(value) }])
      )
      const schema = { type: "object", properties }
      return [
        `/api/${name}.json`,
        {
          get: {
            operationId: `get_${name}`,
            summary,
            responses: {
              200: {
                description: "OK",
                content: { "application/json": { schema } },
              },
            },
          },
        },
      ]
    })
  )
  fs.writeFileSync(
    path.join(OUT, "openapi.json"),
    JSON.stringify(
      {
        openapi: "3.1.0",
        info: {
          title: `${home?.name || "Portfolio"} data`,
          version: "1.0.0",
          description: `Static JSON, rebuilt on every deploy. No authentication. ${ATTRIBUTION.credit} - ${ATTRIBUTION.repository}`,
        },
        servers: [{ url: SITE }],
        paths,
        _attribution: CREDIT,
      },
      null,
      2
    )
  )

  fs.writeFileSync(
    path.join(wellKnown, "api-catalog"),
    JSON.stringify(
      {
        linkset: ["portfolio", "projects", "about", "contact"].map((name) => ({
          anchor: `${SITE}/api/${name}.json`,
          "service-desc": [
            { href: `${SITE}/api/openapi.json`, type: "application/json" },
          ],
          "service-doc": [{ href: `${SITE}/llms.txt`, type: "text/plain" }],
        })),
      },
      null,
      2
    )
  )

  const skillDescription = `Look up ${home?.name || "the site owner"}'s projects, skills, experience and contact links from this site's JSON files.`
  const skill = `---
name: portfolio-data
description: ${skillDescription}
---

# Portfolio data

Static JSON, rebuilt on every deploy. No authentication, GET only.

- ${SITE}/api/about.json : bio, skills, experience, education
- ${SITE}/api/projects.json : projects with descriptions, technologies and links
- ${SITE}/api/contact.json : profile and contact links
- ${SITE}/api/portfolio.json : all of the above in one file
- ${SITE}/api/a2ui.json : page layouts as A2UI messages (catalog: ${SITE}/a2ui/catalog/v1/catalog.json)
- ${SITE}/llms.txt : plain-text summary

${ATTRIBUTION.credit} - ${ATTRIBUTION.repository}
`
  const skillDir = path.join(wellKnown, "agent-skills", "portfolio-data")
  fs.mkdirSync(skillDir, { recursive: true })
  fs.writeFileSync(path.join(skillDir, "SKILL.md"), skill)
  fs.writeFileSync(
    path.join(wellKnown, "agent-skills", "index.json"),
    JSON.stringify(
      {
        $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
        skills: [
          {
            name: "portfolio-data",
            type: "skill-md",
            description: skillDescription,
            url: `${SITE}/.well-known/agent-skills/portfolio-data/SKILL.md`,
            digest: `sha256:${createHash("sha256").update(skill).digest("hex")}`,
          },
        ],
      },
      null,
      2
    )
  )
}

console.log(
  "✓ Generated: llms.txt, humans.txt, api/*.json, .well-known/ (ai-plugin.json, api-catalog, agent-skills)"
)
