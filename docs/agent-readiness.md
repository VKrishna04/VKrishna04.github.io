# Agent readiness backlog

Source: Cloudflare dashboard, Agent Readiness, Diagnostics for vkrishna04.me (noted 2026-12-11).

Check with:

```
curl -X POST https://isitagentready.com/api/scan -H "Content-Type: application/json" -d '{"url":"https://vkrishna04.me"}'
```

Rule: publish a discovery file only when the thing it describes exists. A file that
advertises a login, agent or payment API this site does not have would send agents
to something that fails.

## Live and passing the scan

| Item | Where |
| --- | --- |
| Content Signals | `robots.txt`, written by `scripts/generate-sitemap.js`. All three are `yes`, taken from `seo.crawling` in `public/settings.json`. |
| API Catalog | `/.well-known/api-catalog`, written by `scripts/generate-ai-data.js` |
| Link headers | `public/_headers` |
| Agent Skills index | `/.well-known/agent-skills/index.json` |
| WebMCP | `src/webmcp.js` |

## To build, one commit each

| Order | Item | Notes |
| --- | --- | --- |
| 1 | Markdown negotiation | Markdown copies generated at build, a small Worker serves them when `Accept` names `text/markdown`. The Cloudflare toggle needs a Pro plan. |
| 2 | `service-desc` in the API Catalog | The scan passes without it, the spec asks for it. OpenAPI file for the four JSON endpoints. |
| 3 | MCP server and server card | Read-only `/mcp` over the same JSON. Serve the card from the Worker so template forks do not advertise it. |
| 4 | DNS-AID record | Only after `/mcp` is live. The zone already has DNSSEC active. |
| 5 | Project subdomains | Content Signals and `llms.txt` in each project repo. |

## Not published: nothing real to describe

| Item | What would have to exist first |
| --- | --- |
| OAuth / OIDC discovery | An authorization server and an API that needs it |
| OAuth Protected Resource | A protected API. Everything here is public. |
| Auth.md | Agent registration. There are no accounts. |
| A2A Agent Card | A running A2A agent |
| Web Bot Auth | This site sending bot requests of its own |
| ACP, AP2, MPP, UCP, x402 | Something for sale |

## Related, outside the scan

- Bot Fight Mode is on for the zone and may challenge AI agents. It is a security
  setting, so it stays unless the owner changes it.
