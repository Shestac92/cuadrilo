# AI assistants

A teacher connects Claude, ChatGPT or another assistant to their lessons. The assistant works through the platform's MCP server (`/mcp`), signed in as the teacher. Code: `server/src/mcp/`, `server/src/oauth/`.

## How to connect

1. The server must be reachable over https. On a server installed by the [guide](../deploy/INSTALL.md) it is. Locally, set `PUBLIC_URL` in `.env` to a tunnel address, run `npm run share` and point the tunnel at port **4173** (never at the dev server: it serves `data/lessons.db`).
2. Sign in as the teacher and open "Asistentes IA" (`/assistants`): it shows `https://<your-address>/mcp`, the connected assistants and "Desconectar".
3. Claude: Settings → Connectors → Add custom connector. ChatGPT: Connectors → your own MCP server. Paste the address.
4. On the first connection the consent page `/oauth/consent` opens: sign in as the teacher and confirm.
5. After a server restart or an address change, reconnect the connector.

Without `PUBLIC_URL` the address is `http://localhost:<PORT>`, which assistants cannot reach.

**Always connect through the sign-in (OAuth) first.** It needs nothing copied: the assistant registers itself (or is known by its description, CIMD) and the teacher only confirms, and its tokens are short and renew themselves. A personal access token (below) is only a fallback for an application that cannot do it.

### Fallback: a personal access token

Only if an application has no way to start the OAuth sign-in. The teacher makes a token instead: "Asistentes IA" → "Crear un token" → a name and a period (30, 90 or 365 days). The page shows the value of the header once; the application gets it as a header `Authorization: Bearer cuad_…` (in the Codex app: "Encabezados", key `Authorization`, value `Bearer cuad_…`; leave the bearer token variable empty).

- It is a connection like the others: listed under "Conexiones" with a "token" badge and its end date, ended with "Desconectar" at once, gone when the password changes or the user is deleted. Only the SHA-256 is stored, so a lost token cannot be shown again: make a new one.
- The same limits as OAuth: valid for `/mcp` and the `lessons` scope only, and only while its owner is still a teacher. Ten tokens per teacher.
- It lives until its end date and nobody can refresh it. Whoever has the token can change the teacher's lessons: treat it like a password and delete it when it is no longer used.
- `POST /api/oauth/tokens` (teacher, body `{ name, days }`) → 201 `{ token, expiresAt }`; code in `oauth/provider.ts` (`createPersonalToken`) and `oauth/router.ts`. No new table: it is a row of `oauth_grants` with the client id `personal-token`.

## OAuth

OAuth 2.1 per the MCP 2026-07-28 specification; the server is both authorization server and protected resource.

- **Metadata:** `/.well-known/oauth-protected-resource/mcp` (RFC 9728) and `/.well-known/oauth-authorization-server` (RFC 8414).
- **Endpoints:** `/oauth/authorize`, `/token`, `/register`, `/revoke` are `@modelcontextprotocol/sdk` handlers (validation, PKCE S256, rate limiting); decisions and storage are in `oauth/provider.ts`.
- **Clients:** CIMD (the `client_id` is an https URL of the client's description, for example ChatGPT's `https://chatgpt.com/oauth/client.json`, fetched through `publicFetch.ts`: no redirects, 5 s, 16 KB, cached an hour) or DCR (an unused registration is deleted after a day).
- **CIMD can be turned off:** `OAUTH_CIMD=0` in `.env` (read at start-up; `cuadrilo.service` takes it from there): the metadata stops saying `client_id_metadata_document_supported`, a client id that is a URL is not fetched, and assistants register themselves (DCR). For a server that cannot fetch the clients' documents: the symptom is `Invalid client_id` at `/oauth/authorize` for every assistant that uses CIMD; check with `curl -s -o /dev/null -w "%{http_code}\n" https://chatgpt.com/oauth/client.json` on the server.
- **Consent:** `/oauth/authorize` sends the browser to `/oauth/consent`. The teacher signs in and sees "«ChatGPT» quiere acceder a tus lecciones… · Permitir / Cancelar"; a student can only decline.
- **Tokens:** random, only their SHA-256 is stored (a personal access token, above, is one of them, made by hand). Access 1 hour, refresh 30 days, both replaced on refresh. A token is valid only for `<PUBLIC_URL>/mcp` and the `lessons` scope (lessons and media; students, answers and homework are unreachable). Changing a password or deleting a user disconnects their assistants.
- `PUBLIC_URL` builds the issuer and the resource address. In dev, Vite proxies `/.well-known`, the `/oauth/*` endpoints and `/mcp`; `/oauth/consent` is a client page.
- `/oauth/*` and `/mcp` are mounted before the origin check: assistants call them with a Bearer token and no cookie.

## The MCP server

Streamable HTTP without sessions (`POST /mcp`, JSON answers, a new `McpServer` per request). The tools have strict schemas: the model assembles the JSON of a whole exercise or lesson.

- **Reading:** `lesson_format`, `list_lessons`, `get_lesson`, `list_media`.
- **Media:** `upload_media_from_url` downloads an image or audio from a public https link (`publicFetch.ts`: up to 3 redirects, 60 s, 30 MB) into the library, by the rules of an upload on "Archivos"; the same file is not added twice. If `create_lesson` gets a link instead of a file name, the error points to this tool.
- **Writing:** `create_lesson`, `add_exercises`, `update_exercise` (replaces the exercise; a block `id` from `get_lesson` keeps the students' answers), `delete_exercise`, `add_chapter`, `rename_chapter`, `delete_chapter`, `rename_lesson`. Whole lessons cannot be deleted by an assistant.
- **What guides the assistant** is in the server, the same for every client: the `instructions` (look first, ask before changing what students see), the `lesson_format` tool (`mcp/lessonFormat.ts`: every block with an example, how to work, which block to choose, what it cannot do) and the prompts `lesson_from_document`, `lesson_from_topic`, `add_exercises_to_lesson`, `review_lesson`. A new block type goes into `lesson_format`; tool descriptions point there.
- The assistant does not invent ids, names media by their library name (or `/media/…`) and gives video as a YouTube link. Errors name the place ("chapter 1 › exercise 2 › block 1 (image): …"); on any error nothing is saved.
- Saving takes the editor's path (`lessonDocument.ts`): the revision grows and students get `lessonUpdated`. On a revision race the tool rereads and repeats once. A new lesson has no student access.
