// The static site plus what only a server can do: markdown for clients that
// send Accept: text/markdown, a read-only MCP server at /mcp, the files that
// advertise it, and plain answers for the agent protocols this site does not
// have. Which paths reach this at all is run_worker_first in wrangler*.toml.
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server"
import * as z from "zod/v4"
import { ATTRIBUTION } from "../src/utils/attribution.js"
import { asText, TOOLS } from "../src/webmcp.js"

const SERVER = { name: "portfolio-data", version: "1.0.0" }
const DESCRIPTION = `Read-only portfolio data. ${ATTRIBUTION.credit} - ${ATTRIBUTION.repository}`
const CARD_PATH = "/.well-known/mcp/server-card.json"

// Paths agents probe for things this site does not have. Without these they get
// an HTML 404, which does not say why.
const NO_LOGIN = "This site has no login, accounts or authorization server."
const NO_A2A = "This site runs no A2A agent. It has a read-only MCP server at /mcp."
const NO_PAYMENTS = "This site sells nothing and takes no payments."
const NOT_SUPPORTED = {
	"/.well-known/openid-configuration": NO_LOGIN,
	"/.well-known/oauth-authorization-server": NO_LOGIN,
	"/.well-known/agent-card.json": NO_A2A,
	"/.well-known/agent.json": NO_A2A,
	"/.well-known/poppy.json": "This site has no personal agent.",
	"/.well-known/ucp": NO_PAYMENTS,
	"/.well-known/acp.json": NO_PAYMENTS,
}

// Old addresses. Here and not in a _redirects file, which is not applied to
// paths the Worker handles.
const MOVED = { "/projects/cflair-counter": "/projects/viewflare" }

export default {
	async fetch(request, env) {
		const url = new URL(request.url)
		const path = url.pathname.replace(/\/$/, "")

		if (Object.hasOwn(MOVED, path)) {
			return Response.redirect(`${url.origin}${MOVED[path]}`, 301)
		}
		if (url.pathname === "/mcp") return mcp(env, url).fetch(request)
		if (url.pathname === CARD_PATH) return publicJson(serverCard(url.origin))
		if (url.pathname === "/.well-known/ai-catalog.json") {
			return publicJson(aiCatalog(url))
		}
		if (url.pathname === "/auth.md") return authMd(url.origin)
		if (url.pathname === "/openapi.json") {
			return Response.redirect(`${url.origin}/api/openapi.json`, 302)
		}
		// RFC 9728, with no authorization_servers because there are none.
		if (url.pathname === "/.well-known/oauth-protected-resource") {
			return publicJson({
				resource: url.origin,
				resource_name: "Public portfolio data, no token needed",
				resource_documentation: `${url.origin}/auth.md`,
			})
		}
		// Web Bot Auth: the site sends no bot requests, so it has no signing keys.
		if (url.pathname === "/.well-known/http-message-signatures-directory") {
			return publicJson(
				{ keys: [] },
				{
					"Content-Type": "application/http-message-signatures-directory+json",
				}
			)
		}
		if (Object.hasOwn(NOT_SUPPORTED, url.pathname)) {
			return notSupported(url.origin, NOT_SUPPORTED[url.pathname])
		}
		if (url.pathname.startsWith("/.well-known/")) {
			const file = await env.ASSETS.fetch(request)
			// A missing file comes back as the site's 404 page.
			const type = file.headers.get("Content-Type") || ""
			if (!type.includes("text/html")) return file
			return notSupported(url.origin, "Nothing is published at this path.")
		}

		const accept = request.headers.get("Accept") || ""
		if (accept.includes("text/markdown")) {
			const page = url.pathname.replace(/\/$/, "") || "/index"
			const md = await env.ASSETS.fetch(new URL(`/md${page}.md`, url), {
				method: request.method,
			})
			// A missing file comes back as the site's 404 page.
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
			// Every argument is an optional string, sometimes from a fixed set.
			const args = Object.entries(inputSchema?.properties || {}).map(
				([key, p]) => [key, (p.enum ? z.enum(p.enum) : z.string()).optional()]
			)
			server.registerTool(
				name,
				{
					description,
					inputSchema: z.object(Object.fromEntries(args)),
					annotations: { readOnlyHint: true },
				},
				async (input) => {
					const response = await env.ASSETS.fetch(new URL(`/api/${file}`, url))
					const data = await response.json()
					const result = select ? select(data, input) : data
					return { content: [{ type: "text", text: asText(result) }] }
				}
			)
		}
		return server
	})
}

function publicJson(body, headers = {}, status = 200) {
	return Response.json(body, {
		status,
		headers: { "Access-Control-Allow-Origin": "*", ...headers },
	})
}

function notSupported(origin, reason) {
	const body = { supported: false, reason, see: `${origin}/auth.md` }
	return publicJson(body, {}, 404)
}

function authMd(origin) {
	const text = `# auth.md

None. Everything on this site is public and read-only. There are no accounts,
API keys, tokens or OAuth, and there is nothing to register for.

- MCP server (streamable HTTP, no token): ${origin}/mcp
- JSON files: ${origin}/api/openapi.json

## Not offered

- OAuth or OpenID Connect: ${NO_LOGIN}
- Payments (x402, MPP, UCP, ACP, AP2): ${NO_PAYMENTS}
- A2A: ${NO_A2A}
- Web Bot Auth: the site sends no signed bot requests, so its key list is empty.

---
${ATTRIBUTION.credit} - ${ATTRIBUTION.repository}
`
	return new Response(text, {
		headers: {
			"Content-Type": "text/markdown; charset=utf-8",
			"Access-Control-Allow-Origin": "*",
		},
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
