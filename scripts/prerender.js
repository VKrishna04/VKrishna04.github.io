/*
 * Copyright 2025 Krishna GSVV
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/*
 * Post-build prerender: loads each route of the built SPA in headless
 * Chromium and writes the fully rendered HTML to dist/<route>/index.html,
 * so crawlers and social scrapers receive real content instead of an
 * empty <div id="root">.
 *
 * It also writes dist/404.html and one social card per project to
 * dist/og/<slug>.png.
 *
 * Fatal by design: the host answers 404 for any path with no file
 * (not_found_handling = "404-page"), so a deploy missing a prerendered page
 * would take that page offline. Failing keeps the previous deploy serving.
 */

/* global process */

import fs from "fs"
import path from "path"
import http from "http"
import { fileURLToPath } from "url"
import { getOwnerName, getSiteUrl } from "../src/utils/identity.js"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.resolve(__dirname, "..", "dist")
const STATIC_ROUTES = ["/", "/about", "/projects", "/resume", "/stats", "/contact"]
const PORT = 41730
// Any path the app has no route for renders its NotFound page.
const NOT_FOUND_ROUTE = "/__not-found__"

// Every generated project page is a real URL and needs real HTML. Read the
// index the manifest step wrote rather than hard-coding a list that drifts.
function projectRoutes() {
	const indexFile = path.join(DIST, "data", "projects", "index.json")
	if (!fs.existsSync(indexFile)) return []
	try {
		const { projects = [] } = JSON.parse(fs.readFileSync(indexFile, "utf8"))
		return projects.map((p) => `/projects/${p.slug}`)
	} catch {
		return []
	}
}

const MIME = {
	".html": "text/html",
	".js": "text/javascript",
	".css": "text/css",
	".json": "application/json",
	".svg": "image/svg+xml",
	".png": "image/png",
	".jpg": "image/jpeg",
	".webp": "image/webp",
	".ico": "image/x-icon",
	".txt": "text/plain",
	".xml": "application/xml",
	".woff2": "font/woff2",
}

// Minimal static server over dist/ with SPA fallback — mirrors how the
// production host serves the app
function startServer() {
	const server = http.createServer((req, res) => {
		const urlPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname)
		let filePath = path.join(DIST, urlPath)
		if (!filePath.startsWith(DIST)) {
			res.writeHead(403)
			res.end()
			return
		}
		if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
			filePath = path.join(filePath, "index.html")
		}
		if (!fs.existsSync(filePath)) {
			filePath = path.join(DIST, "index.html") // SPA fallback
		}
		try {
			const body = fs.readFileSync(filePath)
			const ext = path.extname(filePath).toLowerCase()
			res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" })
			res.end(body)
		} catch {
			res.writeHead(404)
			res.end()
		}
	})
	return new Promise((resolve) => server.listen(PORT, () => resolve(server)))
}

// Text that only ever appears while a route is still waiting on data.
// If any of these survive the settle window the HTML is not publishable.
const LOADING_MARKERS = ["Loading projects", "Loading..."]
const SETTLE_MS = 15000

// A skeleton has plenty of markup and no words. /stats used to pass the
// innerHTML length check with zero readable text, so measure what a crawler
// would actually index.
const MIN_TEXT_CHARS = 400

// Resolves true once no loading marker is present, false if one persists.
async function waitForContent(page) {
	const deadline = Date.now() + SETTLE_MS
	for (;;) {
		const stillLoading = await page.evaluate((markers) => {
			const text = document.getElementById("root")?.innerText || ""
			return markers.some((m) => text.includes(m))
		}, LOADING_MARKERS)
		if (!stillLoading) return true
		if (Date.now() > deadline) return false
		await new Promise((r) => setTimeout(r, 500))
	}
}

const escapeHtml = (text) =>
	String(text).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

const readDist = (file) => JSON.parse(fs.readFileSync(path.join(DIST, file), "utf8"))

// The link preview image for a project page. ProjectDetail.jsx points at it
// when the project has no image of its own.
function cardHtml(project, icon, byline) {
	return `<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700&amp;display=swap">
<style>
html,body{margin:0}
body{box-sizing:border-box;width:1200px;height:630px;padding:72px 80px;display:flex;flex-direction:column;justify-content:space-between;background:linear-gradient(135deg,#0f172a,#2e1065 55%,#0f172a);color:#d1d5db;font-family:Inter,system-ui,sans-serif}
svg{width:96px;height:96px;color:#f3f4f6}
h1{margin:32px 0 20px;font-size:76px;line-height:1.15;color:#c084fc;overflow-wrap:anywhere}
p{margin:0;font-size:34px;line-height:1.4;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
footer{font-size:28px;color:#9ca3af}
</style>
<div>${icon}<h1>${escapeHtml(project.name)}</h1><p>${escapeHtml(project.tagline || project.summary || "")}</p></div>
<footer>${escapeHtml(byline)}</footer>`
}

async function writeCards(page, icons) {
	const settings = readDist("settings.json")
	const byline = [getOwnerName(settings), getSiteUrl(settings).replace(/^https?:\/\//, "")]
		.filter(Boolean)
		.join(" | ")
	fs.mkdirSync(path.join(DIST, "og"), { recursive: true })
	await page.setViewport({ width: 1200, height: 630 })
	for (const [slug, icon] of icons) {
		const project = readDist(`data/projects/${slug}.json`)
		await page.setContent(cardHtml(project, icon, byline), { waitUntil: "load" })
		await page.evaluate(() => document.fonts.ready.then(() => true))
		await page.screenshot({ path: path.join(DIST, "og", `${slug}.png`) })
	}
	console.log(`✓ ${icons.size} social cards written to dist/og/`)
}

async function main() {
	if (!fs.existsSync(path.join(DIST, "index.html"))) {
		console.error("❌ dist/index.html not found — run the build first")
		process.exit(1)
	}

	const puppeteer = (await import("puppeteer")).default
	const server = await startServer()
	const launch = (extra) =>
		puppeteer.launch({
			headless: true,
			args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-gpu"],
			...extra,
		})
	// Puppeteer's own Chromium first, then an installed Chrome.
	let browser
	try {
		browser = await launch().catch(() => launch({ channel: "chrome" }))
	} catch (err) {
		server.close()
		// Only the GitHub deploy must ship prerendered HTML. A laptop or the
		// Cloudflare git build has no browser and falls back to an SPA-only dist.
		if (!process.env.GITHUB_ACTIONS) {
			console.warn(`⚠️ no browser to prerender with, skipping (SPA-only dist): ${err.message}`)
			return
		}
		throw new Error(
			`no browser to prerender with (npx puppeteer browsers install chrome): ${err.message}`,
			{ cause: err }
		)
	}

	const routes = [...STATIC_ROUTES, ...projectRoutes(), NOT_FOUND_ROUTE]
	const skipped = []
	const icons = new Map() // project slug to the icon its page rendered
	let cardLinks = []
	let written = 0
	try {
		const page = await browser.newPage()
		await page.setViewport({ width: 1280, height: 900 })
		// Marks these loads as machine traffic so view counters skip them.
		await page.evaluateOnNewDocument(() => {
			window.__PRERENDER__ = true
		})
		for (const route of routes) {
			try {
				await page.goto(`http://localhost:${PORT}${route}`, {
					waitUntil: "networkidle2",
					timeout: 45000,
				})
			} catch {
				console.warn(`⚠️ ${route}: load did not settle, capturing current state`)
			}
			// let late effects (titles, canonical, async content) flush
			await new Promise((r) => setTimeout(r, 1000))

			// Poll until the route has settled out of every loading state. A
			// route whose data comes from a remote API can still be on its
			// spinner when networkidle2 resolves, and writing that HTML ships
			// a permanently-"Loading..." page to crawlers.
			const settled = await waitForContent(page)
			if (!settled) {
				console.warn(`⚠️ ${route}: still showing a loading state after ${SETTLE_MS}ms — skipped`)
				skipped.push(route)
				continue
			}

			const { markup, text } = await page.evaluate(() => {
				const root = document.getElementById("root")
				return {
					markup: root?.innerHTML.length || 0,
					text: (root?.innerText || "").replace(/\s+/g, " ").trim().length,
				}
			})
			if (markup < 500) {
				console.warn(`⚠️ ${route}: rendered almost nothing (${markup} chars) — skipped`)
				skipped.push(route)
				continue
			}
			// The 404 page is short on purpose.
			if (text < MIN_TEXT_CHARS && route !== NOT_FOUND_ROUTE) {
				console.warn(`⚠️ ${route}: only ${text} chars of readable text — skipped (skeleton, not content)`)
				skipped.push(route)
				continue
			}

			if (route === "/projects") {
				cardLinks = await page.evaluate(() =>
					[...document.querySelectorAll('#root a[href^="/projects/"]')].map((a) =>
						a.getAttribute("href")
					)
				)
			} else if (route.startsWith("/projects/")) {
				const icon = await page.evaluate(
					() =>
						document.querySelector("main h1")?.parentElement.querySelector("svg")
							?.outerHTML || ""
				)
				icons.set(route.slice("/projects/".length), icon)
			} else if (route === NOT_FOUND_ROUTE) {
				// One file answers every unknown URL, so it names none of them.
				await page.evaluate(() => {
					document.title = "Page not found"
					document
						.querySelectorAll(
							'link[rel="canonical"], meta[property="og:url"], meta[name="twitter:url"], meta[name="robots"], #route-jsonld'
						)
						.forEach((el) => el.remove())
					const robots = document.createElement("meta")
					robots.name = "robots"
					robots.content = "noindex"
					document.head.appendChild(robots)
				})
			}

			// Cloudflare rewrites addresses in served HTML into /cdn-cgi/l/email-protection
			// links, which crawlers then follow to a 404. These markers switch that off.
			const html = ("<!doctype html>\n" + (await page.evaluate(() => document.documentElement.outerHTML)))
				.replace(/<body[^>]*>/, "$&<!--email_off-->")
				.replace("</body>", "<!--/email_off--></body>")
			const outFile =
				route === "/"
					? path.join(DIST, "index.html")
					: route === NOT_FOUND_ROUTE
						? path.join(DIST, "404.html")
						: path.join(DIST, route.slice(1), "index.html")
			fs.mkdirSync(path.dirname(outFile), { recursive: true })
			fs.writeFileSync(outFile, html)
			written++
			console.log(`✓ prerendered ${route} (${(html.length / 1024).toFixed(0)} KB)`)
		}
		await writeCards(page, icons)
	} finally {
		await browser.close()
		server.close()
	}

	console.log(`✅ Prerender complete: ${written}/${routes.length} routes`)

	const dead = cardLinks.filter(
		(href) => !fs.existsSync(path.join(DIST, href.split(/[?#]/)[0], "index.html"))
	)
	const problems = [
		skipped.length && `routes skipped: ${skipped.join(", ")}`,
		dead.length && `linked from /projects with no page: ${dead.join(", ")}`,
		!fs.existsSync(path.join(DIST, "404.html")) && "dist/404.html was not written",
	].filter(Boolean)
	if (problems.length) throw new Error(problems.join("; "))
}

main().catch((err) => {
	console.error(`❌ prerender failed: ${err.message}`)
	process.exit(1)
})
