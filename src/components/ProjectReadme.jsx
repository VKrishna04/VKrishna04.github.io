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
 * Renders a project repo's README below its page.
 *
 * The Markdown is fetched at build time by scripts/fetch-project-manifests.js,
 * so it is in the prerendered HTML and a crawler reads it.
 *
 * This is third-party content, so three rules hold:
 *
 *  1. Raw HTML is parsed by rehype-raw and then filtered by rehype-sanitize
 *     against its allow-list. READMEs are full of <div align="center">, badge
 *     images and <details> blocks; skipping the HTML printed the tags as text,
 *     and rendering it unfiltered would run whatever the file contained. The
 *     allow-list drops <script>, event handlers and javascript: URLs and keeps
 *     the layout. `disallowedElements` below is a second line behind it.
 *  2. Every URL goes through urlTransform. READMEs are full of repo-relative
 *     paths that would 404 here, so images resolve against raw.githubusercontent
 *     and links against the repo's GitHub blob view, and only http(s) survives.
 *  3. ```mermaid fences become diagrams. Mermaid is loaded on demand the first
 *     time a page actually contains one, so the library stays off every other
 *     route, and a diagram that fails to parse falls back to its source text.
 *     GitHub's > [!NOTE] alerts are picked out of their blockquote the same
 *     way, since nothing in Markdown makes them special.
 *
 * Lazy-loaded from ProjectDetail so react-markdown stays out of the main bundle.
 */

import { useEffect, useId, useState } from "react"
import Markdown from "react-markdown"
import remarkGfm from "remark-gfm"
import rehypeRaw from "rehype-raw"
import rehypeSanitize from "rehype-sanitize"

// Anchors that only make sense inside GitHub's own rendering, plus the two
// elements Markdown can emit that we would rather not style around.
const DISALLOWED = ["script", "style", "iframe", "object", "embed", "form"]

/*
 * `key` is the attribute the URL came from: "src" for images, "href" for links.
 * Anything that is not http(s) after resolution is dropped rather than passed
 * through, so `javascript:` and `data:` URLs never reach the DOM.
 */
const makeUrlTransform = (imageBase, linkBase) => (url, key) => {
	if (typeof url !== "string" || !url) return ""
	if (url.startsWith("#")) return url // in-document anchor, leave alone
	try {
		// A private project has no bases: stripping the repo clears them. An
		// explicit null is not the same as no base to URL, it throws, so every
		// link and badge on those pages was being dropped. undefined lets the
		// absolute ones through while relative paths still resolve to nothing.
		const base = (key === "src" ? imageBase : linkBase) || undefined
		const resolved = new URL(url, base)
		return resolved.protocol === "https:" || resolved.protocol === "http:"
			? resolved.href
			: ""
	} catch {
		return ""
	}
}

// One loader for the whole page: several diagrams in one README share the
// import and the single initialize() call mermaid requires.
let mermaidPromise = null
const loadMermaid = () => {
	if (!mermaidPromise) {
		mermaidPromise = import("mermaid").then(({ default: mermaid }) => {
			mermaid.initialize({
				startOnLoad: false,
				// Mermaid runs the rendered SVG through DOMPurify at this level,
				// which matters because the diagram source is someone's README.
				securityLevel: "strict",
				theme: "dark",
				fontFamily: "inherit",
			})
			return mermaid
		})
	}
	return mermaidPromise
}

const Mermaid = ({ source }) => {
	// useId spells ids with colons, which mermaid feeds straight into a CSS
	// selector and then fails on. Keep the uniqueness, drop the punctuation.
	const id = `mermaid-${useId().replace(/[^a-zA-Z0-9]/g, "")}`
	const [svg, setSvg] = useState("")

	useEffect(() => {
		let live = true
		loadMermaid()
			.then((mermaid) => mermaid.render(id, source))
			.then(({ svg }) => {
				if (live) setSvg(svg)
			})
			.catch(() => {
				// A diagram that will not parse is not worth an error state:
				// the source stays on screen as the code block it came from.
			})
		return () => {
			live = false
		}
	}, [id, source])

	if (!svg) {
		return (
			<pre className="overflow-x-auto p-4 bg-black/40 border border-white/10 rounded-xl text-sm text-gray-200 mb-4">
				<code>{source}</code>
			</pre>
		)
	}
	return (
		<div
			className="overflow-x-auto p-4 bg-black/40 border border-white/10 rounded-xl mb-4 [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full"
			// mermaid sanitized this with DOMPurify before handing it back.
			dangerouslySetInnerHTML={{ __html: svg }}
		/>
	)
}

// GitHub renders a blockquote whose first line is [!NOTE] as a coloured
// callout. Markdown has no such rule, so without this the marker printed on
// the page as text. The border colour and the label for each kind:
const ALERTS = {
	note: ["border-sky-400/70", "text-sky-300", "Note"],
	tip: ["border-emerald-400/70", "text-emerald-300", "Tip"],
	important: ["border-purple-400/70", "text-purple-300", "Important"],
	warning: ["border-amber-400/70", "text-amber-300", "Warning"],
	caution: ["border-red-400/70", "text-red-300", "Caution"],
}
const ALERT_MARKER = new RegExp(`^\\[!(${Object.keys(ALERTS).join("|")})\\]\\s*`, "i")

/*
 * Runs after rehype-sanitize rather than before it, because the class it sets
 * is one of the five keys above and nothing else: there is no README-supplied
 * value here for the allow-list to filter, and the allow-list does not permit
 * a class on a blockquote anyway.
 */
const rehypeAlerts = () => (tree) => {
	const walk = (node) => {
		node.children?.forEach(walk)
		if (node.tagName !== "blockquote") return
		const para = node.children.find((c) => c.tagName === "p")
		const first = para?.children?.[0]
		const marker = first?.type === "text" && ALERT_MARKER.exec(first.value)
		if (!marker) return
		first.value = first.value.slice(marker[0].length)
		// "> [!NOTE]" with its body in the next paragraph leaves this one empty.
		if (!first.value && para.children.length === 1) {
			node.children = node.children.filter((c) => c !== para)
		}
		node.properties = { ...node.properties, className: ["alert", marker[1].toLowerCase()] }
	}
	walk(tree)
}

// The text inside a fenced code block, whatever depth react-markdown nests it.
const codeText = (node) => {
	if (typeof node === "string") return node
	if (Array.isArray(node)) return node.map(codeText).join("")
	if (node?.props?.children) return codeText(node.props.children)
	return ""
}

// README headings are shifted down one level: the page already owns the h1, and
// a README's own h1 is nearly always the project name repeated.
const heading = (Tag, className) =>
	function H({ children }) {
		return <Tag className={className}>{children}</Tag>
	}

// README links are third-party content and get nofollow, except links to the
// site's own domain and its subdomains, which search engines should follow.
const isOwnSite = (href, siteUrl) => {
	try {
		const site = new URL(siteUrl).hostname
		const host = new URL(href).hostname
		return host === site || host.endsWith(`.${site}`)
	} catch {
		return false
	}
}

const link = (siteUrl) =>
	function A({ href, children }) {
		return href ? (
			<a
				href={href}
				target="_blank"
				rel={
					isOwnSite(href, siteUrl)
						? "noopener"
						: "noopener noreferrer nofollow ugc"
				}
				className="text-purple-300 underline underline-offset-2 hover:text-purple-200"
			>
				{children}
			</a>
		) : (
			<span>{children}</span>
		)
	}

const COMPONENTS = {
	h1: heading("h2", "text-2xl font-bold text-white mt-10 mb-4"),
	h2: heading("h3", "text-xl font-bold text-white mt-8 mb-3"),
	h3: heading("h4", "text-lg font-semibold text-white mt-6 mb-2"),
	h4: heading("h5", "text-base font-semibold text-gray-100 mt-5 mb-2"),
	h5: heading("h6", "text-base font-semibold text-gray-200 mt-4 mb-2"),
	h6: heading("h6", "text-sm font-semibold text-gray-300 mt-4 mb-2"),

	p: ({ children }) => (
		<p className="text-gray-300 leading-relaxed mb-4">{children}</p>
	),
	a: link(),
	ul: ({ children }) => (
		<ul className="list-disc pl-6 space-y-2 text-gray-300 mb-4">{children}</ul>
	),
	ol: ({ children }) => (
		<ol className="list-decimal pl-6 space-y-2 text-gray-300 mb-4">
			{children}
		</ol>
	),
	li: ({ children }) => <li className="leading-relaxed">{children}</li>,
	blockquote: ({ children, className }) => {
		// rehypeAlerts spells it "alert note"; anything else is a plain quote.
		const alert = ALERTS[String(className || "").split(" ")[1]]
		if (!alert) {
			return (
				<blockquote className="border-l-2 border-purple-400/60 pl-4 italic text-gray-400 mb-4">
					{children}
				</blockquote>
			)
		}
		const [border, label, title] = alert
		return (
			<blockquote className={`border-l-2 ${border} pl-4 mb-4`}>
				<p className={`font-semibold mb-1 ${label}`}>{title}</p>
				{children}
			</blockquote>
		)
	},
	hr: () => <hr className="my-8 border-white/10" />,
	img: ({ src, alt }) =>
		src ? (
			<img
				src={src}
				alt={alt || ""}
				loading="lazy"
				className="inline-block max-w-full rounded-lg border border-white/10 my-2"
			/>
		) : null,
	// react-markdown stopped passing an `inline` flag in v9, and an indented
	// code block carries no language class either — so style every <code> as
	// inline and let the <pre> undo it for the block case.
	code: ({ children }) => (
		<code className="px-1.5 py-0.5 rounded bg-black/50 text-purple-200 text-[0.9em]">
			{children}
		</code>
	),
	pre: ({ children }) => {
		// The language lives on the <code> inside, so the swap to a diagram
		// happens here rather than in the code component: a mermaid block
		// replaces the whole <pre>, it does not sit inside one.
		const inner = Array.isArray(children) ? children[0] : children
		const language = inner?.props?.className || ""
		if (/\blanguage-mermaid\b/.test(language)) {
			return <Mermaid source={codeText(inner.props.children).trim()} />
		}
		return (
			<pre className="overflow-x-auto p-4 bg-black/40 border border-white/10 rounded-xl text-sm text-gray-200 mb-4 [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-inherit">
				{children}
			</pre>
		)
	},
	// GitHub-flavoured tables can be much wider than the column; scroll them
	// inside their own box rather than letting the page scroll sideways.
	table: ({ children }) => (
		<div className="overflow-x-auto border border-white/10 rounded-xl mb-4">
			<table className="w-full text-sm text-left">{children}</table>
		</div>
	),
	thead: ({ children }) => (
		<thead className="bg-white/5 text-gray-200">{children}</thead>
	),
	tbody: ({ children }) => <tbody className="text-gray-300">{children}</tbody>,
	tr: ({ children }) => (
		<tr className="border-t border-white/10">{children}</tr>
	),
	th: ({ children }) => (
		<th className="px-4 py-3 font-semibold">{children}</th>
	),
	td: ({ children }) => <td className="px-4 py-3 align-top">{children}</td>,
}

const ProjectReadme = ({ readme, accent, siteUrl }) => {
	if (!readme?.markdown) return null

	const body = (
		<>
			<Markdown
				remarkPlugins={[remarkGfm]}
				// Order matters: raw parses the HTML, sanitize then throws out
				// everything outside the allow-list, and only then does anything
				// of ours run on what survived.
				rehypePlugins={[rehypeRaw, rehypeSanitize, rehypeAlerts]}
				disallowedElements={DISALLOWED}
				unwrapDisallowed
				urlTransform={makeUrlTransform(readme.imageBase, readme.linkBase)}
				components={{ ...COMPONENTS, a: link(siteUrl) }}
			>
				{readme.markdown}
			</Markdown>
			{readme.truncated && (
				<p className="mt-6 text-sm text-gray-500">
					This README was truncated.{" "}
					<a
						href={readme.sourceUrl}
						target="_blank"
						rel="noopener noreferrer"
						className="underline hover:text-gray-300"
					>
						Read the rest on GitHub
					</a>
					.
				</p>
			)}
		</>
	)

	return (
		<section className="mt-16 border-t border-white/10 pt-10">
			{readme.collapsed ? (
				<details className="group">
					<summary
						className="cursor-pointer text-2xl font-bold text-white marker:text-purple-400"
						style={accent ? { color: accent } : undefined}
					>
						{readme.heading}
					</summary>
					<div className="mt-6">{body}</div>
				</details>
			) : (
				<>
					<h2
						className="text-2xl font-bold text-white mb-6"
						style={accent ? { color: accent } : undefined}
					>
						{readme.heading}
					</h2>
					{body}
				</>
			)}
		</section>
	)
}

export default ProjectReadme
