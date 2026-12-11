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

/**
 * Picks the themed cover image for a project, or "" when there is none (the
 * caller then draws one from the project's accent colour).
 *
 * GitHub OpenGraph images are skipped on purpose: they are white and clash
 * with the dark theme, so a stale override pointing at one must not win.
 *
 * Order: a cover on the project itself, then settings.projects.socialPreview
 * covers (keyed by repo name), then the older override and image fields.
 * Covers are SVG, which is fine on the page but unreadable to social
 * crawlers, so nothing in here should feed og:image.
 */

const OPENGRAPH_HOST = /opengraph\.githubassets\.com/i

const normalizeKey = (value) =>
	String(value || "")
		.toLowerCase()
		.replace(/[^a-z0-9]/g, "")

const usable = (value) =>
	typeof value === "string" && value.trim() && !OPENGRAPH_HOST.test(value)
		? value.trim()
		: ""

const lookup = (map, keys) => {
	if (!map || typeof map !== "object") return ""
	const wanted = new Set(keys.map(normalizeKey).filter(Boolean))
	for (const [key, value] of Object.entries(map)) {
		if (wanted.has(normalizeKey(key.split("/").pop()))) {
			const url = usable(value)
			if (url) return url
		}
	}
	return ""
}

export function resolveProjectCover(project, config = {}) {
	if (!project) return ""
	const keys = [
		project.name,
		project.full_name && project.full_name.split("/").pop(),
		project.slug,
	]

	return (
		usable(project.cover) ||
		usable(project.media?.cover) ||
		lookup(config?.covers, keys) ||
		lookup(config?.overrides, keys) ||
		usable(project.socialImage) ||
		usable(project.imageUrl) ||
		usable(project.image) ||
		""
	)
}

/** Stable 0..1 value from a name, so generated covers differ but never shuffle. */
export function nameHash(name) {
	let h = 0
	const text = String(name || "")
	for (let i = 0; i < text.length; i += 1) {
		h = (h * 31 + text.charCodeAt(i)) >>> 0
	}
	return (h % 1000) / 1000
}

/** The six accents the owner's cover SVGs use, so generated covers sit beside them. */
const COVER_ACCENTS = ["#22d3ee", "#60a5fa", "#f472b6", "#34d399", "#c084fc", "#fb923c"]

export const coverAccentFor = (name) =>
	COVER_ACCENTS[Math.floor(nameHash(name) * COVER_ACCENTS.length)]
