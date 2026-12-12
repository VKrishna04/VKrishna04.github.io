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

import { useState, useEffect } from "react";
import useGitHubRepos from "./useGitHubRepos";
import { fetchSettings } from "../utils/settingsCache";

// Same spelling the generated project pages use for their slugs, so a card can
// be matched against an index entry without either side carrying the other's id.
const slugifyName = (name) =>
	String(name || "")
		.replace(/[_\s.]+/g, "-")
		.toLowerCase()
		.replace(/[^a-z0-9-]/g, "");

/**
 * Hook to merge static projects with GitHub repos
 * - If project exists in both, merge them taking higher numeric values
 * - Respects useGitHubDescription setting to choose description source
 * - Ensures stars, forks, watchers are displayed properly
 */
const useMergedProjects = () => {
	const {
		repos: githubRepos,
		loading: githubLoading,
		error: githubError,
	} = useGitHubRepos();
	const [mergedProjects, setMergedProjects] = useState([]);
	const [staticProjects, setStaticProjects] = useState([]);
	// Private repos that opted in via their manifest exist only in the
	// generated index; the public GitHub listing never returns them.
	const [privatePages, setPrivatePages] = useState([]);
	const [settings, setSettings] = useState({});
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState(null);

	// Fetch settings and static projects
	useEffect(() => {
		const fetchData = async () => {
			try {
				const data = await fetchSettings();
				setSettings(data);
				setStaticProjects(data.projects?.staticProjects || []);
			} catch (err) {
				console.error("Error fetching settings:", err);
				setError(err.message);
			}
		};

		fetchData();
	}, []);

	useEffect(() => {
		fetch("/data/projects/index.json")
			.then((res) => (res.ok ? res.json() : null))
			.then((data) => {
				const entries = (data?.projects || []).filter(
					(p) => p.visibility === "private"
				);
				if (entries.length) setPrivatePages(entries);
			})
			.catch(() => {
				/* private pages are a bonus, never a blocker */
			});
	}, []);

	// Merge projects when both GitHub and static are ready
	useEffect(() => {
		// Merge as soon as settings are available. githubRepos may still be
		// empty at this point — that is fine: the static projects from
		// settings.json render on their own, and a later GitHub response
		// re-runs this effect to enrich them. The page must never depend on
		// a network call to produce its first paint, or prerender captures
		// the spinner.

		const mergeProjects = () => {
			const merged = [];
			const processedGithubRepos = new Set();

			// Helper to match projects by name or URL
			const findMatchingGithubRepo = (staticProject) => {
				return githubRepos.find((repo) => {
					// Match by repository name
					if (repo.name.toLowerCase() === staticProject.name.toLowerCase()) {
						return true;
					}
					// Match by GitHub URL
					if (
						staticProject.githubUrl &&
						repo.html_url === staticProject.githubUrl
					) {
						return true;
					}
					return false;
				});
			};

			// Process static projects first
			staticProjects.forEach((staticProject) => {
				const matchingGithubRepo = findMatchingGithubRepo(staticProject);

				// Skip projects that shouldn't appear in Projects page (showInProjects: false)
				// Default to true if not specified to maintain backward compatibility.
				// The match is still recorded as processed: without that, the
				// GitHub-only pass below would add the hidden repo straight back.
				if (staticProject.showInProjects === false) {
					if (matchingGithubRepo) {
						processedGithubRepos.add(matchingGithubRepo.name);
					}
					return;
				}

				if (matchingGithubRepo) {
					// Merge: static + GitHub, taking higher numeric values
					processedGithubRepos.add(matchingGithubRepo.name);

					const useGithubDesc =
						settings.projects?.useGitHubDescription !== false; // Default to GitHub description

					const mergedProject = {
						...matchingGithubRepo, // Start with GitHub repo data
						// Override with static project fields
						id: staticProject.id || matchingGithubRepo.id,
						icon: staticProject.icon,
						category: staticProject.category,
						groups: staticProject.groups || [],
						featured: staticProject.featured,
						tier: staticProject.tier || "secondary",
						order:
							typeof staticProject.order === "number"
								? staticProject.order
								: 999,
						showInAbout: staticProject.showInAbout,
						showInProjects: staticProject.showInProjects !== false, // Default to true
						visibility: staticProject.visibility,
						status: staticProject.status,
						startDate: staticProject.startDate,
						endDate: staticProject.endDate,
						highlights: staticProject.highlights || [],
						imageUrl: staticProject.imageUrl,
						documentationUrl: staticProject.documentationUrl,
						// Use GitHub description or static based on setting
						description: useGithubDesc
							? matchingGithubRepo.description || staticProject.description
							: staticProject.description || matchingGithubRepo.description,
						// Take higher numeric values
						stargazers_count: Math.max(
							matchingGithubRepo.stargazers_count || 0,
							staticProject.stats?.stars || 0
						),
						forks_count: Math.max(
							matchingGithubRepo.forks_count || 0,
							staticProject.stats?.forks || 0
						),
						watchers_count: Math.max(
							matchingGithubRepo.watchers_count || 0,
							staticProject.stats?.watchers || 0
						),
						open_issues_count: Math.max(
							matchingGithubRepo.open_issues_count || 0,
							staticProject.stats?.issues || 0
						),
						// Merge URLs
						html_url: staticProject.githubUrl || matchingGithubRepo.html_url,
						homepage:
							staticProject.liveUrl ||
							staticProject.demoUrl ||
							matchingGithubRepo.homepage,
						liveUrl: staticProject.liveUrl || matchingGithubRepo.homepage,
						demoUrl: staticProject.demoUrl,
						// Use GitHub dates (more reliable) or fallback to static
						created_at:
							matchingGithubRepo.created_at || staticProject.startDate,
						updated_at:
							matchingGithubRepo.updated_at ||
							staticProject.endDate ||
							staticProject.startDate,
						// Merge technologies/topics
						technologies: staticProject.technologies || [],
						topics: matchingGithubRepo.topics || staticProject.tags || [],
						// Mark as merged
						isMerged: true,
						isStatic: false, // Prioritize GitHub rendering
						// Ensure stats URLs are present
						statsUrls: {
							starsUrl: `${
								staticProject.githubUrl || matchingGithubRepo.html_url
							}/stargazers`,
							forksUrl: `${
								staticProject.githubUrl || matchingGithubRepo.html_url
							}/forks`,
							watchersUrl: `${
								staticProject.githubUrl || matchingGithubRepo.html_url
							}/watchers`,
							issuesUrl: `${
								staticProject.githubUrl || matchingGithubRepo.html_url
							}/issues`,
						},
					};

					merged.push(mergedProject);
				} else {
					// Static-only project - ensure stats are properly formatted
					const githubUrl = staticProject.githubUrl || null;
					const hasGithubUrl = !!githubUrl;

					merged.push({
						id: staticProject.id,
						icon: staticProject.icon,
						name: staticProject.name,
						description: staticProject.description,
						html_url: githubUrl,
						homepage: staticProject.liveUrl || staticProject.demoUrl,
						liveUrl: staticProject.liveUrl,
						demoUrl: staticProject.demoUrl,
						topics: staticProject.tags || staticProject.technologies || [],
						language:
							staticProject.technologies?.[0] ||
							staticProject.category ||
							"Unknown",
						stargazers_count: staticProject.stats?.stars || 0,
						forks_count: staticProject.stats?.forks || 0,
						watchers_count: staticProject.stats?.watchers || 0,
						open_issues_count: staticProject.stats?.issues || 0,
						created_at: staticProject.startDate || new Date().toISOString(),
						updated_at:
							staticProject.endDate ||
							staticProject.startDate ||
							new Date().toISOString(),
						// Static project specific fields
						category: staticProject.category,
						groups: staticProject.groups || [],
						featured: staticProject.featured,
						tier: staticProject.tier || "secondary",
						order:
							typeof staticProject.order === "number"
								? staticProject.order
								: 999,
						showInAbout: staticProject.showInAbout,
						showInProjects: staticProject.showInProjects !== false, // Default to true
						visibility: staticProject.visibility,
						status: staticProject.status,
						startDate: staticProject.startDate,
						endDate: staticProject.endDate,
						documentationUrl: staticProject.documentationUrl,
						imageUrl: staticProject.imageUrl,
						highlights: staticProject.highlights || [],
						technologies: staticProject.technologies || [],
						isStatic: true,
						isMerged: false,
						// Add stats URLs only if GitHub URL exists
						statsUrls: hasGithubUrl
							? {
									starsUrl: `${githubUrl}/stargazers`,
									forksUrl: `${githubUrl}/forks`,
									watchersUrl: `${githubUrl}/watchers`,
									issuesUrl: `${githubUrl}/issues`,
							  }
							: null,
					});
				}
			});

			// Add GitHub-only projects
			githubRepos.forEach((repo) => {
				if (
					!processedGithubRepos.has(repo.name) &&
					repo.showInProjects !== false
				) {
					merged.push({
						...repo,
						isStatic: false,
						isMerged: false,
						tier: repo.tier || "secondary",
						order: typeof repo.order === "number" ? repo.order : 999,
					});
				}
			});

			// Add private repos that opted in through their manifest. Their
			// card is built from the generated index entry alone: no repo
			// URL, no GitHub stats.
			privatePages.forEach((p) => {
				// Match on the slug as well as the name. A settings entry named
				// after the repo ("PulseWard-HMS") and a manifest naming the
				// product ("PulseWard") are the same project, and matching on
				// the name alone put both on the page.
				const existing = merged.find(
					(m) =>
						(m.name || "").toLowerCase() === p.name.toLowerCase() ||
						slugifyName(m.name) === p.slug
				);
				if (existing) {
					// The manifest owns how the project presents itself; the
					// settings entry owns where it sits on the page. Keep the
					// curation, take the wording.
					existing.name = p.name;
					existing.description = p.summary || p.tagline || existing.description;
					existing.slug = p.slug;
					if (p.technologies?.length) {
						existing.technologies = p.technologies;
						existing.language = p.technologies[0];
					}
					if (!existing.homepage && p.live) existing.homepage = p.live;
					return;
				}
				merged.push({
					id: `private-${p.slug}`,
					slug: p.slug,
					name: p.name,
					description: p.summary || p.tagline || "",
					html_url: null,
					homepage: p.live || null,
					topics: (p.technologies || []).slice(0, 6),
					language: p.technologies?.[0] || p.category || "Private",
					stargazers_count: 0,
					forks_count: 0,
					watchers_count: 0,
					open_issues_count: 0,
					created_at: null,
					updated_at: null,
					category: p.category,
					featured: !!p.featured,
					tier: p.tier || "secondary",
					order: typeof p.order === "number" ? p.order : 999,
					status: p.status,
					technologies: p.technologies || [],
					visibility: "private",
					isStatic: true,
					isMerged: false,
					statsUrls: null,
				});
			});

			setMergedProjects(merged);
			// Only set loading to false after merge is complete
			setLoading(false);
		};

		// Only merge if we have settings loaded
		if (Object.keys(settings).length > 0) {
			mergeProjects();
		}
	}, [githubRepos, staticProjects, privatePages, githubLoading, settings]);

	return {
		projects: mergedProjects,
		loading,
		error: error || githubError,
		settings,
	};
};

export default useMergedProjects;
