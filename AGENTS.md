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

## Architecture
- Pages read/write reports only through `getReportRepository()` (src/services/reports); swap the localStorage adapter for the Supabase adapter there so pages never change.
- AI agents implement the contracts in src/services/ai/types.ts and are returned by `getAgentProvider()`; while it reports `configured: false`, the UI must show "awaiting integration" and never render analysis results.
- Model/API calls must run server-side (createServerFn) so keys never reach the browser.
- Leaflet maps are browser-only: import them only through src/components/map/LazyMaps.tsx (ClientOnly + lazy).
- Default city and branding live in src/config/app.ts.
- Report priority is set by an administrator; nothing auto-assigns it before real AI integration.

- Gemini calls go through structuredCall in gateway.server.ts, which alone owns retry/fallback (SDK maxRetries stays 0) so temporary vs permanent errors are handled in one place.
- Reverse geocoding runs in the browser via src/lib/reverse-geocode.ts (free OSM Nominatim, debounced) and only pre-fills the editable address field; coordinates remain the source of truth.
- Report submission never waits for AI: reports are saved as queued and analysed by startReportAnalysis (browser kick) or the secret-protected /api/public/process-ai-queue scheduler, because Workers cancel work when the page closes.
