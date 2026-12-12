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

import { useCallback, useEffect, useId, useRef, useState } from "react"
import { motion } from "framer-motion"
import { Link } from "react-router-dom"
import {
	CodeBracketIcon,
	InformationCircleIcon,
	CalendarIcon,
	ArrowTopRightOnSquareIcon,
	EyeIcon,
	ExclamationTriangleIcon,
	DocumentTextIcon,
} from "@heroicons/react/24/outline"
import { parseColor, applyOpacity } from "../utils/themeUtils"
import UnifiedIcon from "./UnifiedIcon"
import ProjectCover from "./ProjectCover"
import ProjectDetailsPopover from "./ProjectDetailsPopover"
import {
	resolveProjectCover,
	resolveSocialSources,
	coverAccentFor,
} from "../utils/projectCover"
import {
	FaGithub,
	FaReact,
	FaNodeJs,
	FaPython,
	FaJava,
	FaHtml5,
	FaCss3Alt,
	FaAws,
	FaPhp,
	FaVuejs,
	FaAngular,
	FaDocker,
	FaGitAlt,
	FaDatabase,
	FaMobile,
	FaCode,
	FaGlobe,
} from "react-icons/fa"
import {
	SiJavascript,
	SiTypescript,
	SiMongodb,
	SiPostgresql,
	SiTailwindcss,
	SiExpress,
	SiNextdotjs,
	SiGithubcopilot,
	SiNestjs,
	SiRedis,
	SiGraphql,
	SiKubernetes,
	SiFirebase,
	SiVercel,
	SiNetlify,
	SiVuedotjs,
	SiSvelte,
	SiNuxt,
	SiGo,
	SiRust,
	SiCplusplus,
	SiC,
	SiRuby,
	SiElixir,
	SiScala,
	SiKotlin,
	SiSwift,
	SiFlutter,
	SiElectron,
	SiMysql,
	SiSqlite,
	SiDjango,
	SiFlask,
	SiSpring,
	SiSupabase,
	SiPrisma,
	SiVite,
	SiWebpack,
	SiGooglecloud,
} from "react-icons/si"

// Only one details popover is open at a time; opening one closes the last.
let activePopover = null

// Narrow screens and touch devices get the details as a centred sheet rather
// than a popover beside the card, which has no room there.
const prefersSheet = () =>
	typeof window !== "undefined" &&
	window.matchMedia("(max-width: 639px), (pointer: coarse)").matches

const HOVER_DELAY_MS = 350
const LEAVE_DELAY_MS = 200

const ProjectCard = ({
	project,
	index = 0,
	accentColor = null,
	globalButtonStyles = {},
	tagStyles = {},
	showSocialImage = true,
	socialPreviewConfig = {},
	dsaStats = null,
	detailSlug = null,
	priority = false,
	showFeaturedBadge = true,
	manifestIcon = "",
}) => {
	// Animation variants
	const cardVariants = {
		hidden: {
			opacity: 0,
			y: 20,
		},
		visible: {
			opacity: 1,
			y: 0,
			transition: {
				duration: 0.5,
				delay: index * 0.1,
			},
		},
	}

	const formatDate = (dateString) => {
		if (!dateString) return "Recently"
		try {
			const date = new Date(dateString)
			return date.toLocaleDateString("en-US", {
				year: "numeric",
				month: "short",
			})
		} catch {
			return "Recently"
		}
	}

	const getLanguageColor = (language) => {
		const colors = {
			JavaScript: "#f1e05a",
			TypeScript: "#3178c6",
			Python: "#3572A5",
			Java: "#b07219",
			HTML: "#e34c26",
			CSS: "#1572B6",
			React: "#61dafb",
			Vue: "#4FC08D",
			Angular: "#dd1b16",
			"C++": "#f34b7d",
			C: "#555555",
			Go: "#00ADD8",
			Rust: "#dea584",
			PHP: "#4F5D95",
			Ruby: "#701516",
			Swift: "#FA7343",
			Kotlin: "#A97BFF",
			Dart: "#00B4AB",
		}
		return colors[language] || "#8b5cf6"
	}

	const getTechnologyIcon = (tech) => {
		const techLower = tech.toLowerCase()
		const iconMap = {
			// Frontend Languages & Frameworks
			javascript: SiJavascript,
			js: SiJavascript,
			typescript: SiTypescript,
			ts: SiTypescript,
			html: FaHtml5,
			html5: FaHtml5,
			css: FaCss3Alt,
			css3: FaCss3Alt,
			react: FaReact,
			reactjs: FaReact,
			vue: FaVuejs,
			vuejs: FaVuejs,
			"vue.js": SiVuedotjs,
			angular: FaAngular,
			angularjs: FaAngular,
			svelte: SiSvelte,
			next: SiNextdotjs,
			nextjs: SiNextdotjs,
			"next.js": SiNextdotjs,
			nuxt: SiNuxt,
			nuxtjs: SiNuxt,
			tailwind: SiTailwindcss,
			copilot: SiGithubcopilot,
			copilotx: SiGithubcopilot,
			githubcopilot: SiGithubcopilot,
			githuborg: SiGithubcopilot,
			tailwindcss: SiTailwindcss,
			python: FaPython,
			java: FaJava,
			php: FaPhp,
			node: FaNodeJs,
			nodejs: FaNodeJs,
			"node.js": FaNodeJs,
			express: SiExpress,
			expressjs: SiExpress,
			nestjs: SiNestjs,
			nest: SiNestjs,
			django: SiDjango,
			flask: SiFlask,
			spring: SiSpring,
			springboot: SiSpring,
			go: SiGo,
			golang: SiGo,
			rust: SiRust,
			"c++": SiCplusplus,
			cpp: SiCplusplus,
			c: SiC,
			ruby: SiRuby,
			elixir: SiElixir,
			scala: SiScala,
			kotlin: SiKotlin,
			swift: SiSwift,
			flutter: SiFlutter,
			dart: SiFlutter,
			electron: SiElectron,
			mobile: FaMobile,
			android: FaMobile,
			ios: FaMobile,
			mongodb: SiMongodb,
			mongo: SiMongodb,
			postgresql: SiPostgresql,
			postgres: SiPostgresql,
			mysql: SiMysql,
			sqlite: SiSqlite,
			redis: SiRedis,
			database: FaDatabase,
			db: FaDatabase,
			docker: FaDocker,
			git: FaGitAlt,
			github: FaGithub,
			firebase: SiFirebase,
			supabase: SiSupabase,
			graphql: SiGraphql,
			prisma: SiPrisma,
			vite: SiVite,
			webpack: SiWebpack,
			kubernetes: SiKubernetes,
			k8s: SiKubernetes,
			aws: FaAws,
			gcp: SiGooglecloud,
			google: SiGooglecloud,
			vercel: SiVercel,
			netlify: SiNetlify,
			heroku: FaGlobe, // SiHeroku retired from react-icons 5.7 (Simple Icons removal)
			web: FaGlobe,
			website: FaGlobe,
			webapp: FaGlobe,
			api: FaCode,
			backend: FaCode,
			frontend: FaCode,
			fullstack: FaCode,
		}

		return iconMap[techLower] || CodeBracketIcon
	}

	// Get the best icon for the project - prioritize frameworks over language
	const getProjectIcon = () => {
		// Priority order: technologies -> topics -> language
		const frameworkKeywords = [
			"react",
			"vue",
			"angular",
			"svelte",
			"next",
			"nuxt",
			"flask",
			"django",
			"express",
			"nest",
			"spring",
			"laravel",
			"rails",
			"flutter",
			"electron",
			"tailwind",
			"bootstrap",
			"fastapi",
			"gin",
			"fiber",
			"actix",
		]

		// Check technologies first
		if (project.technologies && project.technologies.length > 0) {
			for (const tech of project.technologies) {
				const techName = (
					typeof tech === "string" ? tech : tech.name
				).toLowerCase()
				if (frameworkKeywords.some((fw) => techName.includes(fw))) {
					return getTechnologyIcon(techName)
				}
			}
			// Otherwise take the first technology that actually maps to an icon
			for (const tech of project.technologies) {
				const icon = getTechnologyIcon(
					typeof tech === "string" ? tech : tech.name
				)
				if (icon !== CodeBracketIcon) return icon
			}
		}

		// Check topics for frameworks
		if (project.topics && project.topics.length > 0) {
			for (const topic of project.topics) {
				const topicLower = topic.toLowerCase()
				if (frameworkKeywords.some((fw) => topicLower.includes(fw))) {
					return getTechnologyIcon(topicLower)
				}
			}
			// Topics come back from GitHub alphabetically, so the first one is rarely
			// the meaningful one - "cache" before "rust". Take the first that maps,
			// and fall through to the language when none of them do.
			for (const topic of project.topics) {
				const icon = getTechnologyIcon(topic)
				if (icon !== CodeBracketIcon) return icon
			}
		}

		// Fallback to language
		return getTechnologyIcon(project.language || "code")
	}

	const ProjectIcon = getProjectIcon()

	const statItems = [
		{
			key: "forks",
			count: project.forks_count,
			url: project.statsUrls?.forksUrl,
			label: "forks",
			Icon: CodeBracketIcon,
			hover: "hover:text-blue-400",
		},
		{
			key: "watchers",
			count: project.watchers_count,
			url: project.statsUrls?.watchersUrl,
			label: "watchers",
			Icon: EyeIcon,
			hover: "hover:text-green-400",
		},
		{
			key: "issues",
			count: project.open_issues_count,
			url: project.statsUrls?.issuesUrl,
			label: "issues",
			Icon: ExclamationTriangleIcon,
			hover: "hover:text-red-400",
		},
	].filter((item) => typeof item.count === "number" && item.count > 0)

	const dsa = dsaStats?.stats || {}
	const showDsaRow =
		(dsa.easy || 0) + (dsa.medium || 0) + (dsa.hard || 0) > 0

	// An explicit react-icons name from settings.json or the repo's manifest
	// beats every guess above. Unknown names fall back to the guess rather than
	// rendering nothing.
	const chosenIcon = project.icon || manifestIcon
	const iconName = /^[A-Z][A-Za-z0-9]{1,39}$/.test(chosenIcon || "")
		? chosenIcon
		: ""

	// Determine effective styling: per-project styling -> global props -> defaults
	const effectiveStyling = project?.styling || {}
	const effectiveAccent =
		effectiveStyling.accentColor || accentColor || "#a855f7"
	const effectiveButtonStyles = {
		code: (effectiveStyling.buttonStyles &&
			effectiveStyling.buttonStyles.code) ||
			globalButtonStyles.code || {
				background: "linear-gradient(90deg,#334155,#1f2937)",
				textColor: "#ffffff",
			},
		live: (effectiveStyling.buttonStyles &&
			effectiveStyling.buttonStyles.live) ||
			globalButtonStyles.live || {
				background: "linear-gradient(90deg,#7c3aed,#ec4899)",
				textColor: "#ffffff",
			},
	}

	// Tag styling with brighter defaults
	const effectiveTagStyles = {
		topics: {
			backgroundOpacity: tagStyles?.topics?.backgroundOpacity ?? 0.18,
			textColor: tagStyles?.topics?.textColor || "#e9d5ff", // brighter purple
			borderOpacity: tagStyles?.topics?.borderOpacity ?? 0.3,
		},
		technologies: {
			backgroundColor:
				tagStyles?.technologies?.backgroundColor || "rgba(96, 165, 250, 0.2)",
			textColor: tagStyles?.technologies?.textColor || "#93c5fd", // brighter blue
			borderColor:
				tagStyles?.technologies?.borderColor || "rgba(96, 165, 250, 0.35)",
		},
	}

	// Themed cover: a cover file from the project or settings, else one drawn
	// from the accent colour (see ProjectCover). GitHub OpenGraph images are
	// not used, they are white on a dark site.
	const coverUrl = showSocialImage
		? resolveProjectCover(project, socialPreviewConfig)
		: ""

	// Details popover: opens on mouse hover, on keyboard focus, or from the
	// "more" button (the only way on touch). Hover and focus show a preview;
	// the button pins it, moves focus into it and closes it again on Escape.
	const [phase, setPhase] = useState("closed") // closed | preview | pinned
	const [everOpened, setEverOpened] = useState(false)
	const [asSheet, setAsSheet] = useState(false)
	const phaseRef = useRef("closed")
	const timerRef = useRef(0)
	const skipFocusOpen = useRef(false)
	const anchorRef = useRef(null)
	const buttonRef = useRef(null)
	const panelRef = useRef(null)
	const popoverId = useId()
	const token = useRef({})

	const changePhase = useCallback((next) => {
		phaseRef.current = next
		setPhase(next)
	}, [])

	const closePopover = useCallback(
		(restoreFocus = false) => {
			clearTimeout(timerRef.current)
			const wasPinned = phaseRef.current === "pinned"
			changePhase("closed")
			if (activePopover?.token === token.current) activePopover = null
			if (restoreFocus && wasPinned && buttonRef.current) {
				skipFocusOpen.current = true
				buttonRef.current.focus({ preventScroll: true })
				skipFocusOpen.current = false
			}
		},
		[changePhase]
	)

	const openPopover = useCallback(
		(next) => {
			clearTimeout(timerRef.current)
			if (activePopover && activePopover.token !== token.current) {
				activePopover.close()
			}
			activePopover = { token: token.current, close: closePopover }
			setEverOpened(true)
			changePhase(next)
		},
		[changePhase, closePopover]
	)

	// Escape, and a press outside a pinned popover, close it. Both listeners
	// exist only while it is open.
	useEffect(() => {
		if (phase === "closed") return undefined
		const onKeyDown = (event) => {
			if (event.key === "Escape") closePopover(true)
		}
		const onPointerDown = (event) => {
			if (phaseRef.current !== "pinned") return
			const inside = (node) => node && node.contains(event.target)
			if (!inside(panelRef.current) && !inside(anchorRef.current)) {
				closePopover()
			}
		}
		document.addEventListener("keydown", onKeyDown)
		document.addEventListener("pointerdown", onPointerDown)
		return () => {
			document.removeEventListener("keydown", onKeyDown)
			document.removeEventListener("pointerdown", onPointerDown)
		}
	}, [phase, closePopover])

	useEffect(
		() => () => {
			clearTimeout(timerRef.current)
			if (activePopover?.token === token.current) activePopover = null
		},
		[]
	)

	const handlePointerEnter = (event) => {
		if (event.pointerType !== "mouse" || prefersSheet()) return
		clearTimeout(timerRef.current)
		if (phaseRef.current === "closed") {
			timerRef.current = setTimeout(
				() => openPopover("preview"),
				HOVER_DELAY_MS
			)
		}
	}

	const handlePointerLeave = (event) => {
		if (event.pointerType !== "mouse") return
		clearTimeout(timerRef.current)
		// A pinned popover stays until the reader closes it
		if (phaseRef.current === "preview") {
			timerRef.current = setTimeout(() => closePopover(), LEAVE_DELAY_MS)
		}
	}

	const handleFocus = (event) => {
		if (skipFocusOpen.current || phaseRef.current !== "closed") return
		if (prefersSheet() || !event.target.matches?.(":focus-visible")) return
		openPopover("preview")
	}

	const handleBlur = (event) => {
		if (phaseRef.current !== "preview") return
		const next = event.relatedTarget
		if (!next) return
		if (anchorRef.current?.contains(next) || panelRef.current?.contains(next)) {
			return
		}
		closePopover()
	}

	const handleMoreClick = () => {
		if (phaseRef.current === "pinned") {
			closePopover(true)
			return
		}
		setAsSheet(prefersSheet())
		openPopover("pinned")
	}

	const chipIcon = (name) => {
		const Icon = getTechnologyIcon(name)
		return Icon === CodeBracketIcon ? null : Icon
	}
	const topicChipStyle = {
		backgroundColor: applyOpacity(
			parseColor(effectiveAccent),
			effectiveTagStyles.topics.backgroundOpacity
		),
		color: effectiveTagStyles.topics.textColor,
		border: `1px solid ${applyOpacity(
			parseColor(effectiveAccent),
			effectiveTagStyles.topics.borderOpacity
		)}`,
	}
	const techChipStyle = {
		backgroundColor: effectiveTagStyles.technologies.backgroundColor,
		color: effectiveTagStyles.technologies.textColor,
		border: `1px solid ${effectiveTagStyles.technologies.borderColor}`,
	}
	const detailsName = project.name || project.full_name || "this project"

	return (
		<div
			ref={anchorRef}
			className="h-full"
			onPointerEnter={handlePointerEnter}
			onPointerLeave={handlePointerLeave}
			onFocus={handleFocus}
			onBlur={handleBlur}
		>
		<motion.div
			variants={cardVariants}
			initial="hidden"
			animate="visible"
			whileHover={{
				y: -8,
				transition: { duration: 0.3 },
			}}
			className="bg-gray-900/50 backdrop-blur-sm border border-gray-700/50 rounded-xl overflow-hidden hover:border-purple-500/50 transition-all duration-300 group h-full flex flex-col relative"
		>
			{/* Cover */}
			{showSocialImage && (
				<ProjectCover
					src={coverUrl}
					name={project.name || project.full_name || ""}
					accent={effectiveStyling.accentColor || coverAccentFor(project.name)}
					priority={priority}
				/>
			)}

			{/* Card Content */}
			<div className="p-6 flex flex-col flex-grow">
				{/* CodeLedger Ribbon and Stats */}
				{project.codeLedgerProject && (
					<div className="mb-3">
						<div className="flex items-center gap-1.5 mb-2">
							<span className="text-[9px] font-bold uppercase tracking-[0.12em] px-2 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
								⚡ CodeLedger
							</span>
						</div>
						{showDsaRow && (
							<div className="flex gap-2 text-[11px] mb-2">
								<span className="text-emerald-400">{dsa.easy || 0}E</span>
								<span className="text-amber-400">{dsa.medium || 0}M</span>
								<span className="text-rose-400">{dsa.hard || 0}H</span>
								{dsaStats.currentStreak > 0 && (
									<span className="text-slate-500 ml-auto">{dsaStats.currentStreak}d streak</span>
								)}
							</div>
						)}
					</div>
				)}

				{/* Header */}
				<div className="flex items-start justify-between mb-4">
					<div className="flex items-center space-x-3 flex-1 min-w-0">
						<div
							className="p-2 rounded-lg flex-shrink-0"
							style={
								effectiveAccent
									? {
											background: `linear-gradient(90deg, ${parseColor(
												effectiveAccent
											)} 0%, ${applyOpacity(
												parseColor(effectiveAccent),
												0.85
											)} 100%)`,
										}
									: { background: "linear-gradient(90deg,#a855f7,#ec4899)" }
							}
						>
							{iconName ? (
							<UnifiedIcon
								name={iconName}
								className="w-5 h-5 text-white"
								fallback={<ProjectIcon className="w-5 h-5 text-white" />}
							/>
						) : (
							<ProjectIcon className="w-5 h-5 text-white" />
						)}
						</div>
						<div className="flex-1 min-w-0">
							<h3 className="text-lg font-semibold text-white group-hover:text-purple-300 transition-colors truncate">
								{project.name || "Untitled Project"}
							</h3>
							{project.language && (
								<span
									className="text-sm font-medium"
									style={{ color: getLanguageColor(project.language) }}
								>
									{project.language}
								</span>
							)}
						</div>
					</div>

					{/* Details: the touch and keyboard route to the popover */}
						<button
							ref={buttonRef}
							type="button"
							onClick={handleMoreClick}
							aria-haspopup="dialog"
							aria-expanded={phase === "pinned"}
							aria-controls={phase === "closed" ? undefined : popoverId}
							aria-label={`More details about ${detailsName}`}
							className="ml-2 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-white/10 hover:text-white focus-visible:text-white"
						>
							<InformationCircleIcon className="h-5 w-5" />
						</button>
				</div>

				{/* Description */}
				<p className="text-gray-300 text-sm mb-4 line-clamp-3 flex-grow">
					{project.description || "No description available"}
				</p>

				{/* Topics/Tags */}
				{project.topics && project.topics.length > 0 && (
					<div className="mb-4">
						<div className="flex flex-wrap gap-1">
							{project.topics.slice(0, 4).map((topic, idx) => {
								const TopicIcon = getTechnologyIcon(topic)
								const showIcon = TopicIcon !== CodeBracketIcon
								return (
									<span
										key={idx}
										className="flex items-center space-x-1 px-2 py-1 text-xs rounded-full font-medium"
										title={topic}
										style={
											effectiveAccent
												? {
														backgroundColor: applyOpacity(
															parseColor(effectiveAccent),
															effectiveTagStyles.topics.backgroundOpacity
														),
														color: effectiveTagStyles.topics.textColor,
														border: `1px solid ${applyOpacity(
															parseColor(effectiveAccent),
															effectiveTagStyles.topics.borderOpacity
														)}`,
													}
												: {
														backgroundColor: `rgba(168, 85, 247, ${effectiveTagStyles.topics.backgroundOpacity})`,
														color: effectiveTagStyles.topics.textColor,
														border: `1px solid rgba(168, 85, 247, ${effectiveTagStyles.topics.borderOpacity})`,
													}
										}
									>
										{showIcon && <TopicIcon className="w-3 h-3" />}
										<span>{topic}</span>
									</span>
								)
							})}
							{project.topics.length > 4 && (
								<span className="px-2 py-1 text-xs text-gray-400">
									+{project.topics.length - 4} more
								</span>
							)}
						</div>
					</div>
				)}

				{/* Technologies */}
				{project.technologies && project.technologies.length > 0 && (
					<div className="mb-4">
						<div className="flex flex-wrap gap-2">
							{project.technologies.slice(0, 4).map((tech, idx) => {
								const TechIcon = getTechnologyIcon(
									typeof tech === "string" ? tech : tech.name
								)
								const techName = typeof tech === "string" ? tech : tech.name
								const showIcon = TechIcon !== CodeBracketIcon
								return (
									<span
										key={idx}
										className="flex items-center space-x-1 px-2 py-1 text-xs rounded-full font-medium"
										title={techName}
										style={{
											backgroundColor:
												effectiveTagStyles.technologies.backgroundColor,
											color: effectiveTagStyles.technologies.textColor,
											border: `1px solid ${effectiveTagStyles.technologies.borderColor}`,
										}}
									>
										{showIcon && <TechIcon className="w-3 h-3" />}
										<span>{techName}</span>
									</span>
								)
							})}
							{project.technologies.length > 4 && (
								<span className="px-2 py-1 text-xs text-gray-400">
									+{project.technologies.length - 4} more
								</span>
							)}
						</div>
					</div>
				)}

				{/* Stats: a zero count says nothing, so only counts above zero are drawn */}
				{(statItems.length > 0 || project.updated_at) && (
					<div className="flex items-center justify-between text-sm text-gray-400 mb-4">
						<div className="flex items-center gap-3 flex-wrap">
							{statItems.map(({ key, count, url, label, Icon, hover }) =>
								url ? (
									<a
										key={key}
										href={url}
										target="_blank"
										rel="noopener noreferrer"
										className={`inline-flex items-center gap-1 min-h-[24px] min-w-[24px] whitespace-nowrap transition-colors ${hover}`}
										title={`View ${label}`}
										aria-label={`${count} ${label}, opens on GitHub`}
									>
										<Icon className="w-4 h-4" />
										<span>{count}</span>
									</a>
								) : (
									<span
										key={key}
										className="inline-flex items-center gap-1 whitespace-nowrap"
										title={label}
									>
										<Icon className="w-4 h-4" />
										<span>{count}</span>
									</span>
								)
							)}
							{project.updated_at && (
								<div className="flex items-center space-x-1 whitespace-nowrap">
									<CalendarIcon className="w-4 h-4" />
									<span>{formatDate(project.updated_at)}</span>
								</div>
							)}
						</div>
					</div>
				)}

				{/* Action Buttons */}
				<div className="flex space-x-3 mt-auto">
					{/* Detail page — a real internal link so the project page is
					    reachable by crawlers, not only by typing the URL */}
					{detailSlug && (
						<Link
							to={`/projects/${detailSlug}`}
							className="flex items-center space-x-2 px-4 py-2 rounded-lg transition-all duration-300 text-sm font-medium hover:scale-105 flex-1 justify-center border border-white/15 text-gray-200 hover:bg-white/10"
						>
							<DocumentTextIcon className="w-4 h-4" />
							<span>Details</span>
						</Link>
					)}

					{/* GitHub Code Button - Always show for GitHub projects */}
					{(project.html_url || project.githubUrl) && (
						<a
							href={project.html_url || project.githubUrl}
							target="_blank"
							rel="noopener noreferrer"
							className="flex items-center space-x-2 px-4 py-2 rounded-lg transition-all duration-300 text-sm font-medium hover:scale-105 flex-1 justify-center"
							style={{
								background: effectiveButtonStyles.code.background,
								color: effectiveButtonStyles.code.textColor,
							}}
						>
							<FaGithub className="w-4 h-4" />
							<span>Code</span>
						</a>
					)}

					{/* Live Demo Button */}
					{(project.homepage || project.liveUrl || project.demoUrl) && (
						<a
							href={project.homepage || project.liveUrl || project.demoUrl}
							target="_blank"
							rel="noopener noreferrer"
							className="flex items-center space-x-2 px-4 py-2 rounded-lg transition-all duration-300 text-sm font-medium hover:scale-105 flex-1 justify-center"
							style={{
								background: effectiveButtonStyles.live.background,
								color: effectiveButtonStyles.live.textColor,
							}}
						>
							<ArrowTopRightOnSquareIcon className="w-4 h-4" />
							<span>Live</span>
						</a>
					)}
				</div>
			</div>

			{/* Featured Badge */}
			{project.featured && showFeaturedBadge && (
				<div className="absolute top-4 right-4">
					<span className="px-2 py-1 bg-gradient-to-r from-yellow-500 to-orange-500 text-white text-xs font-bold rounded-full">
						Featured
					</span>
				</div>
			)}

			{/* Private Badge */}
			{project.visibility === "private" && (
				<div className="absolute top-4 left-4">
					<span className="px-2 py-1 bg-slate-800/90 border border-slate-500/40 text-slate-200 text-xs font-bold rounded-full">
						Private
					</span>
				</div>
			)}
		</motion.div>

		{/* Nothing below exists, and no image is requested, until first open */}
		{everOpened && (
			<ProjectDetailsPopover
				open={phase !== "closed"}
				modal={asSheet}
				pinned={phase === "pinned"}
				anchorRef={anchorRef}
				panelRef={panelRef}
				id={popoverId}
				onClose={() => closePopover(true)}
				project={project}
				accent={effectiveAccent}
				iconName={iconName}
				FallbackIcon={ProjectIcon}
				getTechnologyIcon={chipIcon}
				languageColor={getLanguageColor}
				topicStyle={topicChipStyle}
				techStyle={techChipStyle}
				socialSources={resolveSocialSources(project, socialPreviewConfig)}
				allowSourceToggle={socialPreviewConfig?.allowSourceToggle !== false}
				coverUrl={coverUrl}
				detailSlug={detailSlug}
			/>
		)}
		</div>
	)
}

export default ProjectCard
