# Agent readiness

Source: Cloudflare dashboard, Agent Readiness, Diagnostics for vkrishna04.me (noted 2026-12-11).

Check with:

```
curl -X POST https://isitagentready.com/api/scan -H "Content-Type: application/json" -d '{"url":"https://vkrishna04.me"}'
```

Rule: never advertise something that does not exist. Where agents probe for a
login, agent or payment API this site does not have, it answers that it has none.

## Live

| Item | Where |
| --- | --- |
| Content Signals | `robots.txt`, written by `scripts/generate-sitemap.js`. All three are `yes`, taken from `seo.crawling` in `public/settings.json`. |
| API Catalog | `/.well-known/api-catalog`, written by `scripts/generate-ai-data.js`, with `service-desc` pointing at `/api/openapi.json` |
| Link headers | `public/_headers` |
| Agent Skills index | `/.well-known/agent-skills/index.json` |
| WebMCP | `src/webmcp.js` |
| Markdown negotiation | Copies generated at build, served by `worker/index.js` when `Accept` names `text/markdown` |
| MCP server | `/mcp` in `worker/index.js`, read-only, same tools as WebMCP. `get_everything` returns the whole portfolio as markdown, or as JSON with `format: "json"`. |
| MCP server card | `/.well-known/mcp/server-card.json`, served by the Worker so template forks do not advertise it |
| AI catalog (ARD) | `/.well-known/ai-catalog.json`, served by the Worker |
| DNS-AID | `SVCB` record at `_index._agents.vkrishna04.me`, set in the Cloudflare dashboard zone, not in this repo. DNSSEC validated. |

Connect a client to the MCP server:

```
claude mcp add --transport http portfolio https://vkrishna04.me/mcp
```

Right after the record was added the scan still reported DNS-AID missing. It asks
Cloudflare's 1.1.1.1, which was still returning a cached "no such record" answer
while Google's resolver already returned the signed record.

## Said not to exist

Served by `worker/index.js`. The scanner still counts the 404 answers as not
found, which is accurate: on 2026-12-11 the site scored level 5 (Agent-Native),
with OAuth discovery, A2A, Poppy and auth.md the only fails. auth.md is served
but fails because that check wants an agent registration flow, which does not
exist here.

| Item | Answer |
| --- | --- |
| `/auth.md` | 200, no accounts or tokens, and lists what is not offered |
| OAuth Protected Resource | 200 metadata with no authorization servers |
| Web Bot Auth | 200, empty key list |
| OAuth / OIDC discovery, A2A, Poppy, UCP, ACP, any other unknown `/.well-known/` path | 404 with `{"supported": false}` and a reason |
| x402, AP2 | No file of their own, named in `/auth.md` |

A 200 discovery document for OAuth or A2A would send clients to endpoints that
do not exist.

## Project subdomains

Content Signals and `llms.txt` (where the site had none) were pushed to 18
project repos on 2026-12-11.

- Gawah: not pushed, on the owner's instruction. Its commit is on
  `life/nice-nightingale-784649`, patch in `.git/agent-readiness-patches/`.
- `pensive.vkrishna04.me` serves a placeholder, and its `llms.txt` says so.
- `pilot.vkrishna04.me` and `audio.vkrishna04.me` were closed on 2026-12-11 at
  the owner's request (DNS records removed).

## Related, outside the scan

- Bot Fight Mode is on for the zone and may challenge AI agents and MCP clients.
  It is a security setting, so it stays unless the owner changes it.
- `/api/openapi.json` carries `_attribution` at its root because the build requires
  it on every file in `dist/api`. Strict OpenAPI linters may flag that field.
