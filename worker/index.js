// The static site plus what only a server can do: markdown for clients that
// send Accept: text/markdown, a read-only MCP server at /mcp, and the two
// files that advertise it. Which paths reach this at all is run_worker_first
// in wrangler*.toml.
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server"
import * as z from "zod/v4"
import { ATTRIBUTION } from "../src/utils/attribution.js"
import { TOOLS } from "../src/webmcp.js"

const SERVER = { name: "portfolio-data", version: "1.0.0" }
const DESCRIPTION = `Read-only portfolio data. ${ATTRIBUTION.credit} - ${ATTRIBUTION.repository}`
const CARD_PATH = "/.well-known/mcp/server-card.json"

export default {
	async fetch(request, env) {
		const url = new URL(request.url)

		if (url.pathname === "/mcp") return mcp(env, url).fetch(request)
		if (url.pathname === CARD_PATH) return publicJson(serverCard(url.origin))
		if (url.pathname === "/.well-known/ai-catalog.json") {
			return publicJson(aiCatalog(url))
		}

		const accept = request.headers.get("Accept") || ""
		if (accept.includes("text/markdown")) {
			const page = url.pathname.replace(/\/$/, "") || "/index"
			const md = await env.ASSETS.fetch(new URL(`/md${page}.md`, url), {
				method: request.method,
			})
			// A missing file comes back as the app's index.html with a 200.
			if (md.ok && !md.headers.get("Content-Type")?.includes("text/html")) {
				return respond(md, "text/markdown; charset=utf-8")
			}
		}
		return respond(await env.ASSETS.fetch(request))
	},
}

function respond(source, contentType) {
	const response = new Response(source.body, source)
	if (contentType) response.headers.set("Content-Type", contentType)
	response.headers.append("Vary", "Accept")
	return response
}

// The same tools WebMCP offers in the browser, read from the same JSON files.
function mcp(env, url) {
	return createMcpHandler(() => {
		const server = new McpServer(SERVER, { instructions: DESCRIPTION })
		for (const { name, description, file, select, inputSchema } of TOOLS) {
			server.registerTool(
				name,
				{
					description,
					inputSchema: z.object(
						inputSchema ? { query: z.string().optional() } : {}
					),
					annotations: { readOnlyHint: true },
				},
				async (input) => {
					const response = await env.ASSETS.fetch(new URL(`/api/${file}`, url))
					const data = await response.json()
					const result = select ? select(data, input) : data
					return { content: [{ type: "text", text: JSON.stringify(result) }] }
				}
			)
		}
		return server
	})
}

function publicJson(body) {
	return Response.json(body, {
		headers: { "Access-Control-Allow-Origin": "*" },
	})
}

function serverCard(origin) {
	return {
		serverInfo: SERVER,
		description: DESCRIPTION,
		transport: { type: "streamable-http", endpoint: `${origin}/mcp` },
		capabilities: { tools: {} },
	}
}

// Agentic Resource Discovery: https://agenticresourcediscovery.org/
function aiCatalog({ origin, hostname }) {
	return {
		specVersion: "1.0",
		host: { displayName: hostname, identifier: origin },
		entries: [
			{
				identifier: `urn:air:${hostname}:server:${SERVER.name}`,
				displayName: "Portfolio MCP server",
				type: "application/mcp-server-card+json",
				url: `${origin}${CARD_PATH}`,
				representativeQueries: [
					"what projects has this developer built",
					"what skills and experience does this developer have",
					"how can I contact this developer",
				],
			},
			{
				identifier: `urn:air:${hostname}:api:${SERVER.name}`,
				displayName: "Portfolio JSON files",
				type: "application/openapi+json",
				url: `${origin}/api/openapi.json`,
				representativeQueries: [
					"download the project list as JSON",
					"read this portfolio without scraping the page",
				],
			},
		],
	}
}
