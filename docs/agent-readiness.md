# Agent readiness

Source: Cloudflare dashboard, Agent Readiness, Diagnostics for vkrishna04.me (noted 2026-12-11).

Check with:

```
curl -X POST https://isitagentready.com/api/scan -H "Content-Type: application/json" -d '{"url":"https://vkrishna04.me"}'
```

Rule: publish a discovery file only when the thing it describes exists. A file that
advertises a login, agent or payment API this site does not have would send agents
to something that fails.

## Live

| Item | Where |
| --- | --- |
| Content Signals | `robots.txt`, written by `scripts/generate-sitemap.js`. All three are `yes`, taken from `seo.crawling` in `public/settings.json`. |
| API Catalog | `/.well-known/api-catalog`, written by `scripts/generate-ai-data.js`, with `service-desc` pointing at `/api/openapi.json` |
| Link headers | `public/_headers` |
| Agent Skills index | `/.well-known/agent-skills/index.json` |
| WebMCP | `src/webmcp.js` |
| Markdown negotiation | Copies generated at build, served by `worker/index.js` when `Accept` names `text/markdown` |
| MCP server | `/mcp` in `worker/index.js`, read-only, same tools as WebMCP |
| MCP server card | `/.well-known/mcp/server-card.json`, served by the Worker so template forks do not advertise it |
| AI catalog (ARD) | `/.well-known/ai-catalog.json`, served by the Worker |
| DNS-AID | `SVCB` record at `_index._agents.vkrishna04.me`, set in the Cloudflare dashboard zone, not in this repo. DNSSEC validated. |

The scan still reported DNS-AID missing right after the record was added, because
the resolver had cached the earlier "no such record" answer. Re-run it after an hour.

## Project subdomains

Content Signals and `llms.txt` (where the site had none) are committed for 19
project repos but **not pushed**. Patches are in `.git/agent-readiness-patches/`
of this checkout.

- Gawah: the commit is on `life/nice-nightingale-784649`, not `main`. Needs a
  decision before pushing.
- Chronos-Ledger, CogniGate, EquiLens: a push to `main` also publishes Docker images.
- `pensive.vkrishna04.me` serves a placeholder, and its `llms.txt` says so.
- `pilot.vkrishna04.me` returned 530 and `audio.vkrishna04.me` returned 404 at `/`.
  Neither was changed.

## Not published: nothing real to describe

| Item | What would have to exist first |
| --- | --- |
| OAuth / OIDC discovery | An authorization server and an API that needs it |
| OAuth Protected Resource | A protected API. Everything here is public. |
| Auth.md | Agent registration. There are no accounts. |
| A2A Agent Card | A running A2A agent |
| Web Bot Auth | This site sending bot requests of its own |
| ACP, AP2, MPP, UCP, x402 | Something for sale |
| Personal Agent Protocol | Not done. The scanner lists it as informational only. |

## Related, outside the scan

- Bot Fight Mode is on for the zone and may challenge AI agents and MCP clients.
  It is a security setting, so it stays unless the owner changes it.
- `/api/openapi.json` carries `_attribution` at its root because the build requires
  it on every file in `dist/api`. Strict OpenAPI linters may flag that field.
