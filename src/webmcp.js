// WebMCP: lets an in-browser agent query the portfolio without scraping the
// page. Does nothing in browsers that lack the API.

// worker/index.js serves the same tools over MCP.
export const TOOLS = [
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
];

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
				return { content: [{ type: "text", text: JSON.stringify(result) }] };
			},
		});
		// Older builds return nothing, newer ones a promise.
		registration?.catch?.((error) => console.warn("WebMCP:", error.message));
	}
}
