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

import { useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Link } from "react-router-dom"
import {
	ArrowTopRightOnSquareIcon,
	BookOpenIcon,
	DocumentTextIcon,
	XMarkIcon,
} from "@heroicons/react/24/outline"
import { FaGithub } from "react-icons/fa"
import { applyOpacity, parseColor } from "../utils/themeUtils"
import UnifiedIcon from "./UnifiedIcon"
import ProjectCover from "./ProjectCover"

const POPOVER_WIDTH = 352
const GAP = 12
const EDGE = 8

const FOCUSABLE =
	'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'

const formatDate = (value) => {
	if (!value) return ""
	const date = new Date(value)
	if (Number.isNaN(date.getTime())) return ""
	return date.toLocaleDateString("en-US", {
		year: "numeric",
		month: "short",
		day: "numeric",
	})
}

// GitHub reports size in kilobytes
const formatSize = (kb) => {
	if (typeof kb !== "number" || kb <= 0) return ""
	if (kb < 1024) return `${kb} KB`
	return `${(kb / 1024).toFixed(kb < 10240 ? 1 : 0)} MB`
}

const licenseName = (license) => {
	const name =
		typeof license === "string"
			? license
			: license?.spdx_id || license?.name || ""
	return name && name !== "NOASSERTION" ? name : ""
}

const techName = (tech) => (typeof tech === "string" ? tech : tech?.name || "")

/**
 * Everything the card does not have room for: stats, every topic and
 * technology, the language split and the links, plus the repo's social preview
 * image. Rendered through a portal and positioned with fixed coordinates, so
 * opening it never moves anything in the page.
 *
 * Only values that exist are shown. A zero count, a missing date or a missing
 * licence leaves its row out rather than printing a placeholder.
 */
const ProjectDetailsPopover = ({
	open,
	modal = false,
	pinned = false,
	anchorRef,
	panelRef,
	id,
	onClose,
	project,
	accent,
	iconName = "",
	FallbackIcon,
	getTechnologyIcon,
	languageColor,
	topicStyle,
	techStyle,
	socialSources = [],
	allowSourceToggle = true,
	coverUrl = "",
	detailSlug = null,
}) => {
	const localRef = useRef(null)
	const ref = panelRef || localRef
	const [position, setPosition] = useState(null)
	const [selectedKey, setSelectedKey] = useState(null)
	const [failedKeys, setFailedKeys] = useState([])
	const [loadedKey, setLoadedKey] = useState(null)

	const name = project.name || project.full_name || "Project"
	const color = parseColor(accent) || "#a855f7"

	// Anchored placement: beside the card where there is room, otherwise over
	// the middle of the viewport, always clamped inside it.
	useLayoutEffect(() => {
		if (!open || modal) return undefined
		const place = () => {
			const panel = ref.current
			const anchor = anchorRef?.current
			if (!panel || !anchor) return
			const rect = anchor.getBoundingClientRect()
			const vw = document.documentElement.clientWidth
			const vh = window.innerHeight
			const width = Math.min(POPOVER_WIDTH, vw - EDGE * 2)
			const height = Math.min(panel.offsetHeight, vh - EDGE * 2)
			let left
			if (vw - rect.right - EDGE >= width + GAP) left = rect.right + GAP
			else if (rect.left - EDGE >= width + GAP) left = rect.left - GAP - width
			else left = (vw - width) / 2
			left = Math.min(Math.max(left, EDGE), vw - width - EDGE)
			const top = Math.min(Math.max(rect.top, EDGE), vh - height - EDGE)
			setPosition({ left, top, width, maxHeight: vh - EDGE * 2 })
		}
		place()
		window.addEventListener("resize", place)
		window.addEventListener("scroll", place, true)
		return () => {
			window.removeEventListener("resize", place)
			window.removeEventListener("scroll", place, true)
		}
	}, [open, modal, anchorRef, ref])

	// Move focus into a pinned popover so keyboard and screen reader users land
	// in it; Tab then stays inside until it is closed.
	useLayoutEffect(() => {
		if (open && pinned && ref.current) {
			ref.current.focus({ preventScroll: true })
		}
	}, [open, pinned, ref])

	const handleKeyDown = (event) => {
		if (!pinned || event.key !== "Tab" || !ref.current) return
		const items = [...ref.current.querySelectorAll(FOCUSABLE)]
		if (items.length === 0) {
			event.preventDefault()
			return
		}
		const first = items[0]
		const last = items[items.length - 1]
		const active = document.activeElement
		if (event.shiftKey && (active === first || active === ref.current)) {
			event.preventDefault()
			last.focus()
		} else if (!event.shiftKey && active === last) {
			event.preventDefault()
			first.focus()
		}
	}

	// Stats: a zero count says nothing, so only counts above zero are listed
	const urls = project.statsUrls || {}
	const stats = [
		["Stars", project.stargazers_count, urls.starsUrl],
		["Forks", project.forks_count, urls.forksUrl],
		["Watchers", project.watchers_count, urls.watchersUrl],
		["Open issues", project.open_issues_count, urls.issuesUrl],
	].filter(([, count]) => typeof count === "number" && count > 0)

	// created_at and updated_at are filled with "now" for a project that has no
	// repo behind it, so a date from those is only trusted for repo-backed cards.
	const repoBacked = !project.isStatic || project.isMerged
	const facts = [
		["Last push", formatDate(project.pushed_at)],
		[
			"Created",
			repoBacked
				? formatDate(project.created_at)
				: formatDate(project.startDate),
		],
		["Size", formatSize(project.size)],
		["License", licenseName(project.license)],
		["Default branch", project.default_branch || ""],
		["Status", project.status || ""],
		["Category", project.category || ""],
	].filter(([, value]) => value)

	const languages = Array.isArray(project.languages)
		? project.languages
				.filter((l) => l?.name && Number(l.percentage) > 0)
				.slice(0, 6)
		: []

	// A static-only project reuses its technologies as topics; list each once
	const technologies = (project.technologies || []).map(techName).filter(Boolean)
	const techKeys = new Set(technologies.map((t) => t.toLowerCase()))
	const topics = (project.topics || []).filter(
		(t) => t && !techKeys.has(String(t).toLowerCase())
	)

	const links = [
		detailSlug && {
			key: "details",
			label: "Details",
			Icon: DocumentTextIcon,
			to: `/projects/${detailSlug}`,
		},
		(project.html_url || project.githubUrl) && {
			key: "code",
			label: "Code",
			Icon: FaGithub,
			href: project.html_url || project.githubUrl,
		},
		(project.homepage || project.liveUrl || project.demoUrl) && {
			key: "live",
			label: "Live",
			Icon: ArrowTopRightOnSquareIcon,
			href: project.homepage || project.liveUrl || project.demoUrl,
		},
		project.documentationUrl &&
			project.documentationUrl !== project.html_url && {
				key: "docs",
				label: "Docs",
				Icon: BookOpenIcon,
				href: project.documentationUrl,
			},
	].filter(Boolean)

	// Preview image: the source chosen, else the first that has not failed.
	// With none left the themed cover is drawn.
	const available = socialSources.filter((s) => !failedKeys.includes(s.key))
	const active =
		available.find((s) => s.key === selectedKey) || available[0] || null
	const showToggle = allowSourceToggle && socialSources.length > 1 && active

	const chip =
		"flex items-center gap-1 px-2 py-0.5 text-xs rounded-full font-medium"

	// Closed: draw nothing, but stay mounted so the preview state survives
	if (!open) return null

	const panel = (
		<div
			ref={ref}
			id={id}
			role="dialog"
			aria-modal={modal && pinned ? "true" : "false"}
			aria-label={`${name} details`}
			tabIndex={-1}
			onKeyDown={handleKeyDown}
			className={`overflow-y-auto overscroll-contain rounded-xl border border-gray-600/60 bg-gray-900/95 text-left shadow-2xl shadow-black/60 backdrop-blur-md outline-none ${
				modal ? "w-full max-w-sm" : "fixed z-50"
			}`}
			style={
				modal
					? { maxHeight: "85vh" }
					: {
							left: position?.left ?? 0,
							top: position?.top ?? 0,
							width: position?.width ?? POPOVER_WIDTH,
							maxHeight: position?.maxHeight,
							visibility: position ? "visible" : "hidden",
						}
			}
		>
			{/* Preview */}
			<div className="relative w-full overflow-hidden rounded-t-xl bg-gray-950">
				{active ? (
					<div className="relative w-full" style={{ aspectRatio: "2 / 1" }}>
						{loadedKey !== active.key && (
							<div className="absolute inset-0 animate-pulse bg-gradient-to-br from-gray-800 to-gray-900" />
						)}
						<img
							key={active.key}
							src={active.url}
							alt={`${name} preview`}
							width={1200}
							height={600}
							decoding="async"
							referrerPolicy="no-referrer"
							className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 motion-reduce:transition-none ${
								loadedKey === active.key ? "opacity-100" : "opacity-0"
							}`}
							onLoad={() => setLoadedKey(active.key)}
							onError={() => setFailedKeys((prev) => [...prev, active.key])}
						/>
					</div>
				) : (
					<ProjectCover src={coverUrl} name={name} accent={accent} />
				)}
				{showToggle && (
					<div className="absolute right-2 top-2 flex items-center gap-1 rounded-md border border-white/10 bg-black/60 p-1 backdrop-blur-sm">
						{socialSources.map((source) => (
							<button
								key={source.key}
								type="button"
								aria-pressed={source.key === active.key}
								onClick={() => {
									setFailedKeys((prev) => prev.filter((k) => k !== source.key))
									setSelectedKey(source.key)
								}}
								className={`rounded px-2 py-1 text-[10px] font-medium transition-colors ${
									source.key === active.key
										? "bg-purple-500/70 text-white"
										: "bg-white/10 text-gray-200 hover:bg-white/20"
								}`}
							>
								{source.label}
							</button>
						))}
					</div>
				)}
			</div>

			<div className="space-y-4 p-4">
				{/* Title */}
				<div className="flex items-center gap-3">
					<div
						className="flex-shrink-0 rounded-lg p-2"
						style={{
							background: `linear-gradient(90deg, ${color} 0%, ${applyOpacity(
								color,
								0.85
							)} 100%)`,
						}}
					>
						{iconName ? (
							<UnifiedIcon
								name={iconName}
								className="h-5 w-5 text-white"
								fallback={<FallbackIcon className="h-5 w-5 text-white" />}
							/>
						) : (
							<FallbackIcon className="h-5 w-5 text-white" />
						)}
					</div>
					<h4 className="min-w-0 flex-1 truncate text-base font-semibold text-white">
						{name}
					</h4>
					{(pinned || modal) && (
						<button
							type="button"
							onClick={onClose}
							aria-label="Close details"
							className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-gray-300 transition-colors hover:bg-white/10 hover:text-white"
						>
							<XMarkIcon className="h-5 w-5" />
						</button>
					)}
				</div>

				{project.description && (
					<p className="text-sm text-gray-300">{project.description}</p>
				)}

				{stats.length > 0 && (
					<ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-300">
						{stats.map(([label, count, url]) => (
							<li key={label}>
								{url ? (
									<a
										href={url}
										target="_blank"
										rel="noopener noreferrer"
										className="transition-colors hover:text-white"
									>
										<span className="font-semibold text-white">
											{count.toLocaleString("en-US")}
										</span>{" "}
										{label.toLowerCase()}
									</a>
								) : (
									<span>
										<span className="font-semibold text-white">
											{count.toLocaleString("en-US")}
										</span>{" "}
										{label.toLowerCase()}
									</span>
								)}
							</li>
						))}
					</ul>
				)}

				{facts.length > 0 && (
					<dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
						{facts.map(([label, value]) => (
							<div key={label} className="min-w-0">
								<dt className="text-gray-500">{label}</dt>
								<dd className="truncate text-gray-200" title={value}>
									{value}
								</dd>
							</div>
						))}
					</dl>
				)}

				{languages.length > 0 && (
					<div>
						<div
							className="flex h-1.5 w-full overflow-hidden rounded-full bg-gray-800"
							aria-hidden="true"
						>
							{languages.map((l) => (
								<span
									key={l.name}
									style={{
										width: `${Number(l.percentage)}%`,
										backgroundColor: languageColor(l.name),
									}}
								/>
							))}
						</div>
						<ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-300">
							{languages.map((l) => (
								<li key={l.name} className="flex items-center gap-1">
									<span
										className="h-2 w-2 rounded-full"
										style={{ backgroundColor: languageColor(l.name) }}
										aria-hidden="true"
									/>
									{l.name}
									<span className="text-gray-500">{l.percentage}%</span>
								</li>
							))}
						</ul>
					</div>
				)}

				{topics.length > 0 && (
					<div>
						<h5 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-gray-500">
							Topics
						</h5>
						<ul className="flex flex-wrap gap-1">
							{topics.map((topic) => {
								const TopicIcon = getTechnologyIcon(topic)
								return (
									<li key={topic} className={chip} style={topicStyle}>
										{TopicIcon && <TopicIcon className="h-3 w-3" />}
										{topic}
									</li>
								)
							})}
						</ul>
					</div>
				)}

				{technologies.length > 0 && (
					<div>
						<h5 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-gray-500">
							Built with
						</h5>
						<ul className="flex flex-wrap gap-1">
							{technologies.map((tech) => {
								const TechIcon = getTechnologyIcon(tech)
								return (
									<li key={tech} className={chip} style={techStyle}>
										{TechIcon && <TechIcon className="h-3 w-3" />}
										{tech}
									</li>
								)
							})}
						</ul>
					</div>
				)}

				{links.length > 0 && (
					<div className="flex flex-wrap gap-2 border-t border-white/10 pt-3">
						{links.map(({ key, label, Icon, to, href }) => {
							const classes =
								"inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-gray-200 transition-colors hover:bg-white/10"
							return to ? (
								<Link key={key} to={to} className={classes}>
									<Icon className="h-4 w-4" />
									{label}
								</Link>
							) : (
								<a
									key={key}
									href={href}
									target="_blank"
									rel="noopener noreferrer"
									className={classes}
								>
									<Icon className="h-4 w-4" />
									{label}
									<span className="sr-only"> (opens in a new tab)</span>
								</a>
							)
						})}
					</div>
				)}
			</div>
		</div>
	)

	if (modal) {
		return createPortal(
			<div
				className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
				onPointerDown={(event) => {
					if (event.target === event.currentTarget) onClose()
				}}
			>
				{panel}
			</div>,
			document.body
		)
	}
	return createPortal(panel, document.body)
}

export default ProjectDetailsPopover
