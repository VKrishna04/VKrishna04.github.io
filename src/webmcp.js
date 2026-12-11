// WebMCP: lets an in-browser agent query the portfolio without scraping the
// page. Does nothing in browsers that lack the API.

// worker/index.js serves the same tools over MCP.
export const TOOLS = [
	{
		name: "get_everything",
		description:
			'Everything on this portfolio in one call: profile, skills, experience, education, certifications, awards, publications, projects and contact links. Returns a formatted markdown document, or structured data with format "json".',
		file: "portfolio.json",
		inputSchema: {
			type: "object",
			properties: { format: { type: "string", enum: ["markdown", "json"] } },
		},
		select: ({ markdown, ...data }, { format } = {}) =>
			format === "json" ? data : markdown,
	},
	{
		name: "get_profile",
		description:
			"Bio, skills, experience and education of the person this portfolio belongs to.",
		file: "about.json",
	},
	{
		name: "list_projects",
		description:
			"Projects with descriptions, technologies and links. Pass query to filter by name, description or technology.",
		file: "projects.json",
		inputSchema: {
			type: "object",
			properties: { query: { type: "string" } },
		},
		select: (data, { query } = {}) => {
			const needle = (query || "").toLowerCase();
			return data.projects.filter((p) =>
				JSON.stringify([p.name, p.description, p.technologies])
					.toLowerCase()
					.includes(needle)
			);
		},
	},
	{
		name: "get_contact",
		description: "Profile and contact links.",
		file: "contact.json",
	},
	{
		name: "get_page_ui",
		description:
			"The layout of a page on this site as A2UI messages (createSurface, updateComponents, updateDataModel). Pass page to get one page, for example home; leave it out for all of them.",
		file: "a2ui.json",
		inputSchema: {
			type: "object",
			properties: { page: { type: "string", enum: ["home"] } },
		},
		select: (data, { page } = {}) => (page ? data.pages[page] : data),
	},
];

export const asText = (result) =>
	typeof result === "string" ? result : JSON.stringify(result);

export function registerWebMcpTools() {
	const modelContext = document.modelContext || navigator.modelContext;
	if (!modelContext?.registerTool) return;

	for (const { file, select, inputSchema, ...tool } of TOOLS) {
		const registration = modelContext.registerTool({
			...tool,
			inputSchema: inputSchema || { type: "object", properties: {} },
			annotations: { readOnlyHint: true },
			async execute(input) {
				const response = await fetch(`/api/${file}`);
				if (!response.ok) throw new Error(`/api/${file}: ${response.status}`);
				const data = await response.json();
				const result = select ? select(data, input) : data;
				return { content: [{ type: "text", text: asText(result) }] };
			},
		});
		// Older builds return nothing, newer ones a promise.
		registration?.catch?.((error) => console.warn("WebMCP:", error.message));
	}
}
