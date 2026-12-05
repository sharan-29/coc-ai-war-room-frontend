<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Routing is TanStack Router file routes in `src/routes/`; do not add React Router. Why: the stack only supports TanStack Router.
- All HTTP to the FastAPI backend goes through `src/lib/api/client.ts` + `endpoints.ts`, used via hooks in `src/hooks/use-war-room-api.ts`; components never call `fetch`. Why: one place for the base URL, timeouts and error handling.
- The backend base URL comes from `VITE_API_BASE_URL` (`src/lib/api/config.ts`), with a browser-only override from Settings. Why: no hardcoded hosts in components.
- Backend reads use `useQuery` in the browser, not route loaders. Why: the backend runs on the user's machine and is unreachable during server rendering.
- Backend JSON is read through `src/lib/api/normalize.ts`; a missing field becomes `null` and is shown as not returned, never defaulted. Why: the product must not display invented data.
- App-wide browser state (API URL override, theme, history, current analysis) lives in `WarRoomProvider`. Why: several pages share it and it must load after hydration.
- The backend is a separate codebase; backend changes are documented in `docs/BACKEND_INTEGRATION.md`, not implemented here.
