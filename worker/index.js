// Serves the markdown copy of a page to clients that send
// Accept: text/markdown. Everyone else gets the static site unchanged.
// Which paths reach this at all is run_worker_first in wrangler*.toml.
export default {
	async fetch(request, env) {
		const accept = request.headers.get("Accept") || ""
		if (accept.includes("text/markdown")) {
			const url = new URL(request.url)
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
