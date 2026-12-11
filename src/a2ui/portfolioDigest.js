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

import {
	getGitHubUsername,
	getOwnerName,
	getSiteUrl,
} from "../utils/identity"

/**
 * The whole portfolio as prose, in the same two formats Projects and Resume
 * already offer. This used to hand over JSON.stringify(settings), which made
 * whoever pasted it (usually a language model) guess which keys were
 * content and which were theming. Headings and labelled fields carry the
 * same facts without that guesswork.
 */
export const buildPortfolioDigest = (settings, format) => {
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
