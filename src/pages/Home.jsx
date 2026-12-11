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

import React, { useState, useEffect } from "react"
 
import { motion, useReducedMotion } from "framer-motion"
import { Link } from "react-router-dom"
import Typewriter from "typewriter-effect"
import {
	ArrowDownIcon,
	DocumentArrowDownIcon,
	DocumentDuplicateIcon,
	CheckCircleIcon,
} from "@heroicons/react/24/outline"
import {
	FaGithub,
	FaLinkedin,
	FaTwitter,
	FaInstagram,
	FaDiscord,
	FaYoutube,
	FaTwitch,
	FaTiktok,
	FaMedium,
	FaDev,
	FaStackOverflow,
	FaDribbble,
	FaBehance,
	FaCodepen,
} from "react-icons/fa"
import AnimatedBackground from "../components/AnimatedBackground"
import {
	getButtonStyles,
	getSocialLinkStyles,
	parseColor,
} from "../utils/themeUtils"
import { fetchSettings } from "../utils/settingsCache"
import {
	getGitHubUsername,
	getOwnerName,
	getSiteUrl,
} from "../utils/identity"

const Home = () => {
	const [settings, setSettings] = useState({})
	const reduceMotion = useReducedMotion()
	const [hoveredButton, setHoveredButton] = useState(null)
	const [copiedAllData, setCopiedAllData] = useState(false)

	useEffect(() => {
		// Fetch settings for home page configuration
		fetchSettings()
			.then((data) => setSettings(data))
			.catch((error) => console.warn("Could not fetch settings:", error))
	}, [])

	// Icon mapping for social links
	const iconMap = {
		FaGithub,
		FaLinkedin,
		FaTwitter,
		FaInstagram,
		FaDiscord,
		FaYoutube,
		FaTwitch,
		FaTiktok,
		FaMedium,
		FaDev,
		FaStackOverflow,
		FaDribbble,
		FaBehance,
		FaCodepen,
	}

	// Icon mapping for buttons
	const buttonIconMap = {
		ArrowDownIcon,
		DocumentArrowDownIcon,
	}

	const getIconComponent = (iconName) => {
		return iconMap[iconName]
	}

	const getButtonIcon = (iconName) => {
		return buttonIconMap[iconName]
	}

	const getProfileImageUrl = () => {
		const imageConfig = settings.home?.profileImage
		if (!imageConfig) return settings.display?.profileImage

		switch (imageConfig.type) {
			case "github":
				return (
					imageConfig.customUrl ||
					`https://github.com/${
						settings.home?.profileImage?.devUsername ||
						getGitHubUsername(settings)
					}.png`
				)
			case "display":
				return settings.display?.profileImage
			case "custom":
				return imageConfig.customUrl
			default:
				return settings.display?.profileImage
		}
	}

	const getSocialLinks = () => {
		if (!settings.social?.platforms) return []

		return settings.social.platforms.filter(
			(platform) =>
				platform.enabled &&
				platform.url &&
				platform.url.trim() !== "" &&
				platform.showInHome
		)
	}

	const fadeInUp = {
		initial: { opacity: 0, y: 60 },
		animate: { opacity: 1, y: 0 },
		transition: { duration: settings.home?.animations?.fadeInDuration || 0.6 },
	}

	const staggerContainer = {
		animate: {
			transition: {
				staggerChildren: settings.home?.animations?.staggerDelay || 0.1,
			},
		},
	}

	const socialLinks = getSocialLinks()

	const getCopyDataConfig = () => {
		const defaults = {
			enabled: true,
			format: "markdown",
			label: "Copy All Data",
			copiedLabel: "Copied All Data",
			tooltip: "Copy this portfolio as text an AI can read",
			successDurationMs: 2200,
		}

		return {
			...defaults,
			...(settings.home?.copyData || {}),
		}
	}

	const copyDataConfig = getCopyDataConfig()

	/**
	 * The whole portfolio as prose, in the same two formats Projects and Resume
	 * already offer. This used to hand over JSON.stringify(settings), which made
	 * whoever pasted it (usually a language model) guess which keys were
	 * content and which were theming. Headings and labelled fields carry the
	 * same facts without that guesswork.
	 */
	const buildPortfolioDigest = (format) => {
		const md = format !== "plain"
		const lines = []
		const heading = (level, text) =>
			lines.push(md ? `${"#".repeat(level)} ${text}` : text.toUpperCase())
		const field = (label, value) => {
			if (value) lines.push(md ? `**${label}**: ${value}` : `${label}: ${value}`)
		}
		const bullet = (text) => lines.push(md ? `- ${text}` : `  * ${text}`)
		const gap = () => lines.push("")
		const section = (title, entries, render) => {
			if (!Array.isArray(entries) || entries.length === 0) return
			heading(2, title)
			gap()
			entries.forEach((entry) => {
				render(entry)
				gap()
			})
		}

		const about = settings.about || {}
		const resume = settings.resume || {}
		const site = getSiteUrl(settings)
		const username = getGitHubUsername(settings)

		heading(1, getOwnerName(settings) || "Portfolio")
		gap()
		if (about.title) {
			lines.push(about.title)
			gap()
		}
		field("Location", settings.home?.location)
		field("Website", site)
		if (username) field("GitHub", `https://github.com/${username}`)
		gap()

		const paragraphs = Array.isArray(about.paragraphs)
			? about.paragraphs
			: [about.paragraphs].filter(Boolean)
		if (paragraphs.length) {
			heading(2, "About")
			gap()
			paragraphs.forEach((paragraph) => {
				lines.push(paragraph)
				gap()
			})
		}

		const skillGroups = resume.skills || about.skills
		if (Array.isArray(skillGroups) && skillGroups.length) {
			heading(2, "Skills")
			gap()
			skillGroups.forEach((group) => {
				const items = (group.items || [])
					.map((item) => (typeof item === "string" ? item : item?.name))
					.filter(Boolean)
				if (items.length) field(group.category, items.join(", "))
			})
			gap()
		}

		section("Work Experience", resume.experiences, (exp) => {
			heading(3, [exp.title, exp.company].filter(Boolean).join(" — "))
			field("Period", exp.period)
			field("Location", exp.location)
			if (exp.description) lines.push(exp.description)
		})

		section("Education", resume.education, (edu) => {
			heading(3, [edu.degree, edu.field].filter(Boolean).join(", "))
			field("Institution", edu.school)
			field("Period", edu.period)
			field("GPA", edu.gpa)
			;(edu.achievements || []).forEach(bullet)
		})

		section("Projects", resume.personalProjects, (project) => {
			heading(3, project.name)
			if (project.description) lines.push(project.description)
			field("Tech", (project.technologies || []).join(", "))
			field("Source", project.githubUrl)
			field("Live", project.liveUrl)
		})

		section("Awards & Honours", resume.awards, (award) => {
			heading(3, award.name)
			field("Organisation", award.organization)
			field("Date", award.date)
			field("Prize", award.rewardAmount?.displayText)
			if (award.description) lines.push(award.description)
		})

		section("Certifications", resume.certifications, (cert) => {
			heading(3, cert.name)
			field("Issuer", cert.issuer)
			field("Issued", cert.issueDate)
			field("Credential ID", cert.credentialId)
			field("Verify", cert.verificationUrl)
		})

		section("Publications", resume.publications, (pub) => {
			heading(3, pub.title)
			field("Type", pub.type)
			field("Publisher", pub.publisher)
			field("Date", pub.date)
			field("URL", pub.url)
			if (pub.description) lines.push(pub.description)
		})

		if (Array.isArray(resume.languages) && resume.languages.length) {
			heading(2, "Languages")
			gap()
			resume.languages.forEach((language) => {
				bullet(
					[language.name, language.proficiency || language.level]
						.filter(Boolean)
						.join(" — ")
				)
			})
			gap()
		}

		section("Volunteer Experience", resume.volunteerExperience, (vol) => {
			heading(3, [vol.role, vol.organization].filter(Boolean).join(" — "))
			field("Period", vol.period)
			if (vol.description) lines.push(vol.description)
		})

		if (site) {
			heading(2, "Machine-Readable Sources")
			gap()
			bullet(`${site}/llms.txt`)
			bullet(`${site}/api/portfolio.json`)
			bullet(`${site}/api/projects.json`)
			gap()
		}

		return lines
			.join("\n")
			.replace(/\n{3,}/g, "\n\n")
			.trim()
	}

	const copyAllDataToClipboard = async () => {
		const text = buildPortfolioDigest(copyDataConfig.format)
		const holdFor = copyDataConfig.successDurationMs
		try {
			await navigator.clipboard.writeText(text)
			setCopiedAllData(true)
			setTimeout(() => setCopiedAllData(false), holdFor)
		} catch {
			try {
				const el = document.createElement("textarea")
				el.value = text
				document.body.appendChild(el)
				el.select()
				document.execCommand("copy")
				document.body.removeChild(el)
				setCopiedAllData(true)
				setTimeout(() => setCopiedAllData(false), holdFor)
			} catch (error) {
				console.warn("Could not copy portfolio data:", error)
			}
		}
	}

	const typewriterStrings = settings.home?.typewriterStrings || []
	const typewriterSettings = settings.home?.animations?.typewriterSettings || {}

	return (
		<motion.div
			className="relative min-h-screen flex items-center justify-center overflow-hidden"
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			exit={{ opacity: 0 }}
			transition={{ duration: 0.5 }}
		>
			{/* Animated Background */}
			<div className="absolute inset-0">
				<AnimatedBackground config={settings.home?.background} />
			</div>

			<motion.div
				className="relative z-10 text-center px-4 pt-20 pb-16 max-w-6xl mx-auto"
				variants={staggerContainer}
				initial="initial"
				animate="animate"
			>
				{/* Profile Image */}
				<motion.div className="mb-8 relative" variants={fadeInUp}>
					<div
						className="w-32 h-32 md:w-40 md:h-40 mx-auto rounded-full overflow-hidden border-4 shadow-2xl hover:scale-105 transition-transform duration-300"
						style={{
							borderColor: parseColor(
								settings.home?.profileImage?.borderColor ||
									"rgba(168, 85, 247, 0.3)"
							),
							boxShadow: `0 25px 50px -12px ${parseColor(
								settings.home?.profileImage?.shadowColor ||
									"rgba(168, 85, 247, 0.2)"
							)}`,
						}}
					>
						<img
							src={getProfileImageUrl()}
							alt={
								settings.home?.profileImage?.altText ||
								settings.display?.officialName ||
								"Profile"
							}
							className="w-full h-full object-cover hover:scale-110 transition-transform duration-500"
						/>
					</div>
					{/* Subtle pulse ring effect */}
					<div className="absolute inset-0 w-32 h-32 md:w-40 md:h-40 mx-auto rounded-full border-2 border-purple-400/20 animate-pulse"></div>
				</motion.div>

				{/* Greeting */}
				<motion.div className="mb-6" variants={fadeInUp}>
					<span className="text-xl md:text-2xl text-gray-300 font-light">
						{settings.home?.greeting || "Hi There! 👋🏻 I'm"}
					</span>
				</motion.div>

				{/* Name with Gradient */}
				<motion.h1
					className="text-4xl md:text-6xl lg:text-7xl font-bold mb-6 gradient-text"
					variants={fadeInUp}
					style={{
						backgroundImage:
							settings.home?.nameGradient ||
							"linear-gradient(to right, #c770f0, #ec4899, #ef4444)",
						backgroundSize: "100%",
						backgroundRepeat: "no-repeat",
					}}
				>
					{settings.home?.name || settings.display?.officialName || "Your Name"}
				</motion.h1>

				{/* Typewriter Effect. The box keeps its height from the first paint, and
				    the first string is shown whole, so there is never a lone letter and a
				    gap. Reduced motion gets that first string and nothing else. */}
				<motion.div
					className="text-2xl md:text-3xl lg:text-4xl text-purple-400 font-semibold mb-8 min-h-[1.6em]"
					variants={fadeInUp}
				>
					{typewriterStrings.length > 0 &&
						(reduceMotion ? (
							<span>{typewriterStrings[0]}</span>
						) : (
							<Typewriter
								options={{
									loop: typewriterSettings.loop ?? true,
									delay: typewriterSettings.delay || 100,
								}}
								onInit={(typewriter) => {
									const deleteSpeed = typewriterSettings.deleteSpeed || 50
									typewriterStrings.forEach((text, i) => {
										if (i === 0) typewriter.pasteString(text, null)
										else typewriter.typeString(text)
										typewriter.pauseFor(2000).deleteAll(deleteSpeed)
									})
									typewriter.start()
								}}
							/>
						))}
				</motion.div>

				{/* Description */}
				<motion.p
					className="text-lg md:text-xl text-gray-300 max-w-3xl mx-auto mb-8 leading-relaxed"
					variants={fadeInUp}
				>
					{settings.home?.description || "Welcome to my portfolio!"}
				</motion.p>

				{/* Location */}
				{settings.home?.location?.show && (
					<motion.div
						className="flex items-center justify-center text-gray-400 mb-12"
						variants={fadeInUp}
					>
						<span className="text-lg">
							{settings.home.location.text ||
								`${settings.home.location.icon || "📍"} ${
									settings.home.location.city || ""
								}, ${settings.home.location.country || ""}`}
						</span>
					</motion.div>
				)}

				{/* Call to Action Buttons */}
				<motion.div
					className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-12 relative z-20"
					variants={fadeInUp}
				>
					{settings.home?.buttons?.map((button, index) => {
						const ButtonIcon = getButtonIcon(button.icon)
						const isHovered = hoveredButton === index
						if (button.type === "primary") {
							return (
								<Link key={index} to={button.link}>
									<motion.div
										className="group relative inline-flex items-center px-8 py-3 font-semibold rounded-full transition-all duration-300 shadow-lg cursor-pointer"
										style={getButtonStyles(button, false)}
										whileHover={{ scale: 1.05 }}
										whileTap={{ scale: 0.95 }}
									>
										{button.text}
										{ButtonIcon && (
											<ButtonIcon className="ml-2 w-4 h-4 group-hover:translate-y-1 transition-transform" />
										)}
									</motion.div>
								</Link>
							)
						} else if (button.type === "outline") {
							return (
								<Link key={index} to={button.link}>
									<motion.div
										className="group relative inline-flex items-center px-8 py-3 border-2 font-semibold rounded-full transition-all duration-300 cursor-pointer hover:bg-opacity-100"
										style={getButtonStyles(button, isHovered)}
										onMouseEnter={() => setHoveredButton(index)}
										onMouseLeave={() => setHoveredButton(null)}
										whileHover={{ scale: 1.05 }}
										whileTap={{ scale: 0.95 }}
									>
										{button.text}
										{ButtonIcon && (
											<ButtonIcon className="ml-2 w-4 h-4 group-hover:translate-y-1 transition-transform" />
										)}
									</motion.div>
								</Link>
							)
						}
						return null
					})}
					{copyDataConfig.enabled && (
					<motion.button
						type="button"
						onClick={copyAllDataToClipboard}
						className={`group relative inline-flex items-center px-8 py-3 border-2 font-semibold rounded-full transition-all duration-300 cursor-pointer ${
							copiedAllData
								? "text-green-300 border-green-500/60 bg-green-500/10"
								: "text-cyan-300 border-cyan-400/50 hover:border-cyan-300 hover:bg-cyan-500/10"
						}`}
						whileHover={{ scale: 1.05 }}
						whileTap={{ scale: 0.95 }}
						title={copyDataConfig.tooltip}
					>
						{copiedAllData ? (
							<CheckCircleIcon className="mr-2 w-4 h-4" />
						) : (
							<DocumentDuplicateIcon className="mr-2 w-4 h-4" />
						)}
						{copiedAllData ? copyDataConfig.copiedLabel : copyDataConfig.label}
					</motion.button>
					)}
				</motion.div>

				{/* Social Links */}
				<motion.div
					className="flex justify-center space-x-6"
					variants={fadeInUp}
				>
					{socialLinks.map((social, index) => {
						const IconComponent = getIconComponent(social.icon)
						return IconComponent ? (
							<motion.a
								key={index}
								href={social.url}
								target="_blank"
								rel="noopener noreferrer"
								className="transition-all duration-300 hover:scale-110"
								style={getSocialLinkStyles(social, false)}
								onMouseEnter={(e) =>
									Object.assign(
										e.currentTarget.style,
										getSocialLinkStyles(social, true)
									)
								}
								onMouseLeave={(e) =>
									Object.assign(
										e.currentTarget.style,
										getSocialLinkStyles(social, false)
									)
								}
								whileHover={{
									scale: 1.2,
									y: -5,
									rotate: [0, -10, 10, 0],
								}}
								whileTap={{ scale: 0.9 }}
								aria-label={social.label}
							>
								<IconComponent className="w-6 h-6" />
							</motion.a>
						) : null
					})}
				</motion.div>
			</motion.div>

			{/* Scroll Indicator */}
			{settings.home?.showScrollIndicator !== false && (
				<motion.div
					className="absolute bottom-8 left-1/2 transform -translate-x-1/2 z-20"
					initial={{ opacity: 0, y: 20 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ delay: 1, duration: 0.6 }}
				>
					<motion.div
						animate={{ y: [0, 10, 0] }}
						transition={{ duration: 2, repeat: Infinity }}
						className="text-gray-400 hover:text-purple-400 transition-colors cursor-pointer"
					>
						<ArrowDownIcon className="w-6 h-6" />
					</motion.div>
				</motion.div>
			)}
		</motion.div>
	)
}

export default Home
